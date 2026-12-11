import type { Response } from 'express';
import {
  FIREBASE_PROJECT_ID,
  addAudit,
  addLog,
  checkLoginRateLimit,
  cleanUsername,
  clearLoginFailures,
  clearSessionCookie,
  createSession,
  createUserRecord,
  detachSession,
  detachSessionsForUser,
  findUserByEmail,
  findUserById,
  findUserByIdentifier,
  getClientIp,
  getEmailValidationError,
  getStore,
  hashPassword,
  ownerExists,
  publicUser,
  randomUUID,
  registerLoginFailure,
  safeSession,
  sanitizeMultiline,
  sanitizeText,
  saveStore,
  syncUserToFirestore,
  validatePassword,
  verifyFirebasePassword,
  verifyGoogleIdToken,
  verifyPassword,
  type AuthedRequest,
  type Role,
  type StoredUser,
} from '../routes/shared';

const DEFAULT_AVATAR_URL =
  'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80';

export interface AuthService {
  setupAuth(req: AuthedRequest, requireAuth?: boolean): Promise<StoredUser | null>;
  createUser(userData: {
    name: string;
    email: string;
    password: string;
    username?: string;
    avatar?: string;
    role?: Role;
  }): Promise<{ success: boolean; data?: ReturnType<typeof publicUser>; error?: string; code?: string }>;
  loginUser(
    req: AuthedRequest,
    res: Response,
    identifier: string,
    password: string,
    remember: boolean,
  ): Promise<{ success: boolean; data?: any; error?: string; code?: string }>;
  logoutUser(req: AuthedRequest, res: Response): Promise<{ success: boolean }>;
  logoutAllSessions(req: AuthedRequest, res: Response): Promise<{ success: boolean }>;
  changePassword(
    req: AuthedRequest,
    currentPassword: string,
    newPassword: string,
  ): Promise<{ success: boolean; error?: string; code?: string }>;
  updateProfile(
    req: AuthedRequest,
    data: Partial<StoredUser>,
  ): Promise<{ success: boolean; data?: ReturnType<typeof publicUser>; error?: string; code?: string }>;
  registerUser(
    req: AuthedRequest,
    res: Response,
    userData: {
      name: string;
      email: string;
      password: string;
      username?: string;
      avatar?: string;
    },
  ): Promise<{ success: boolean; data?: any; error?: string; code?: string }>;
  loginWithGoogle(
    req: AuthedRequest,
    res: Response,
    idToken: string,
  ): Promise<{ success: boolean; data?: any; error?: string; code?: string }>;
  linkFirebase(
    req: AuthedRequest,
    idToken: string,
  ): Promise<{ success: boolean; error?: string; code?: string }>;
  forgotPassword(
    req: AuthedRequest,
    email: string,
  ): Promise<{ success: boolean; error?: string; code?: string }>;
  getAuthStatus(req: AuthedRequest): Promise<{
    success: boolean;
    data: {
      user: ReturnType<typeof publicUser> | null;
      session: ReturnType<typeof safeSession> | null;
    };
  }>;
}

export class AuthServiceImpl implements AuthService {
  async setupAuth(req: AuthedRequest, requireUser = true): Promise<StoredUser | null> {
    if (requireUser && !req.authUser) return null;
    return req.authUser || null;
  }

  async createUser(userData: {
    name: string;
    email: string;
    password: string;
    username?: string;
    avatar?: string;
    role?: Role;
  }): Promise<{ success: boolean; data?: ReturnType<typeof publicUser>; error?: string; code?: string }> {
    const store = await getStore();
    const { name, email, password, username, avatar, role = 'user' } = userData;

    if (!name) return { success: false, error: 'Indica tu nombre.', code: 'INVALID_NAME' };
    const emailErr = getEmailValidationError(email);
    if (emailErr) return { success: false, error: emailErr, code: 'INVALID_EMAIL' };
    const passwordError = validatePassword(password);
    if (passwordError) return { success: false, error: passwordError, code: 'INVALID_PASSWORD' };
    if (findUserByEmail(store, email)) {
      return { success: false, error: 'Ya existe una cuenta con este correo.', code: 'EMAIL_IN_USE' };
    }

    const rawUsername = cleanUsername(username || '');
    if (rawUsername) {
      if (rawUsername.length < 3) {
        return {
          success: false,
          error: 'El nombre de usuario debe tener al menos 3 caracteres.',
          code: 'INVALID_USERNAME',
        };
      }
      if (findUserByIdentifier(store, rawUsername)) {
        return {
          success: false,
          error: 'Este nombre de usuario ya está en uso.',
          code: 'USERNAME_IN_USE',
        };
      }
    }

    const user = createUserRecord({
      name,
      username: rawUsername || undefined,
      email,
      password,
      role,
      avatar,
    });
    store.users.push(user);
    await saveStore();
    void syncUserToFirestore(user).catch(() => undefined);
    return { success: true, data: publicUser(user) };
  }

  async loginUser(
    req: AuthedRequest,
    res: Response,
    identifier: string,
    password: string,
    remember: boolean,
  ): Promise<{ success: boolean; data?: any; error?: string; code?: string }> {
    const store = await getStore();
    const ip = getClientIp(req);
    const rateKey = `${ip}:${identifier.toLowerCase()}`;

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
      return {
        success: false,
        error: 'Demasiados intentos. Inténtalo de nuevo más tarde.',
        code: 'RATE_LIMITED',
      };
    }

    const user = findUserByIdentifier(store, identifier);
    if (!user) {
      const identity = await verifyFirebasePassword(identifier, password);
      if (!identity) {
        registerLoginFailure(rateKey);
        addLog(store, {
          level: 'warning',
          category: 'security',
          message: `Inicio de sesión fallido: cuenta inexistente (${identifier || 'vacío'})`,
          ip,
        });
        await saveStore();
        return { success: false, error: 'Usuario o contraseña incorrectos.', code: 'INVALID_CREDENTIALS' };
      }
      const recovered = createUserRecord({
        id: identity.uid,
        name: identity.displayName || identifier.split('@')[0],
        email: identity.email,
        password,
        role: 'user',
        avatar: identity.photoUrl,
      });
      store.users.push(recovered);
      clearLoginFailures(rateKey);
      const { session, token } = await createSession(req, res, store, recovered, remember);
      addLog(store, {
        level: 'info',
        category: 'auth',
        message: `Cuenta recuperada desde Firebase Auth: ${recovered.email}`,
        actorId: recovered.id,
        actorName: recovered.name,
        ip,
      });
      await saveStore();
      void syncUserToFirestore(recovered).catch(() => undefined);
      return {
        success: true,
        data: {
          user: publicUser(recovered),
          session: safeSession(session),
          token,
          mustChangePassword: recovered.mustChangePassword,
        },
      };
    }

    if (user.blocked) {
      return { success: false, error: 'Esta cuenta está bloqueada.', code: 'ACCOUNT_BLOCKED' };
    }
    if (user.lockedUntil && new Date(user.lockedUntil).getTime() > Date.now()) {
      return {
        success: false,
        error: 'Cuenta bloqueada temporalmente por intentos fallidos.',
        code: 'TEMPORARILY_LOCKED',
      };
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
      if (user.failedLoginCount >= 5) {
        user.lockedUntil = new Date(Date.now() + 15 * 60 * 1000).toISOString();
        user.failedLoginCount = 0;
      }
      registerLoginFailure(rateKey);
      addLog(store, {
        level: 'warning',
        category: 'security',
        message: `Inicio de sesión fallido para ${user.email} (@${user.username})`,
        actorId: user.id,
        actorName: user.name,
        ip,
      });
      await saveStore();
      return { success: false, error: 'Usuario o contraseña incorrectos.', code: 'INVALID_CREDENTIALS' };
    }

    clearLoginFailures(rateKey);
    user.failedLoginCount = 0;
    user.lockedUntil = null;
    user.lastLoginAt = new Date().toISOString();
    const { session, token } = await createSession(req, res, store, user, remember);
    addLog(store, {
      level: 'info',
      category: 'auth',
      message: `Inicio de sesión correcto: ${user.email} (@${user.username})`,
      actorId: user.id,
      actorName: user.name,
      ip,
    });
    await saveStore();
    void syncUserToFirestore(user).catch(() => undefined);
    return {
      success: true,
      data: {
        user: publicUser(user),
        session: safeSession(session),
        token,
        mustChangePassword: user.mustChangePassword,
      },
    };
  }

  async logoutUser(req: AuthedRequest, res: Response): Promise<{ success: boolean }> {
    const store = await getStore();
    if (req.authUser) {
      addLog(store, {
        level: 'info',
        category: 'auth',
        message: `Cierre de sesión: ${req.authUser.email}`,
        actorId: req.authUser.id,
        actorName: req.authUser.name,
        ip: getClientIp(req),
      });
    }
    detachSession(req, store);
    await saveStore();
    clearSessionCookie(res);
    return { success: true };
  }

  async logoutAllSessions(req: AuthedRequest, res: Response): Promise<{ success: boolean }> {
    const store = await getStore();
    if (!req.authUser) return { success: true };
    detachSessionsForUser(store, req.authUser.id);
    addLog(store, {
      level: 'security',
      category: 'auth',
      message: `Se cerraron todas las sesiones de ${req.authUser.email}`,
      actorId: req.authUser.id,
      actorName: req.authUser.name,
      ip: getClientIp(req),
    });
    await saveStore();
    clearSessionCookie(res);
    return { success: true };
  }

  async changePassword(
    req: AuthedRequest,
    currentPassword: string,
    newPassword: string,
  ): Promise<{ success: boolean; error?: string; code?: string }> {
    const store = await getStore();
    const user = req.authUser;
    if (!user) return { success: false, error: 'No autenticado', code: 'UNAUTHENTICATED' };
    if (!verifyPassword(currentPassword, user.salt, user.passwordHash)) {
      return { success: false, error: 'La contraseña actual no es correcta.', code: 'INVALID_PASSWORD' };
    }
    const passwordError = validatePassword(newPassword);
    if (passwordError) return { success: false, error: passwordError, code: 'INVALID_PASSWORD' };
    if (currentPassword === newPassword) {
      return { success: false, error: 'La nueva contraseña debe ser diferente.', code: 'SAME_PASSWORD' };
    }
    const { salt, hash } = hashPassword(newPassword);
    user.salt = salt;
    user.passwordHash = hash;
    user.mustChangePassword = false;
    user.updatedAt = new Date().toISOString();
    const currentSessionId = req.authSession?.id;
    store.sessions = store.sessions.filter((s) => s.userId !== user.id || s.id === currentSessionId);
    addLog(store, {
      level: 'security',
      category: 'auth',
      message: `Contraseña actualizada por ${user.email}`,
      actorId: user.id,
      actorName: user.name,
      ip: getClientIp(req),
    });
    addAudit(store, {
      actorId: user.id,
      actorName: user.name,
      action: 'auth.password_change',
      targetType: 'user',
      targetId: user.id,
      targetName: user.name,
      result: 'success',
    });
    await saveStore();
    return { success: true };
  }

  async updateProfile(
    req: AuthedRequest,
    data: Partial<StoredUser>,
  ): Promise<{ success: boolean; data?: ReturnType<typeof publicUser>; error?: string; code?: string }> {
    const store = await getStore();
    const user = req.authUser;
    if (!user) return { success: false, error: 'No autenticado', code: 'UNAUTHENTICATED' };
    const { name, username, avatar, bio, city, favoriteGenres, platforms, socialLinks } = data;
    if (typeof name === 'string' && sanitizeText(name, 80)) user.name = sanitizeText(name, 80);
    if (typeof username === 'string') {
      const sanitizedUsername = cleanUsername(username);
      if (sanitizedUsername.length < 3) {
        return {
          success: false,
          error: 'El nombre de usuario debe tener al menos 3 caracteres.',
          code: 'INVALID_USERNAME',
        };
      }
      const existing = findUserByIdentifier(store, sanitizedUsername);
      if (existing && existing.id !== user.id) {
        return {
          success: false,
          error: 'Este nombre de usuario ya está en uso.',
          code: 'USERNAME_IN_USE',
        };
      }
      user.username = sanitizedUsername;
    }
    if (typeof avatar === 'string' && avatar.length < 800000) user.avatar = avatar;
    if (typeof bio === 'string') user.bio = sanitizeMultiline(bio, 500);
    if (typeof city === 'string') user.city = sanitizeText(city, 120);
    if (Array.isArray(favoriteGenres)) user.favoriteGenres = favoriteGenres;
    if (Array.isArray(platforms)) user.platforms = platforms;
    if (socialLinks && typeof socialLinks === 'object') user.socialLinks = socialLinks;
    user.updatedAt = new Date().toISOString();
    await saveStore();
    void syncUserToFirestore(user).catch(() => undefined);
    return { success: true, data: publicUser(user) };
  }

  async registerUser(
    req: AuthedRequest,
    res: Response,
    userData: {
      name: string;
      email: string;
      password: string;
      username?: string;
      avatar?: string;
    },
  ): Promise<{ success: boolean; data?: any; error?: string; code?: string }> {
    const store = await getStore();
    if (!store.settings.allowPublicRegistration) {
      return {
        success: false,
        error: 'El registro público está deshabilitado.',
        code: 'REGISTRATION_DISABLED',
      };
    }
    const { name, email, password, username, avatar } = userData;
    if (!name) return { success: false, error: 'Indica tu nombre.', code: 'INVALID_NAME' };
    const emailErr = getEmailValidationError(email);
    if (emailErr) return { success: false, error: emailErr, code: 'INVALID_EMAIL' };
    const passwordError = validatePassword(password);
    if (passwordError) return { success: false, error: passwordError, code: 'INVALID_PASSWORD' };
    if (findUserByEmail(store, email)) {
      return { success: false, error: 'Ya existe una cuenta con este correo.', code: 'EMAIL_IN_USE' };
    }
    const rawUsername = cleanUsername(username || '');
    if (rawUsername) {
      if (rawUsername.length < 3) {
        return {
          success: false,
          error: 'El nombre de usuario debe tener al menos 3 caracteres.',
          code: 'INVALID_USERNAME',
        };
      }
      if (findUserByIdentifier(store, rawUsername)) {
        return {
          success: false,
          error: 'Este nombre de usuario ya está en uso.',
          code: 'USERNAME_IN_USE',
        };
      }
    }
    const user = createUserRecord({
      name,
      username: rawUsername || undefined,
      email,
      password,
      role: 'user',
      avatar,
    });
    store.users.push(user);
    const { session, token } = await createSession(req, res, store, user, false);
    addLog(store, {
      level: 'info',
      category: 'auth',
      message: `Nueva cuenta registrada: ${email} (@${user.username})`,
      actorId: user.id,
      actorName: user.name,
      ip: getClientIp(req),
    });
    await saveStore();
    void syncUserToFirestore(user).catch(() => undefined);
    return { success: true, data: { user: publicUser(user), session: safeSession(session), token } };
  }

  async loginWithGoogle(
    req: AuthedRequest,
    res: Response,
    idToken: string,
  ): Promise<{ success: boolean; data?: any; error?: string; code?: string }> {
    const store = await getStore();
    let claims: Awaited<ReturnType<typeof verifyGoogleIdToken>>;
    try {
      claims = await verifyGoogleIdToken(idToken, FIREBASE_PROJECT_ID);
    } catch {
      return {
        success: false,
        error: 'No se pudo verificar la sesión de Google.',
        code: 'INVALID_GOOGLE_TOKEN',
      };
    }

    const uid = claims.uid;
    const email = claims.email;
    const name = sanitizeText(claims.name, 80) || email.split('@')[0] || 'Cinéfilo';
    const photoURL = sanitizeText(claims.picture, 1000);
    let user = findUserByEmail(store, email) || findUserById(store, uid);
    if (!user) {
      const baseUsername = cleanUsername(email.split('@')[0]) || 'cinefilo';
      let finalUsername = baseUsername;
      let counter = 1;
      while (findUserByIdentifier(store, finalUsername)) {
        finalUsername = `${baseUsername}${counter}`;
        counter += 1;
      }
      user = createUserRecord({
        id: uid,
        name,
        username: finalUsername,
        email,
        password: randomUUID(),
        role: !ownerExists(store) ? 'owner' : 'user',
        avatar: photoURL || DEFAULT_AVATAR_URL,
      });
      store.users.push(user);
    }
    const { session, token } = await createSession(req, res, store, user, true);
    addLog(store, {
      level: 'info',
      category: 'auth',
      message: `Inicio de sesión con Google Firebase: ${user.email}`,
      actorId: user.id,
      actorName: user.name,
      ip: getClientIp(req),
    });
    await saveStore();
    void syncUserToFirestore(user).catch(() => undefined);
    return { success: true, data: { user: publicUser(user), session: safeSession(session), token } };
  }

  async linkFirebase(
    req: AuthedRequest,
    idToken: string,
  ): Promise<{ success: boolean; error?: string; code?: string }> {
    const store = await getStore();
    const user = req.authUser;
    if (!user) return { success: false, error: 'No autenticado', code: 'UNAUTHENTICATED' };
    try {
      const verified = await verifyGoogleIdToken(idToken, FIREBASE_PROJECT_ID);
      if (verified.email && verified.email.toLowerCase() !== user.email.toLowerCase()) {
        return {
          success: false,
          error: 'El token de Firebase corresponde a otro correo.',
          code: 'FIREBASE_EMAIL_MISMATCH',
        };
      }
      user.firebaseUid = verified.uid;
      user.updatedAt = new Date().toISOString();
      await saveStore();
      return { success: true };
    } catch {
      return {
        success: false,
        error: 'No se pudo verificar el token de Firebase.',
        code: 'INVALID_FIREBASE_TOKEN',
      };
    }
  }

  async forgotPassword(
    req: AuthedRequest,
    email: string,
  ): Promise<{ success: boolean; error?: string; code?: string }> {
    const store = await getStore();
    const user = findUserByEmail(store, email);
    if (user) {
      addLog(store, {
        level: 'security',
        category: 'security',
        message: `Solicitud de recuperación de contraseña para ${user.email}`,
        actorId: user.id,
        actorName: user.name,
        ip: getClientIp(req),
      });
      await saveStore();
    }
    return { success: true };
  }

  async getAuthStatus(req: AuthedRequest) {
    return {
      success: true,
      data: {
        user: req.authUser ? publicUser(req.authUser) : null,
        session: req.authSession ? safeSession(req.authSession) : null,
      },
    };
  }
}

export const authService = new AuthServiceImpl();
export { authService as authServiceInstance };