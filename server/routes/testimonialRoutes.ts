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

router.get('/', async (req, res) => {
  const store = await getStore();
  const items = [...store.testimonials].sort(
    (a, b) => b.likes - a.likes || b.createdAt.localeCompare(a.createdAt),
  );
  res.json({ success: true, data: items });
});

router.post('/', async (req, res) => {
  const store = await getStore();
  const { name, role, avatar, text, rating } = req.body || {};
  if (!name || !text || !rating) {
    return res.status(400).json({ success: false, error: 'Faltan campos obligatorios.', code: 'INVALID_DATA' });
  }
  const item = {
    id: randomUUID(),
    name: sanitizeText(name, 80),
    role: sanitizeText(role, 80),
    avatar: sanitizeText(avatar, 1000),
    text: sanitizeMultiline(text, 2000),
    rating: Math.max(1, Math.min(5, Math.round(Number(rating) || 5))),
    likes: 0,
    likedBy: [] as string[],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  store.testimonials.push(item);
  await saveStore();
  res.json({ success: true, data: item });
});

router.post('/:id/like', async (req, res) => {
  const store = await getStore();
  const item = store.testimonials.find((t) => t.id === req.params.id);
  if (!item) return res.status(404).json({ success: false, error: 'Testimonio no encontrado.', code: 'NOT_FOUND' });
  const index = item.likedBy.indexOf(req.authUser?.id || 'anonymous');
  if (index >= 0) {
    item.likedBy.splice(index, 1);
    item.likes--;
  } else {
    item.likedBy.push(req.authUser?.id || 'anonymous');
    item.likes++;
  }
  item.updatedAt = new Date().toISOString();
  await saveStore();
  res.json({ success: true, data: { liked: item.likedBy.includes(req.authUser?.id || 'anonymous'), likes: item.likes } });
});

export { router as testimonialRoutes };