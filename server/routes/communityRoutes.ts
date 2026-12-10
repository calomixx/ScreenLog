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

router.get('/reviews', async (req, res) => {
  const store = await getStore();
  const mediaId = sanitizeText(req.query.mediaId, 120);
  const items = store.reviews
    .filter((r) => !r.hidden && !r.deleted && (!mediaId || r.mediaId === mediaId))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 500)
    .map((r) => ({
      id: r.id,
      mediaId: r.mediaId,
      author: r.author,
      avatar: r.avatar,
      rating: r.rating,
      comment: r.comment,
      date: r.createdAt.slice(0, 10),
      createdAt: r.createdAt,
      likes: r.likes,
    }));
  res.json({ success: true, data: items });
});

router.post('/reviews', async (req, res) => {
  const store = await getStore();
  const user = req.authUser;
  if (!user) return;
  if (!store.settings.communityCommentsEnabled) {
    return res.status(403).json({ success: false, error: 'Los comentarios de la comunidad están desactivados.', code: 'COMMENTS_DISABLED' });
  }
  const mediaId = sanitizeText(req.body?.mediaId, 120);
  const comment = sanitizeMultiline(req.body?.comment, 2000);
  const rating = Math.max(1, Math.min(5, Math.round(Number(req.body?.rating) || 5)));
  if (!mediaId) return res.status(400).json({ success: false, error: 'Título no válido.', code: 'INVALID_MEDIA' });
  if (!comment) return res.status(400).json({ success: false, error: 'Escribe un comentario.', code: 'INVALID_COMMENT' });
  const record = {
    id: randomUUID(),
    mediaId,
    userId: user.id,
    author: user.name,
    avatar: user.avatar,
    rating,
    comment,
    createdAt: new Date().toISOString(),
    likes: 0,
    likedBy: [] as string[],
    hidden: false,
    deleted: false,
  };
  store.reviews.push(record);
  await saveStore();
  res.json({
    success: true,
    data: {
      id: record.id,
      mediaId: record.mediaId,
      author: record.author,
      avatar: record.avatar,
      rating: record.rating,
      comment: record.comment,
      date: record.createdAt.slice(0, 10),
      createdAt: record.createdAt,
      likes: 0,
    },
  });
});

router.post('/reviews/:id/like', async (req, res) => {
  const store = await getStore();
  const user = req.authUser;
  if (!user) return;
  const review = store.reviews.find((r) => r.id === req.params.id && !r.deleted);
  if (!review) return res.status(404).json({ success: false, error: 'Comentario no encontrado.', code: 'NOT_FOUND' });
  const index = review.likedBy.indexOf(user.id);
  let liked: boolean;
  if (index >= 0) {
    review.likedBy.splice(index, 1);
    liked = false;
  } else {
    review.likedBy.push(user.id);
    liked = true;
  }
  review.likes = review.likedBy.length;
  await saveStore();
  res.json({ success: true, data: { liked, likes: review.likes } });
});

router.get('/stats', async (req, res) => {
  const store = await getStore();
  res.json({ success: true, data: buildStats(store) });
});

export { router as communityRoutes };