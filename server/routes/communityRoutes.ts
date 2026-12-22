import { Router } from 'express';
import {
  asyncRoute,
  buildStats,
  getStore,
  randomUUID,
  requireAuth,
  safeError,
  sanitizeMultiline,
  sanitizeText,
  saveStore,
  type AuthedRequest,
  userReviewRateLimiter,
} from './shared';

const router = Router();

router.get(
  '/reviews',
  asyncRoute(async (req: AuthedRequest, res) => {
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
  }),
);

router.post(
  '/reviews',
  requireAuth,
  userReviewRateLimiter,
  asyncRoute(async (req: AuthedRequest, res) => {
    const store = await getStore();
    const user = req.authUser;
    if (!user) return;
    if (!store.settings.communityCommentsEnabled) {
      safeError(
        res,
        403,
        'Los comentarios de la comunidad están desactivados.',
        'COMMENTS_DISABLED',
      );
      return;
    }
    const mediaId = sanitizeText(req.body?.mediaId, 120);
    const comment = sanitizeMultiline(req.body?.comment, 2000);
    const rating = Math.max(1, Math.min(5, Math.round(Number(req.body?.rating) || 5)));
    if (!mediaId) {
      safeError(res, 400, 'Título no válido.', 'INVALID_MEDIA');
      return;
    }
    if (!comment) {
      safeError(res, 400, 'Escribe un comentario.', 'INVALID_COMMENT');
      return;
    }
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
  }),
);

router.post(
  '/reviews/:id/like',
  requireAuth,
  asyncRoute(async (req: AuthedRequest, res) => {
    const store = await getStore();
    const user = req.authUser;
    if (!user) return;
    const review = store.reviews.find((r) => r.id === req.params.id && !r.deleted);
    if (!review) {
      safeError(res, 404, 'Comentario no encontrado.', 'NOT_FOUND');
      return;
    }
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
  }),
);

router.get(
  '/stats',
  asyncRoute(async (_req, res) => {
    const store = await getStore();
    res.json({ success: true, data: buildStats(store) });
  }),
);

export { router as communityRoutes };