import { Router } from 'express';
import {
  asyncRoute,
  getStore,
  randomUUID,
  requireAuth,
  safeError,
  sanitizeMultiline,
  sanitizeText,
  saveStore,
  type AuthedRequest,
} from './shared';

const router = Router();

router.get(
  '/',
  asyncRoute(async (_req, res) => {
    const store = await getStore();
    const items = [...store.testimonials].sort(
      (a, b) => b.likes - a.likes || b.createdAt.localeCompare(a.createdAt),
    );
    res.json({ success: true, data: items });
  }),
);

router.post(
  '/',
  requireAuth,
  asyncRoute(async (req: AuthedRequest, res) => {
    const store = await getStore();
    const user = req.authUser;
    if (!user) return;

    const content = sanitizeMultiline(req.body?.content, 1200);
    if (!content) {
      safeError(res, 400, 'Escribe tu opinión.', 'INVALID_CONTENT');
      return;
    }
    const rating = Number(req.body?.rating);
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      safeError(res, 400, 'Selecciona una calificación de 1 a 5.', 'INVALID_RATING');
      return;
    }

    const testimonial = {
      id: randomUUID(),
      userId: user.id,
      userName: user.name,
      userAvatar: user.avatar,
      userRole: user.role,
      rating: Math.round(rating),
      highlightFeature: sanitizeText(req.body?.highlightFeature, 100) || 'General',
      content,
      dateStr: 'Hoy',
      likes: 0,
      createdAt: new Date().toISOString(),
    };
    store.testimonials.unshift(testimonial);
    if (store.testimonials.length > 500) store.testimonials.length = 500;
    await saveStore();
    res.json({ success: true, data: testimonial });
  }),
);

export { router as testimonialRoutes };