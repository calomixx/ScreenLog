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

const router = Router();
router.use(resolveSession);

const ownerOnly = (req: any, res: any, next: any) => {
  if (!req.authUser) return res.status(401).json({ success: false, error: 'Debes iniciar sesión.', code: 'UNAUTHENTICATED' });
  if (req.authUser.role !== 'owner') return res.status(403).json({ success: false, error: 'Solo el propietario puede acceder.', code: 'FORBIDDEN' });
  next();
};

router.get('/billing', async (req, res) => {
  const store = await getStore();
  res.json({ success: true, data: store.settings.billing || {} });
});

router.put('/billing', async (req, res) => {
  const store = await getStore();
  const { plan, paymentMethod, autoRenew } = req.body || {};
  if (plan) store.settings.billing = { ...store.settings.billing, plan, paymentMethod, autoRenew };
  store.settings.updatedAt = new Date().toISOString();
  store.settings.updatedBy = req.authUser?.id;
  await saveStore();
  res.json({ success: true, data: store.settings.billing });
});

router.get('/credentials', async (req, res) => {
  const store = await getStore();
  const creds = store.settings.credentials || {};
  const safe = {
    firebase: creds.firebase ? { projectId: creds.firebase.projectId } : null,
    tmdb: creds.tmdb ? { apiKey: creds.tmdb.apiKey ? '****' : null } : null,
    gemini: creds.gemini ? { apiKey: creds.gemini.apiKey ? '****' : null } : null,
    resend: creds.resend ? { apiKey: creds.resend.apiKey ? '****' : null } : null,
    smtp: creds.smtp ? { host: creds.smtp.host, port: creds.smtp.port, user: creds.smtp.user } : null,
  };
  res.json({ success: true, data: safe });
});

router.put('/credentials', async (req, res) => {
  const store = await getStore();
  const creds = req.body || {};
  store.settings.credentials = { ...store.settings.credentials, ...creds };
  store.settings.updatedAt = new Date().toISOString();
  store.settings.updatedBy = req.authUser?.id;
  await saveStore();
  res.json({ success: true, message: 'Credenciales actualizadas.' });
});

router.post('/credentials/test', async (req, res) => {
  res.json({ success: true, message: 'Test de credenciales no implementado.' });
});

export { router as ownerRoutes };