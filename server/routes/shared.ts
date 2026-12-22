import type { NextFunction, Request, Response } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { randomUUID } from 'node:crypto';
import {
  getStore,
  saveStore,
  findUserByEmail,
  findUserByIdentifier,
  findUserById,
  isMonitorStoredUser,
  ownerExists,
  publicUser,
  type Role,
  type SessionRecord,
  type StoreData,
  type StoredUser,
  type SystemLogRecord,
  type AuditRecord,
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
  mergePortalModules,
  mergeRatingBoxes,
  type MediaItem,
} from '../../src/types';
import { INITIAL_MEDIA_LIST } from '../../src/data/initialMedia';
import { getCuratedRecommendations, type CineMatchRequest } from '../cinematch';
import {
  isRealEmail,
  getEmailValidationError,
  mediaFormSchema,
  userReviewSchema,
  extractYouTubeId,
} from '../../src/lib/validation';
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

export interface AuthedRequest extends Request {
  authUser?: StoredUser;
  authSession?: SessionRecord;
  authToken?: string;
}

export {
  getStore,
  saveStore,
  findUserByEmail,
  findUserByIdentifier,
  findUserById,
  isMonitorStoredUser,
  ownerExists,
  publicUser,
  type Role,
  type SessionRecord,
  type StoreData,
  type StoredUser,
  type SystemLogRecord,
  type AuditRecord,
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
  mergePortalModules,
  mergeRatingBoxes,
  type MediaItem,
  INITIAL_MEDIA_LIST,
  getCuratedRecommendations,
  type CineMatchRequest,
  isRealEmail,
  getEmailValidationError,
  mediaFormSchema,
  userReviewSchema,
  extractYouTubeId,
  FIREBASE_PROJECT_ID,
  verifyGoogleIdToken,
  verifyFirebasePassword,
  createFirebaseCustomToken,
  getFirebaseAdminStatus,
  getFirebaseFirestore,
  isFirebaseIamError,
  markFirebaseAdminUnavailable,
  listFirestoreUsers,
  syncUserToFirestore,
  randomUUID,
  userReviewRateLimiter,
};

const SESSION_COOKIE = 'sl_session';
const SESSION_DAYS_REMEMBER = 30;
const SESSION_DAYS_DEFAULT = 7;
const BCRYPT_MAX_PASSWORD = 200;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

export function asyncRoute(
  handler: (req: AuthedRequest, res: Response, next: NextFunction) => Promise<unknown>,
) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

export function safeError(res: Response, status: number, message: string, code?: string): void {
  res.status(status).json({ success: false, error: message, code });
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.authUser) {
    safeError(res, 401, 'Debes iniciar sesión para continuar.', 'UNAUTHENTICATED');
    return;
  }
  next();
}

export function requireRole(...roles: Role[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      safeError(res, 401, 'Debes iniciar sesión para continuar.', 'UNAUTHENTICATED');
      return;
    }
    if (!roles.includes(req.authUser.role)) {
      safeError(res, 403, 'No tienes permisos para realizar esta acción.', 'FORBIDDEN');
      return;
    }
    next();
  };
}

export const ownerOnly = requireRole('owner');
export const staffOnly = requireRole('owner', 'admin');

export function requireCatalogEditor(req: AuthedRequest, res: Response, next: NextFunction): void {
  const user = req.authUser;
  if (!user) {
    safeError(res, 401, 'Debes iniciar sesión para continuar.', 'UNAUTHENTICATED');
    return;
  }
  if (user.role !== 'owner' && user.role !== 'admin') {
    safeError(res, 403, 'No tienes permisos para editar el catálogo.', 'FORBIDDEN');
    return;
  }
  next();
}

export function enforcePasswordChanged(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (req.authUser?.mustChangePassword) {
    safeError(res, 403, 'Debes cambiar tu contraseña antes de continuar.', 'PASSWORD_CHANGE_REQUIRED');
    return;
  }
  next();
}

export function setSessionCookie(res: Response, token: string, remember: boolean): void {
  const maxAge = (remember ? SESSION_DAYS_REMEMBER : SESSION_DAYS_DEFAULT) * 24 * 60 * 60 * 1000;
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: IS_PRODUCTION,
    sameSite: IS_PRODUCTION ? 'none' : 'lax',
    path: '/',
    maxAge,
  });
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE, {
    httpOnly: true,
    secure: IS_PRODUCTION,
    sameSite: IS_PRODUCTION ? 'none' : 'lax',
    path: '/',
  });
}

export function safeSession(session: SessionRecord) {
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

export function addLog(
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

export function addAudit(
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

export function validateEmail(email: string): boolean {
  return isRealEmail(email).isValid;
}

export function validatePassword(password: string): string | null {
  if (typeof password !== 'string' || password.length < 8) {
    return 'La contraseña debe tener al menos 8 caracteres.';
  }
  if (password.length > BCRYPT_MAX_PASSWORD) {
    return 'La contraseña es demasiado larga.';
  }
  return null;
}

export function cleanUsername(raw: string): string {
  return (raw || '')
    .trim()
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/[^a-z0-9._-]/g, '')
    .slice(0, 30);
}

export function createUserRecord(input: {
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

export async function createSession(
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

export function detachSessionsForUser(store: StoreData, userId: string): void {
  store.sessions = store.sessions.filter((s) => s.userId !== userId);
}

export function detachSession(req: AuthedRequest, store: StoreData): void {
  if (req.authSession) {
    store.sessions = store.sessions.filter((s) => s.id !== req.authSession?.id);
  }
}

export function canManageTarget(actor: StoredUser, target: StoredUser): boolean {
  if (target.role === 'owner') return false;
  if (actor.role === 'owner') return true;
  if (actor.role === 'admin') return target.role === 'user';
  return false;
}

export function buildStats(store: StoreData) {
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

export function normalizeTitle(t: string): string {
  return (t || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function buildMediaFromBody(body: any, existing?: MediaItem): MediaItem {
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
  req.authToken = token;
  if (Date.now() - lastSessionPersist > 60000) {
    lastSessionPersist = Date.now();
    saveStore().catch(() => undefined);
  }
  next();
});

const rateLimitKey = (req: Request): string => ipKeyGenerator(getClientIp(req));

export const globalRateLimiter = rateLimit({
  windowMs: 60_000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Demasiadas peticiones. Intenta de nuevo en un minuto.', code: 'RATE_LIMITED' },
  keyGenerator: rateLimitKey,
  skip: (req) => req.path === '/healthz' || req.path === '/api/health' || req.path === '/health',
});

export const aiRateLimiter = rateLimit({
  windowMs: 60_000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Cuota de IA agotada. Espera un minuto.', code: 'AI_RATE_LIMITED' },
  keyGenerator: rateLimitKey,
});

export const mediaLookupRateLimiter = rateLimit({
  windowMs: 60_000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Demasiadas búsquedas. Intenta más tarde.', code: 'LOOKUP_RATE_LIMITED' },
  keyGenerator: rateLimitKey,
});

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Demasiados intentos de autenticación. Espera 15 minutos.', code: 'AUTH_RATE_LIMITED' },
  keyGenerator: rateLimitKey,
});

export const userReviewRateLimiter = rateLimit({
  windowMs: 60_000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Demasiadas reseñas o comentarios. Espera un minuto.', code: 'REVIEW_RATE_LIMITED' },
  keyGenerator: (req) => req.authUser?.id || getClientIp(req),
});