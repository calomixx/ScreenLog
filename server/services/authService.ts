import {
  getStore,
  saveStore,
  findUserByEmail,
  findUserByIdentifier,
  findUserById,
  isMonitorStoredUser,
  ownerExists,
  publicUser,
  createUserRecord,
  syncUserToFirestore,
} from '../store';
import {
  checkForgotRateLimit,
  checkLoginRateLimit,
  clearLoginFailures,
  decryptSecret,
  encryptSecret,
  generateSessionToken,
  generateTemporaryPassword,
  getClientIp,
  hashPassword,
  hashToken,
  isOriginAllowed,
  maskSecret,
  parseCookies,
  parseUserAgent,
  redactSecrets,
  registerForgotAttempt,
  registerLoginFailure,
  sanitizeMultiline,
  sanitizeText,
  verifyPassword,
} from '../security';
import {
  type Role,
  type SessionRecord,
  type StoreData,
  type StoredUser,
  type SystemLogRecord,
  type AuditRecord,
  type MediaItem,
  type RewatchChoice,
  type SupportTicketPriority,
  type SupportTicketStatus,
  type WatchStatus,
  canEditCatalog,
  isSystemMonitorUser,
} from '../src/types';
import { INITIAL_MEDIA_LIST } from '../src/data/initialMedia';
import { isRealEmail, getEmailValidationError, mediaFormSchema, userReviewSchema, extractYouTubeId } from '../src/lib/validation';
import { FIREBASE_PROJECT_ID, verifyGoogleIdToken } from '../firebase-auth';
import { verifyFirebasePassword } from '../firebase-rest-auth';
import {
  createFirebaseCustomToken,
  getFirebaseAdminStatus,
  getFirebaseFirestore,
  isFirebaseIamError,
  markFirebaseAdminUnavailable,
} from '../firebase-admin';
import { listFirestoreUsers, syncUserToFirestore } from '../firestore-users';
import { deriveFirebasePassword } from '../firebase-auth';
import { hashPassword } from '../security';
import { randomUUID } from 'node:crypto';

interface AuthedRequest extends Request {
  authUser?: StoredUser;
  authSession?: SessionRecord;
}

const SESSION_COOKIE = 'sl_session';
const SESSION_DAYS_REMEMBER = 30;
const SESSION_DAYS_DEFAULT = 7;
const BCRYPT_MAX_PASSWORD = 200;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

function asyncRoute(handler: (req: any, res: any, next: any) => Promise<unknown>) {
  return (req: any, res: any, next: any) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

function setSessionCookie(res: Response, token: string, remember: boolean): void {
  const maxAge = (remember ? SESSION_DAYS_REMEMBER : SESSION_DAYS_DEFAULT) * 24 * 60 * 60 * 1000;
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: IS_PRODUCTION,
    sameSite: IS_PRODUCTION ? 'none' : 'lax',
    path: '/',
    maxAge,
  });
}

function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE, {
    httpOnly: true,
    secure: IS_PRODUCTION,
    sameSite: IS_PRODUCTION ? 'none' : 'lax',
    path: '/',
  });
}

function safeSession(session: SessionRecord) {
  const { browser, os } = parseUserAgent(session.userAgent);
  return {
    id: session.id,
    browser,
    os,
    ip: session.ip,
    startedAt: session.createdAt,
    lastActivityAt: session.lastActivityAt,
  };
}

function isSessionExpired(session: SessionRecord): boolean {
  const days = session.remember ? SESSION_DAYS_REMEMBER : SESSION_DAYS_DEFAULT;
  const expiresAt = new Date(session.createdAt).getTime() + days * 24 * 60 * 60 * 1000;
  return Date.now() > expiresAt;
}

function addLog(
  store: StoreData,
  entry: Omit<SystemLogRecord, 'id' | 'createdAt'> & { message: string },
): void {
  store.logs.unshift({
    ...entry,
    id: randomUUID(),
    message: redactSecrets(entry.message),
    createdAt: new Date().toISOString(),
  });
  if (store.logs.length > 2000) store.logs.length = 2000;
}

function addAudit(
  store: StoreData,
  entry: Omit<AuditRecord, 'id' | 'createdAt'>,
): void {
  store.audit.unshift({
    ...entry,
    id: randomUUID(),
    createdAt: new Date().toISOString(),
  });
  if (store.audit.length > 2000) store.audit.length = 2000;
}

function validateEmail(email: string): boolean {
  return isRealEmail(email).isValid;
}

function validatePassword(password: string): string | null {
  if (typeof password !== 'string' || password.length < 8) {
    return 'La contraseña debe tener al menos 8 caracteres.';
  }
  if (password.length > BCRYPT_MAX_PASSWORD) {
    return 'La contraseña es demasiado larga.';
  }
  return null;
}

function cleanUsername(raw: string): string {
  return (raw || '')
    .trim()
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/[^a-z0-9._-]/g, '')
    .slice(0, 30);
}

function createUserRecord(input: {
  name: string;
  username?: string;
  email: string;
  password: string;
  role: Role;
  avatar?: string;
  id?: string;
}): StoredUser {
  const now = new Date().toISOString();
  const { salt, hash } = hashPassword(input.password);
  const userChosen = input.username ? cleanUsername(input.username) : '';
  const finalUsername =
    userChosen || cleanUsername(input.name) || cleanUsername(input.email.split('@')[0]) || 'usuario';
  return {
    id: input.id || randomUUID(),
    name: sanitizeText(input.name, 80) || 'Cinéfilo',
    username: finalUsername,
    email: input.email.trim().toLowerCase(),
    passwordHash: hash,
    salt,
    role: input.role,
    avatar:
      input.avatar && input.avatar.length < 800000
        ? input.avatar
        : 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80',
    bio: '',
    favoriteGenres: [],
    city: '',
    platforms: [],
    socialLinks: {},
    customFields: [],
    blocked: false,
    mustChangePassword: false,
    createdAt: now,
    updatedAt: now,
    lastLoginAt: null,
    failedLoginCount: 0,
    lockedUntil: null,
  };
}

async function createSession(
  req: AuthedRequest,
  res: Response,
  store: StoreData,
  user: StoredUser,
  remember: boolean,
): Promise<{ session: SessionRecord; token: string }> {
  const token = generateSessionToken();
  const now = new Date().toISOString();
  const session: SessionRecord = {
    id: randomUUID(),
    tokenHash: hashToken(token),
    userId: user.id,
    createdAt: now,
    lastActivityAt: now,
    ip: getClientIp(req),
    userAgent: req.headers['user-agent'] || '',
    remember,
  };
  store.sessions.push(session);
  store.sessions = store.sessions.filter(
    (s) => !isSessionExpired(s) && findUserById(store, s.userId),
  );
  setSessionCookie(res, token, remember);
  return { session, token };
}

function detachSessionsForUser(store: StoreData, userId: string): void {
  store.sessions = store.sessions.filter((s) => s.userId !== userId);
}

function detachSession(req: AuthedRequest, store: StoreData): void {
  if (req.authSession) {
    store.sessions = store.sessions.filter((s) => s.id !== req.authSession?.id);
  }
}

function canManageTarget(actor: StoredUser, target: StoredUser): boolean {
  if (target.role === 'owner') return false;
  if (actor.role === 'owner') return true;
  if (actor.role === 'admin') return target.role === 'user';
  return false;
}

function safeError(res: Response, status: number, message: string, code?: string): void {
  res.status(status).json({ success: false, error: message, code });
}

function buildStats(store: StoreData) {
  const stats: Record<string, { total: number; votes: number; addedToList: number }> = {};
  const ensure = (id: string) => {
    if (!stats[id]) stats[id] = { total: 0, votes: 0, addedToList: 0 };
    return stats[id];
  };
  for (const entry of store.library) {
    const item = ensure(entry.mediaId);
    item.addedToList += 1;
    if (!entry.hidden && entry.review.status === 'terminada' && entry.review.stars > 0) {
      item.total += entry.review.stars;
      item.votes += 1;
    }
  }
  for (const review of store.reviews) {
    if (review.deleted || review.hidden) continue;
    const item = ensure(review.mediaId);
    item.total += review.rating;
    item.votes += 1;
  }
  return Object.fromEntries(
    Object.entries(stats).map(([id, value]) => [
      id,
      {
        average: value.votes > 0 ? Number((value.total / value.votes).toFixed(1)) : 0,
        votes: value.votes,
        addedToList: value.addedToList,
      },
    ]),
  );
}

function normalizeTitle(t: string): string {
  return (t || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function isVersionOrRemake(title1: string, year1: number, title2: string, year2: number): boolean {
  if (Math.abs(year1 - year2) >= 2) {
    return true;
  }
  const variantKeywords = [
    'remake',
    'version extendida',
    'versión extendida',
    'extended',
    'director\'s cut',
    'directors cut',
    'corte del director',
    'montaje del director',
    'edicion especial',
    'edición especial',
    'special edition',
    'reboot',
    'remaster',
    'remastered',
    'remasterizada',
    'live action',
    'live-action',
    'ova',
    'uncut',
    'sin censura',
    'definitiva',
    'definitive',
    'final cut',
  ];
  const t1 = (title1 || '').toLowerCase();
  const t2 = (title2 || '').toLowerCase();
  return variantKeywords.some((kw) => t1.includes(kw) || t2.includes(kw));
}

function buildMediaFromBody(body: any, existing?: MediaItem): MediaItem {
  const mediaTypes = ['pelicula', 'serie', 'anime', 'documental', 'novela'];
  const type = mediaTypes.includes(body.type) ? body.type : existing?.type || 'pelicula';
  const genres = Array.isArray(body.genres)
    ? body.genres
        .filter((genre: unknown) => typeof genre === 'string')
        .map((genre: string) => sanitizeText(genre, 40))
        .filter(Boolean)
        .slice(0, 12)
    : existing?.genres || ['Drama'];
  const cast = Array.isArray(body.cast)
    ? body.cast
        .filter((member: unknown) => typeof member === 'string')
        .map((member: string) => sanitizeText(member, 80))
        .filter(Boolean)
        .slice(0, 30)
    : existing?.cast || [];
  const platforms = Array.isArray(body.streamingPlatforms)
    ? body.streamingPlatforms
    : Array.isArray(body.platforms)
      ? body.platforms
      : [];
  const defaultPlatform =
    sanitizeText(body.defaultPlatform, 80) ||
    sanitizeText(platforms[0], 80) ||
    existing?.defaultPlatform ||
    'Otra';
  const posterUrl = typeof body.posterUrl === 'string' ? body.posterUrl.slice(0, 800000) : existing?.posterUrl || '';
  const backdropUrl =
    typeof body.backdropUrl === 'string' ? body.backdropUrl.slice(0, 800000) : existing?.backdropUrl || posterUrl;
  return {
    ...(existing || {}),
    id: existing?.id || sanitizeText(body.id, 120) || randomUUID(),
    title: sanitizeText(body.title, 200) || existing?.title || 'Sin título',
    originalTitle: sanitizeText(body.originalTitle, 200) || existing?.originalTitle || sanitizeText(body.title, 200),
    type,
    year: Math.max(1888, Math.min(2200, Number(body.year) || existing?.year || new Date().getFullYear())),
    genres,
    director: sanitizeText(body.director, 160) || existing?.director || 'Desconocido',
    cast,
    synopsis: sanitizeMultiline(body.synopsis, 4000) || existing?.synopsis || '',
    duration: sanitizeText(body.duration, 60) || existing?.duration || '2h 00m',
    posterUrl,
    backdropUrl,
    trailerYoutubeId:
      sanitizeText(body.trailerYoutubeId, 120) || sanitizeText(body.trailerUrl, 120) || existing?.trailerYoutubeId || '',
    defaultPlatform,
    communityRating: existing?.communityRating || 0,
    communityVotesCount: existing?.communityVotesCount || 0,
    addedToListCount: existing?.addedToListCount || 0,
    detailedVotes: existing?.detailedVotes || {
      script: 0,
      acting: 0,
      soundtrack: 0,
      visuals: 0,
      direction: 0,
      totalVotes: 0,
      ratingDistribution: {},
    },
    comments: existing?.comments || [],
    isFeatured: typeof body.isFeatured === 'boolean' ? body.isFeatured : Boolean(existing?.isFeatured),
    isTrending: typeof body.isTrending === 'boolean' ? body.isTrending : Boolean(existing?.isTrending),
    isTopClassified:
      typeof body.isTopClassified === 'boolean' ? body.isTopClassified : Boolean(existing?.isTopClassified),
    createdAt: existing?.createdAt || new Date().toISOString(),
    watchProviders: Array.isArray(body.watchProviders) ? body.watchProviders.slice(0, 100) : existing?.watchProviders,
    seasonsCount: Number(body.seasonsCount || body.seasons) || existing?.seasonsCount,
    episodesCount: Number(body.episodesCount || body.episodes) || existing?.episodesCount,
    releaseDate: sanitizeText(body.releaseDate, 40) || existing?.releaseDate,
    country: sanitizeText(body.country, 80) || existing?.country,
    language: sanitizeText(body.language, 80) || existing?.language,
    ageRating: sanitizeText(body.ageRating, 20) || existing?.ageRating,
    lastEditedBy: existing?.lastEditedBy,
    lastEditedAt: new Date().toISOString(),
  };
}

let lastSessionPersist = 0;

export const resolveSession = asyncRoute(async (req: AuthedRequest, res: Response, next: NextFunction) => {
  let token: string | undefined;

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  }
  if (!token && typeof req.headers['x-session-token'] === 'string') {
    token = req.headers['x-session-token'];
  }
  if (!token) {
    const cookies = parseCookies(req.headers.cookie);
    token = cookies[SESSION_COOKIE];
  }

  if (!token) {
    next();
    return;
  }
  const store = await getStore();
  const tokenHash = hashToken(token);
  const session = store.sessions.find((s) => s.tokenHash === tokenHash);
  if (!session || isSessionExpired(session)) {
    if (session) {
      store.sessions = store.sessions.filter((s) => s.id !== session.id);
      await saveStore();
    }
    clearSessionCookie(res);
    next();
    return;
  }
  const user = findUserById(store, session.userId);
  if (!user || user.blocked) {
    store.sessions = store.sessions.filter((s) => s.id !== session.id);
    await saveStore();
    clearSessionCookie(res);
    next();
    return;
  }
  session.lastActivityAt = new Date().toISOString();
  req.authUser = user;
  req.authSession = session;
  (req as any).authToken = token;
  if (Date.now() - lastSessionPersist > 60000) {
    lastSessionPersist = Date.now();
    saveStore().catch(() => undefined);
  }
  next();
});

export const globalRateLimiter = rateLimit({
  windowMs: 60_000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Demasiadas peticiones. Intenta de nuevo en un minuto.', code: 'RATE_LIMITED' },
  keyGenerator: (req) => getClientIp(req),
  skip: (req) => req.path === '/healthz' || req.path === '/api/health',
});

export const aiRateLimiter = rateLimit({
  windowMs: 60_000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Cuota de IA agotada. Espera un minuto.', code: 'AI_RATE_LIMITED' },
  keyGenerator: (req) => getClientIp(req),
});

export const mediaLookupRateLimiter = rateLimit({
  windowMs: 60_000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Demasiadas búsquedas. Intenta más tarde.', code: 'LOOKUP_RATE_LIMITED' },
  keyGenerator: (req) => getClientIp(req),
});

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Demasiados intentos de autenticación. Espera 15 minutos.', code: 'AUTH_RATE_LIMITED' },
  keyGenerator: (req) => getClientIp(req),
});

export async function setupAuth(req: AuthedRequest, res: Response): Promise<StoredUser | null> {
  const store = await getStore();
  if (!req.authUser) return null;
  return req.authUser;
}

export async function setupAuth(req: AuthedRequest, res: Response, requireAuth: boolean = true): Promise<StoredUser | null> {
  if (requireAuth && !req.authUser) return null;
  return req.authUser;
}

export async function createUser(
  req: AuthedRequest,
  res: Response,
  userData: {
    name: string;
    email: string;
    password: string;
    username?: string;
    avatar?: string;
    role?: Role;
  }
): Promise<{ success: boolean; data?: StoredUser; error?: string; code?: string }> {
  const store = await getStore();
  const { name, email, password, username, avatar, role = 'user' } = userData;

  if (!name) return { success: false, error: 'Indica tu nombre.', code: 'INVALID_NAME' };
  const emailErr = getEmailValidationError(email);
  if (emailErr) return { success: false, error: emailErr, code: 'INVALID_EMAIL' };
  const passwordError = validatePassword(password);
  if (passwordError) return { success: false, error: passwordError, code: 'INVALID_PASSWORD' };
  if (findUserByEmail(store, email)) return { success: false, error: 'Ya existe una cuenta con este correo.', code: 'EMAIL_IN_USE' };

  const rawUsername = cleanUsername(username || '');
  if (rawUsername) {
    if (rawUsername.length < 3) return { success: false, error: 'El nombre de usuario debe tener al menos 3 caracteres.', code: 'INVALID_USERNAME' };
    if (findUserByIdentifier(store, rawUsername)) return { success: false, error: 'Este nombre de usuario ya está en uso.', code: 'USERNAME_IN_USE' };
  }

  const user = createUserRecord({ name, username: rawUsername || undefined, email, password, role, avatar });
  store.users.push(user);
  await saveStore();
  void syncUserToFirestore(user).catch(() => undefined);
  return { success: true, data: user };
}

export async function loginUser(
  req: AuthedRequest,
  res: Response,
  identifier: string,
  password: string,
  remember: boolean
): Promise<{ success: boolean; data?: { user: StoredUser; session: SessionRecord; token: string }; error?: string; code?: string }> {
  const store = await getStore();
  const ip = getClientIp(req);
  const rateKey = `${getClientIp(req)}:${identifier.toLowerCase()}`;

  const rate = checkLoginRateLimit(rateKey);
  if (!rate.allowed) {
    addLog(store, {
      level: 'security',
      category: 'security',
      message: `Bloqueo temporal por intentos fallidos para ${identifier || 'identificador vacío'}`,
      ip,
    });
    await saveStore();
    res.setHeader('Retry-After', String(rate.retryAfter));
    return { success: false, error: 'Demasiados intentos. Inténtalo de nuevo más tarde.', code: 'RATE_LIMITED' };
  }

  const user = findUserByIdentifier(store, identifier);
  if (!user) {
    const identity = await verifyFirebasePassword(identifier, password);
    if (!identity) {
      registerLoginFailure(rateKey);
      addLog(store, { level: 'warning', category: 'security', message: `Inicio de sesión fallido: cuenta inexistente (${identifier || 'vacío'})`, ip });
      await saveStore();
      return { success: false, error: 'Usuario o contraseña incorrectos.', code: 'INVALID_CREDENTIALS' };
    }
    const recovered = createUserRecord({ id: identity.uid, name: identity.displayName || identifier.split('@')[0], email: identity.email, password, role: 'user', avatar: identity.photoUrl });
    store.users.push(recovered);
    clearLoginFailures(rateKey);
    const { session, token } = await createSession(req, res, store, recovered, remember);
    addLog(store, { level: 'info', category: 'auth', message: `Cuenta recuperada desde Firebase Auth: ${recovered.email}`, actorId: recovered.id, actorName: recovered.name, ip });
    await saveStore();
    void syncUserToFirestore(recovered).catch(() => undefined);
    return { success: true, data: { user: publicUser(recovered), session: safeSession(session), token, mustChangePassword: recovered.mustChangePassword } };
  }

  if (user.blocked) return { success: false, error: 'Esta cuenta está bloqueada.', code: 'ACCOUNT_BLOCKED' };
  if (user.lockedUntil && new Date(user.lockedUntil).getTime() > Date.now()) {
    const retry = Math.ceil((new Date(user.lockedUntil).getTime() - Date.now()) / 1000);
    return { success: false, error: 'Cuenta bloqueada temporalmente por intentos fallidos.', code: 'TEMPORARILY_LOCKED' };
  }

  let valid = verifyPassword(password, user.salt, user.passwordHash);
  if (!valid) {
    const identity = await verifyFirebasePassword(user.email, password);
    if (identity) {
      const { salt, hash } = hashPassword(password);
      user.salt = salt;
      user.passwordHash = hash;
      valid = true;
    }
  }
  if (!valid) {
    user.failedLoginCount += 1;
    if (user.failedLoginCount >= 5) { user.lockedUntil = new Date(Date.now() + 15 * 60 * 1000).toISOString(); user.failedLoginCount = 0; }
    registerLoginFailure(rateKey);
    addLog(store, { level: 'warning', category: 'security', message: `Inicio de sesión fallido para ${user.email} (@${user.username})`, actorId: user.id, actorName: user.name, ip });
    await saveStore();
    return { success: false, error: 'Usuario o contraseña incorrectos.', code: 'INVALID_CREDENTIALS' };
  }

  clearLoginFailures(rateKey);
  user.failedLoginCount = 0;
  user.lockedUntil = null;
  user.lastLoginAt = new Date().toISOString();
  const { session, token } = await createSession(req, res, store, user, remember);
  addLog(store, { level: 'info', category: 'auth', message: `Inicio de sesión correcto: ${user.email} (@${user.username})`, actorId: user.id, actorName: user.name, ip });
  await saveStore();
  void syncUserToFirestore(user).catch(() => undefined);
  return { success: true, data: { user: publicUser(user), session: safeSession(session), token, mustChangePassword: user.mustChangePassword } };
}

export async function logoutUser(req: AuthedRequest, res: Response): Promise<{ success: boolean }> {
  const store = await getStore();
  if (req.authUser) {
    addLog(store, { level: 'info', category: 'auth', message: `Cierre de sesión: ${req.authUser.email}`, actorId: req.authUser.id, actorName: req.authUser.name, ip: getClientIp(req) });
  }
  detachSession(req, store);
  await saveStore();
  clearSessionCookie(res);
  return { success: true };
}

export async function logoutAllSessions(req: AuthedRequest, res: Response): Promise<{ success: boolean }> {
  const store = await getStore();
  if (!req.authUser) return { success: true };
  detachSessionsForUser(store, req.authUser.id);
  addLog(store, { level: 'security', category: 'auth', message: `Se cerraron todas las sesiones de ${req.authUser.email}`, actorId: req.authUser.id, actorName: req.authUser.name, ip: getClientIp(req) });
  await saveStore();
  clearSessionCookie(res);
  return { success: true };
}

export async function changePassword(
  req: AuthedRequest,
  res: Response,
  currentPassword: string,
  newPassword: string
): Promise<{ success: boolean; error?: string; code?: string }> {
  const store = await getStore();
  const user = req.authUser;
  if (!user) return { success: false, error: 'No autenticado', code: 'UNAUTHENTICATED' };
  if (!verifyPassword(currentPassword, user.salt, user.passwordHash)) return { success: false, error: 'La contraseña actual no es correcta.', code: 'INVALID_PASSWORD' };
  const passwordError = validatePassword(newPassword);
  if (passwordError) return { success: false, error: passwordError, code: 'INVALID_PASSWORD' };
  if (currentPassword === newPassword) return { success: false, error: 'La nueva contraseña debe ser diferente.', code: 'SAME_PASSWORD' };
  const { salt, hash } = hashPassword(newPassword);
  user.salt = salt; user.passwordHash = hash; user.mustChangePassword = false; user.updatedAt = new Date().toISOString();
  const currentSessionId = req.authSession?.id;
  store.sessions = store.sessions.filter((s: any) => s.userId !== user.id || s.id === currentSessionId);
  addLog(store, { level: 'security', category: 'auth', message: `Contraseña actualizada por ${user.email}`, actorId: user.id, actorName: user.name, ip: getClientIp(req) });
  addAudit(store, { actorId: user.id, actorName: user.name, action: 'auth.password_change', targetType: 'user', targetId: user.id, targetName: user.name, result: 'success' });
  await saveStore();
  return { success: true, error: undefined, code: undefined };
}

export async function updateProfile(
  req: AuthedRequest,
  res: Response,
  data: Partial<StoredUser>
): Promise<{ success: boolean; data?: StoredUser; error?: string; code?: string }> {
  const store = await getStore();
  const user = req.authUser;
  if (!user) return { success: false, error: 'No autenticado', code: 'UNAUTHENTICATED' };
  const { name, username, email, avatar, bio, city, favoriteGenres, platforms, socialLinks } = data;
  if (name) user.name = sanitizeText(name, 80);
  if (username) {
    const sanitizedUsername = cleanUsername(username);
    if (sanitizedUsername.length < 3) return { success: false, error: 'El nombre de usuario debe tener al menos 3 caracteres.', code: 'INVALID_USERNAME' };
    if (findUserByIdentifier(store, sanitizedUsername) && findUserByIdentifier(store, sanitizedUsername)!.id !== user.id) {
      return { success: false, error: 'Este nombre de usuario ya está en uso.', code: 'USERNAME_IN_USE' };
    }
    user.username = sanitizedUsername;
  }
  if (email) user.email = sanitizeText(email, 160).toLowerCase();
  if (avatar) user.avatar = avatar;
  if (bio) user.bio = sanitizeMultiline(bio, 500);
  if (city) user.city = sanitizeText(city, 120);
  if (favoriteGenres) user.favoriteGenres = favoriteGenres;
  if (platforms) user.platforms = platforms;
  if (socialLinks) user.socialLinks = socialLinks;
  user.updatedAt = new Date().toISOString();
  await saveStore();
  void syncUserToFirestore(user).catch(() => undefined);
  return { success: true, data: user };
}

export async function registerUser(
  req: AuthedRequest,
  res: Response,
  userData: {
    name: string;
    email: string;
    password: string;
    username?: string;
    avatar?: string;
  }
): Promise<{ success: boolean; data?: { user: StoredUser; session: SessionRecord; token: string }; error?: string; code?: string }> {
  const store = await getStore();
  if (!store.settings.allowPublicRegistration) return { success: false, error: 'El registro público está deshabilitado.', code: 'REGISTRATION_DISABLED' };
  const { name, email, password, username, avatar } = userData;
  if (!name) return { success: false, error: 'Indica tu nombre.', code: 'INVALID_NAME' };
  const emailErr = getEmailValidationError(email);
  if (emailErr) return { success: false, error: emailErr, code: 'INVALID_EMAIL' };
  const passwordError = validatePassword(password);
  if (passwordError) return { success: false, error: passwordError, code: 'INVALID_PASSWORD' };
  if (findUserByEmail(store, email)) return { success: false, error: 'Ya existe una cuenta con este correo.', code: 'EMAIL_IN_USE' };
  const rawUsername = cleanUsername(username || '');
  if (rawUsername) {
    if (rawUsername.length < 3) return { success: false, error: 'El nombre de usuario debe tener al menos 3 caracteres.', code: 'INVALID_USERNAME' };
    if (findUserByIdentifier(store, rawUsername)) return { success: false, error: 'Este nombre de usuario ya está en uso.', code: 'USERNAME_IN_USE' };
  }
  const user = createUserRecord({ name, username: rawUsername || undefined, email, password, role: 'user', avatar });
  store.users.push(user);
  const { session, token } = await createSession(req, res, store, user, false);
  addLog(store, { level: 'info', category: 'auth', message: `Nueva cuenta registrada: ${email} (@${user.username})`, actorId: user.id, actorName: user.name, ip: getClientIp(req) });
  await saveStore();
  void syncUserToFirestore(user).catch(() => undefined);
  return { success: true, data: { user: publicUser(user), session: safeSession(session), token } };
}

export async function loginWithGoogle(
  req: AuthedRequest,
  res: Response,
  idToken: string
): Promise<{ success: boolean; data?: { user: StoredUser; session: SessionRecord; token: string }; error?: string; code?: string }> {
  const store = await getStore();
  const claims = await verifyGoogleIdToken(idToken, FIREBASE_PROJECT_ID);
  if (!claims) return { success: false, error: 'No se pudo verificar la sesión de Google.', code: 'INVALID_GOOGLE_TOKEN' };
  const uid = claims.uid;
  const email = claims.email;
  const name = sanitizeText(claims.name, 80) || email.split('@')[0] || 'Cinéfilo';
  const photoURL = sanitizeText(claims.picture, 1000);
  let user = findUserByEmail(store, email) || findUserById(store, uid);
  const now = new Date().toISOString();
  if (!user) {
    const baseUsername = cleanUsername(email.split('@')[0]) || 'cinefilo';
    let finalUsername = baseUsername;
    let counter = 1;
    while (findUserByIdentifier(store, finalUsername)) { finalUsername = `${baseUsername}${counter}`; counter++; }
    const user = createUserRecord({ id: uid, name, username: finalUsername, email, password: randomUUID(), role: 'user', avatar: photoURL || defaultAvatarUrl });
    store.users.push(user);
  }
  const { session, token } = await createSession(req, res, store, user, true);
  addLog(store, { level: 'info', category: 'auth', message: `Inicio de sesión con Google Firebase: ${user.email}`, actorId: user.id, actorName: user.name, ip: getClientIp(req) });
  await saveStore();
  void syncUserToFirestore(user).catch(() => undefined);
  return { success: true, data: { user: publicUser(user), session: safeSession(session), token } };
}

export async function linkFirebase(req: AuthedRequest, res: Response, idToken: string): Promise<{ success: boolean; error?: string; code?: string }> {
  const store = await getStore();
  const user = req.authUser;
  if (!user) return { success: false, error: 'No autenticado', code: 'UNAUTHENTICATED' };
  try {
    const verified = await verifyGoogleIdToken(idToken, FIREBASE_PROJECT_ID);
    if (verified.email && verified.email.toLowerCase() !== user.email.toLowerCase()) return { success: false, error: 'El token de Firebase corresponde a otro correo.', code: 'FIREBASE_EMAIL_MISMATCH' };
    user.firebaseUid = verified.uid;
    user.updatedAt = new Date().toISOString();
    await saveStore();
    return { success: true, error: undefined, code: undefined };
  } catch {
    return { success: false, error: 'No se pudo verificar el token de Firebase.', code: 'INVALID_FIREBASE_TOKEN' };
  }
}

export async function forgotPassword(req: AuthedRequest, res: Response, email: string): Promise<{ success: boolean; error?: string; code?: string }> {
  const store = await getStore();
  const user = findUserByEmail(store, email);
  if (user) {
    addLog(store, { level: 'security', category: 'security', message: `Solicitud de recuperación de contraseña para ${user.email}`, actorId: user.id, actorName: user.name, ip: getClientIp(req) });
    await saveStore();
  }
  return { success: true, error: undefined, code: undefined };
}

export async function getAuthStatus(req: AuthedRequest): Promise<{ success: boolean; data: { user: StoredUser | null; session: SessionRecord | null } }> {
  return { success: true, data: { user: req.authUser ? publicUser(req.authUser) : null, session: req.authSession ? safeSession(req.authSession) : null } };
}