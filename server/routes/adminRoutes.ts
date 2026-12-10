import { Router } from 'express';
import {
  resolveSession,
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
  asyncRoute,
  safeError,
  safeSession,
  setSessionCookie,
  clearSessionCookie,
  createSession,
  detachSession,
  detachSessionsForUser,
  canManageTarget,
  addLog,
  addAudit,
  validateEmail,
  validatePassword,
  cleanUsername,
  sanitizeText,
  hashPassword,
  getClientIp,
} from './shared';
import { listFirestoreUsers } from '../firestore-users';

const router = Router();
router.use(resolveSession);

const staffOnly = (req: any, res: any, next: any) => {
  if (!req.authUser) return res.status(401).json({ success: false, error: 'Debes iniciar sesión.', code: 'UNAUTHENTICATED' });
  if (req.authUser.role !== 'owner' && req.authUser.role !== 'admin') return res.status(403).json({ success: false, error: 'No tienes permisos.', code: 'FORBIDDEN' });
  next();
};

router.get('/users', async (req, res) => {
  const store = await getStore();
  const search = sanitizeText(req.query.search, 100).toLowerCase();
  const roleFilter = sanitizeText(req.query.role, 20);
  const statusFilter = sanitizeText(req.query.status, 20);

  type AdminUserRow = ReturnType<typeof publicUser> & { sessionsCount: number };

  const rows: AdminUserRow[] = store.users.map((u) => ({
    ...publicUser(u),
    sessionsCount: store.sessions.filter((s) => s.userId === u.id).length,
  }));

  try {
    const cloudUsers = await listFirestoreUsers();
    const rowByEmail = new Map(rows.map((row) => [row.email.trim().toLowerCase(), row]));
    for (const cloud of cloudUsers) {
      const email = cloud.email.trim().toLowerCase();
      if (!email) continue;
      const existingRow = rowByEmail.get(email);
      if (existingRow) {
        if (!existingRow.firebaseUid) existingRow.firebaseUid = cloud.uid;
        continue;
      }
      const name = cloud.displayName || email.split('@')[0] || 'Cinéfilo';
      const createdAt = cloud.createdAt || new Date().toISOString();
      const usernameBase = name.toLowerCase().replace(/[^a-z0-9._-]/g, '') || email.split('@')[0];
      const username = usernameBase.slice(0, 30);
      const defaultAvatar = 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80';
      const newRow: AdminUserRow = {
        id: cloud.uid,
        name,
        username,
        email: cloud.email,
        role: 'user',
        avatar: cloud.photoURL || defaultAvatar,
        bio: '',
        favoriteGenres: cloud.favoriteGenres,
        city: '',
        platforms: [],
        socialLinks: {},
        customFields: [],
        blocked: false,
        mustChangePassword: false,
        monitorOnly: false,
        firebaseUid: cloud.uid,
        joinedDate: createdAt.slice(0, 10),
        createdAt,
        lastLoginAt: null,
        sessionsCount: 0,
      };
      rows.push(newRow);
      rowByEmail.set(email, newRow);
    }
  } catch (error) {
    console.warn('El panel seguirá mostrando solo las cuentas del servidor:', error);
  }

  const items = rows
    .filter((u) => {
      if (search && !`${u.name} ${u.email}`.toLowerCase().includes(search)) return false;
      if (roleFilter && u.role !== roleFilter) return false;
      if (statusFilter === 'blocked' && !u.blocked) return false;
      if (statusFilter === 'active' && u.blocked) return false;
      return true;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json({ success: true, data: items });
});

router.post('/users', async (req, res) => {
  const store = await getStore();
  const actor = req.authUser;
  if (!actor) return;

  const name = sanitizeText(req.body?.name, 80);
  const email = sanitizeText(req.body?.email, 160).toLowerCase();
  const rawUsername = cleanUsername(req.body?.username || '');
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const requestedRole = sanitizeText(req.body?.role, 20);
  const role = requestedRole === 'admin' && actor.role === 'owner' ? 'admin' : 'user';
  const firebaseUid = sanitizeText(req.body?.firebaseUid, 128) || null;

  if (!name) return res.status(400).json({ success: false, error: 'Indica el nombre del usuario.', code: 'INVALID_NAME' });
  const emailErr = getEmailValidationError(email);
  if (emailErr) return res.status(400).json({ success: false, error: emailErr, code: 'INVALID_EMAIL' });
  const passwordError = validatePassword(password);
  if (passwordError) return res.status(400).json({ success: false, error: passwordError, code: 'INVALID_PASSWORD' });

  if (findUserByEmail(store, email)) {
    return res.status(409).json({ success: false, error: 'Ya existe un usuario con este correo.', code: 'EMAIL_IN_USE' });
  }
  if (rawUsername && findUserByIdentifier(store, rawUsername)) {
    return res.status(409).json({ success: false, error: 'Este nombre de usuario ya está en uso.', code: 'USERNAME_IN_USE' });
  }

  const user = createUserRecord({
    id: firebaseUid || undefined,
    name,
    username: rawUsername || undefined,
    email,
    password,
    role,
  });
  if (firebaseUid) user.firebaseUid = firebaseUid;
  store.users.push(user);

  addLog(store, {
    level: 'info',
    category: 'admin',
    message: `Usuario creado desde consola admin: ${email} (rol: ${role})`,
    actorId: actor.id,
    actorName: actor.name,
    target: email,
    ip: getClientIp(req),
  });
  addAudit(store, {
    actorId: actor.id,
    actorName: actor.name,
    action: 'user.create',
    targetType: 'user',
    targetId: user.id,
    targetName: user.name,
    result: 'success',
  });
  await saveStore();
  void syncUserToFirestore(user).catch(() => undefined);
  res.json({ success: true, data: publicUser(user) });
});

router.post('/sync-users', async (req, res) => {
  const store = await getStore();
  const incoming: unknown[] = Array.isArray(req.body?.users) ? req.body.users : [];
  if (incoming.length === 0) {
    return res.status(400).json({ success: false, error: 'No se recibieron usuarios para sincronizar.', code: 'EMPTY_SYNC' });
  }
  let imported = 0;
  let skipped = 0;
  for (const inc of incoming) {
    if (!inc || !inc.email) { skipped++; continue; }
    const email = String(inc.email).trim().toLowerCase();
    if (findUserByEmail(store, email)) { skipped++; continue; }
    const name = sanitizeText(inc.name, 80) || email.split('@')[0] || 'Cinéfilo';
    const username = cleanUsername(inc.username || name);
    const password = inc.password || randomUUID();
    const user = createUserRecord({ name, username, email, password, role: 'user', avatar: inc.avatar });
    if (inc.firebaseUid) user.firebaseUid = sanitizeFirestoreId(inc.firebaseUid);
    store.users.push(user);
    imported++;
  }
  await saveStore();
  res.json({ success: true, message: `${imported} usuarios importados, ${skipped} omitidos.` });
});

export { router as adminRoutes };