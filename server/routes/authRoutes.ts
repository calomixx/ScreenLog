import { Router, type Response } from 'express';
import {
  type AuthedRequest,
  FIREBASE_PROJECT_ID,
  addAudit,
  addLog,
  asyncRoute,
  authRateLimiter,
  checkForgotRateLimit,
  checkLoginRateLimit,
  cleanUsername,
  clearLoginFailures,
  clearSessionCookie,
  createFirebaseCustomToken,
  createSession,
  createUserRecord,
  detachSession,
  detachSessionsForUser,
  findUserByEmail,
  findUserById,
  findUserByIdentifier,
  getClientIp,
  getEmailValidationError,
  getFirebaseAdminStatus,
  getStore,
  hashPassword,
  ownerExists,
  publicUser,
  randomUUID,
  registerForgotAttempt,
  registerLoginFailure,
  requireAuth,
  safeError,
  safeSession,
  sanitizeText,
  saveStore,
  syncUserToFirestore,
  validatePassword,
  verifyFirebasePassword,
  verifyGoogleIdToken,
  verifyPassword,
} from './shared';

const router = Router();

router.get('/status', asyncRoute(async (req: AuthedRequest, res: Response) => {
  const store = await getStore();
  res.json({
    success: true,
    data: {
      needsSetup: !ownerExists(store),
      user: req.authUser ? publicUser(req.authUser) : null,
      session: req.authSession ? safeSession(req.authSession) : null,
      token: req.authToken || null,
      settings: {
        portalName: store.settings.portalName,
        tagline: store.settings.tagline,
        logoUrl: store.settings.logoUrl,
        communityCommentsEnabled: store.settings.communityCommentsEnabled,
        allowPublicRegistration: store.settings.allowPublicRegistration,
        catalogPerPage: store.settings.catalogPerPage,
        modules: store.settings.modules,
        ratingBoxes: store.settings.ratingBoxes,
        monitorModeEnforced: store.settings.monitorModeEnforced,
      },
    },
  });
}));

router.post('/setup', authRateLimiter, asyncRoute(async (req: AuthedRequest, res: Response) => {
  const store = await getStore();
  if (ownerExists(store)) {
    return safeError(res, 409, 'La plataforma ya tiene un propietario configurado.', 'SETUP_COMPLETED');
  }
  const name = sanitizeText(req.body?.name, 80);
  const email = sanitizeText(req.body?.email, 160).toLowerCase();
  const username = cleanUsername(req.body?.username || '');
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!name) return safeError(res, 400, 'Indica tu nombre.', 'INVALID_NAME');
  const emailErr = getEmailValidationError(email);
  if (emailErr) return safeError(res, 400, emailErr, 'INVALID_EMAIL');
  const passwordError = validatePassword(password);
  if (passwordError) return safeError(res, 400, passwordError, 'INVALID_PASSWORD');

  const user = createUserRecord({ name, username: username || undefined, email, password, role: 'owner' });
  store.users.push(user);
  store.settings.updatedAt = new Date().toISOString();
  store.settings.updatedBy = user.id;
  const { session, token } = await createSession(req, res, store, user, true);
  addLog(store, {
    level: 'security',
    category: 'auth',
    message: `Configuración inicial completada. Owner creado: ${email} (@${user.username})`,
    actorId: user.id,
    actorName: user.name,
    ip: getClientIp(req),
  });
  addAudit(store, {
    actorId: user.id,
    actorName: user.name,
    action: 'ownership.setup',
    targetType: 'user',
    targetId: user.id,
    targetName: user.name,
    result: 'success',
  });
  await saveStore();
  res.json({ success: true, data: { user: publicUser(user), session: safeSession(session), token } });
}));

router.post('/register', authRateLimiter, asyncRoute(async (req: AuthedRequest, res: Response) => {
  const store = await getStore();
  if (!store.settings.allowPublicRegistration) {
    return safeError(res, 403, 'El registro público está deshabilitado.', 'REGISTRATION_DISABLED');
  }
  const name = sanitizeText(req.body?.name, 80);
  const email = sanitizeText(req.body?.email, 160).toLowerCase();
  const rawUsername = cleanUsername(req.body?.username || '');
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!name) return safeError(res, 400, 'Indica tu nombre.', 'INVALID_NAME');
  const emailErr = getEmailValidationError(email);
  if (emailErr) return safeError(res, 400, emailErr, 'INVALID_EMAIL');
  const passwordError = validatePassword(password);
  if (passwordError) return safeError(res, 400, passwordError, 'INVALID_PASSWORD');
  if (findUserByEmail(store, email)) {
    return safeError(res, 409, 'Ya existe una cuenta con este correo.', 'EMAIL_IN_USE');
  }
  if (rawUsername) {
    if (rawUsername.length < 3) {
      return safeError(res, 400, 'El nombre de usuario debe tener al menos 3 caracteres.', 'INVALID_USERNAME');
    }
    if (findUserByIdentifier(store, rawUsername)) {
      return safeError(res, 409, 'Este nombre de usuario ya está en uso. Por favor elige otro.', 'USERNAME_IN_USE');
    }
  }
  const user = createUserRecord({
    name,
    username: rawUsername || undefined,
    email,
    password,
    role: 'user',
    avatar: typeof req.body?.avatar === 'string' ? req.body.avatar : undefined,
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
  res.json({ success: true, data: { user: publicUser(user), session: safeSession(session), token } });
}));

router.post('/login', authRateLimiter, asyncRoute(async (req: AuthedRequest, res: Response) => {
  const store = await getStore();
  const rawIdentifier = sanitizeText(
    req.body?.identifier || req.body?.email || req.body?.username,
    160,
  ).trim();
  const identifier = rawIdentifier.toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const remember = Boolean(req.body?.remember);
  const ip = getClientIp(req);
  const rateKey = `${ip}:${identifier}`;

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
    return safeError(res, 429, 'Demasiados intentos. Inténtalo de nuevo más tarde.', 'RATE_LIMITED');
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
      return safeError(res, 401, 'Usuario o contraseña incorrectos.', 'INVALID_CREDENTIALS');
    }

    const recovered = createUserRecord({
      id: identity.uid,
      name: identity.displayName || identifier.split('@')[0],
      email: identity.email,
      password,
      role: 'user',
      avatar: identity.photoUrl || undefined,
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
    return res.json({
      success: true,
      data: {
        user: publicUser(recovered),
        session: safeSession(session),
        token,
        mustChangePassword: recovered.mustChangePassword,
      },
    });
  }
  if (user.blocked) {
    addLog(store, {
      level: 'security',
      category: 'security',
      message: `Intento de acceso de cuenta bloqueada: ${user.email}`,
      actorId: user.id,
      actorName: user.name,
      ip,
    });
    await saveStore();
    return safeError(res, 403, 'Esta cuenta está bloqueada.', 'ACCOUNT_BLOCKED');
  }
  if (user.lockedUntil && new Date(user.lockedUntil).getTime() > Date.now()) {
    const retry = Math.ceil((new Date(user.lockedUntil).getTime() - Date.now()) / 1000);
    res.setHeader('Retry-After', String(retry));
    return safeError(res, 429, 'Cuenta bloqueada temporalmente por intentos fallidos.', 'TEMPORARILY_LOCKED');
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
    return safeError(res, 401, 'Usuario o contraseña incorrectos.', 'INVALID_CREDENTIALS');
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
  res.json({
    success: true,
    data: {
      user: publicUser(user),
      session: safeSession(session),
      token,
      mustChangePassword: user.mustChangePassword,
    },
  });
}));

router.post('/google', authRateLimiter, asyncRoute(async (req: AuthedRequest, res: Response) => {
  const ip = getClientIp(req);
  const store = await getStore();
  const idToken = typeof req.body?.idToken === 'string' ? req.body.idToken.trim() : '';

  if (!idToken) {
    return safeError(res, 400, 'Falta el token de autenticación de Google.', 'INVALID_GOOGLE_AUTH');
  }

  let claims: Awaited<ReturnType<typeof verifyGoogleIdToken>> | null = null;
  try {
    claims = await verifyGoogleIdToken(idToken, FIREBASE_PROJECT_ID);
  } catch {
    claims = null;
  }

  if (!claims) {
    addLog(store, {
      level: 'security',
      category: 'security',
      message: 'Token de Google inválido, alterado o expirado rechazado.',
      ip,
    });
    await saveStore();
    return safeError(res, 401, 'No se pudo iniciar sesión con Google. Inténtalo de nuevo.', 'INVALID_GOOGLE_TOKEN');
  }

  const uid = claims.uid;
  const email = claims.email;
  const name = sanitizeText(claims.name, 80) || email.split('@')[0] || 'Cinéfilo';
  const photoURL = sanitizeText(claims.picture, 1000);

  let user = findUserByEmail(store, email) || findUserById(store, uid);
  const now = new Date().toISOString();
  const bootstrapOwnerEmail = (process.env.BOOTSTRAP_OWNER_EMAIL || '').toLowerCase().trim();
  const isBootstrapOwner = Boolean(bootstrapOwnerEmail && email === bootstrapOwnerEmail);

  const defaultAvatarUrl = 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80';
  if (!user) {
    const baseUsername = cleanUsername(email.split('@')[0]) || 'cinefilo';
    let finalUsername = baseUsername;
    let counter = 1;
    while (findUserByIdentifier(store, finalUsername)) {
      finalUsername = `${baseUsername}${counter}`;
      counter += 1;
    }
    const { salt, hash } = hashPassword(randomUUID());
    user = {
      id: uid,
      name,
      username: finalUsername,
      email,
      passwordHash: hash,
      salt,
      role: isBootstrapOwner || !ownerExists(store) ? 'owner' : 'user',
      avatar: photoURL || defaultAvatarUrl,
      bio: '',
      favoriteGenres: ['Ciencia Ficción', 'Drama'],
      city: '',
      platforms: ['Netflix', 'Prime Video'],
      socialLinks: {},
      customFields: [],
      blocked: false,
      mustChangePassword: false,
      createdAt: now,
      updatedAt: now,
      lastLoginAt: now,
      failedLoginCount: 0,
      lockedUntil: null,
    };
    store.users.push(user);
  } else {
    if (user.blocked) {
      return safeError(res, 403, 'Esta cuenta está bloqueada.', 'ACCOUNT_BLOCKED');
    }
    if (isBootstrapOwner && user.role === 'user') {
      user.role = 'owner';
    }
    if (photoURL && (!user.avatar || user.avatar === defaultAvatarUrl)) {
      user.avatar = photoURL;
    }
    user.lastLoginAt = now;
    user.updatedAt = now;
  }

  const { session, token } = await createSession(req, res, store, user, true);
  addLog(store, {
    level: 'info',
    category: 'auth',
    message: `Inicio de sesión con Google Firebase: ${user.email}`,
    actorId: user.id,
    actorName: user.name,
    ip,
  });
  await saveStore();
  void syncUserToFirestore(user).catch(() => undefined);

  res.json({
    success: true,
    data: {
      user: publicUser(user),
      session: safeSession(session),
      token,
      mustChangePassword: false,
    },
  });
}));

router.post('/forgot-password', authRateLimiter, asyncRoute(async (req: AuthedRequest, res: Response) => {
  const ip = getClientIp(req);
  const email = sanitizeText(req.body?.email, 160).toLowerCase();
  const rate = checkForgotRateLimit(`${ip}:forgot`);
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfter));
    return safeError(res, 429, 'Demasiadas solicitudes. Inténtalo más tarde.', 'RATE_LIMITED');
  }
  registerForgotAttempt(`${ip}:forgot`);
  const store = await getStore();
  const user = findUserByEmail(store, email);
  if (user) {
    addLog(store, {
      level: 'security',
      category: 'security',
      message: `Solicitud de recuperación de contraseña para ${user.email}`,
      actorId: user.id,
      actorName: user.name,
      ip,
    });
    await saveStore();
  }
  res.json({
    success: true,
    message: 'Si el correo existe en TakeVault Pro, un administrador podrá restablecer la contraseña de forma segura.',
  });
}));

router.post('/logout', requireAuth, asyncRoute(async (req: AuthedRequest, res: Response) => {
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
  res.json({ success: true });
}));

router.post('/logout-all', requireAuth, asyncRoute(async (req: AuthedRequest, res: Response) => {
  const store = await getStore();
  if (!req.authUser) return;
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
  res.json({ success: true });
}));

router.get('/me', requireAuth, asyncRoute(async (req: AuthedRequest, res: Response) => {
  res.json({
    success: true,
    data: {
      user: req.authUser ? publicUser(req.authUser) : null,
      session: req.authSession ? safeSession(req.authSession) : null,
    },
  });
}));

router.get('/session', requireAuth, asyncRoute(async (req: AuthedRequest, res: Response) => {
  res.json({
    success: true,
    data: {
      session: req.authSession ? safeSession(req.authSession) : null,
    },
  });
}));

router.post('/firebase-token', requireAuth, asyncRoute(async (req: AuthedRequest, res: Response) => {
  const user = req.authUser;
  if (!user) return;

  const status = getFirebaseAdminStatus();
  if (!status.ready) {
    return res.json({
      success: true,
      data: {
        token: null,
        available: false,
        code: 'FIREBASE_ADMIN_NOT_CONFIGURED',
        message: status.message,
      },
    });
  }

  try {
    const token = await createFirebaseCustomToken(user.firebaseUid || user.id, user.email, user.name);
    res.json({ success: true, data: { token, available: true } });
  } catch (error) {
    res.json({
      success: true,
      data: {
        token: null,
        available: false,
        code: 'FIREBASE_ADMIN_UNAVAILABLE',
        message: `No se pudo firmar la sesión de Firebase: ${error instanceof Error ? error.message : String(error)}`,
      },
    });
  }
}));

router.post('/link-firebase', requireAuth, asyncRoute(async (req: AuthedRequest, res: Response) => {
  const store = await getStore();
  const user = req.authUser;
  if (!user) return;
  const idToken = typeof req.body?.idToken === 'string' ? req.body.idToken.trim() : '';
  if (!idToken) {
    return safeError(res, 400, 'Falta idToken de Firebase.', 'MISSING_ID_TOKEN');
  }
  try {
    const verified = await verifyGoogleIdToken(idToken, FIREBASE_PROJECT_ID);
    if (!verified) {
      return safeError(res, 401, 'No se pudo verificar el token de Firebase.', 'INVALID_FIREBASE_TOKEN');
    }
    if (verified.email && verified.email.toLowerCase() !== user.email.toLowerCase()) {
      return safeError(res, 403, 'El token de Firebase corresponde a otro correo.', 'FIREBASE_EMAIL_MISMATCH');
    }
    user.firebaseUid = verified.uid;
    user.updatedAt = new Date().toISOString();
    await saveStore();
    res.json({ success: true, data: { user: publicUser(user) } });
  } catch (error) {
    safeError(
      res,
      401,
      error instanceof Error ? error.message : 'No se pudo verificar el token de Firebase.',
      'INVALID_FIREBASE_TOKEN',
    );
  }
}));

router.post('/change-password', requireAuth, asyncRoute(async (req: AuthedRequest, res: Response) => {
  const store = await getStore();
  const user = req.authUser;
  if (!user) return;
  const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
  if (!verifyPassword(currentPassword, user.salt, user.passwordHash)) {
    return safeError(res, 401, 'La contraseña actual no es correcta.', 'INVALID_PASSWORD');
  }
  const passwordError = validatePassword(newPassword);
  if (passwordError) return safeError(res, 400, passwordError, 'INVALID_PASSWORD');
  if (currentPassword === newPassword) {
    return safeError(res, 400, 'La nueva contraseña debe ser diferente.', 'SAME_PASSWORD');
  }
  const { salt, hash } = hashPassword(newPassword);
  user.salt = salt;
  user.passwordHash = hash;
  user.mustChangePassword = false;
  user.updatedAt = new Date().toISOString();
  const currentSessionId = req.authSession?.id;
  store.sessions = store.sessions.filter(
    (s) => s.userId !== user.id || s.id === currentSessionId,
  );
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
  res.json({ success: true, message: 'Contraseña actualizada correctamente.' });
}));

export { router as authRoutes };