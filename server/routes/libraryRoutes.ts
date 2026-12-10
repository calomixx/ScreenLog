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
  if (!req.authUser) return;
  if (isMonitorStoredUser(req.authUser)) {
    return res.json({ success: true, data: {} });
  }
  const entries = store.library.filter((e) => e.userId === req.authUser?.id);
  const reviews: Record<string, any> = {};
  for (const entry of entries) {
    reviews[entry.mediaId] = { ...entry.review, hidden: entry.hidden };
  }
  res.json({ success: true, data: reviews });
});

router.put('/:mediaId', async (req, res) => {
  const store = await getStore();
  const user = req.authUser;
  if (!user) return;
  if (isMonitorStoredUser(user)) {
    return res.status(403).json({ success: false, error: 'Daemon opera como Superusuario de Monitoreo y Soporte; no administra lista personal.', code: 'MONITOR_ACCOUNT_NO_LIBRARY' });
  }
  const mediaId = sanitizeText(req.params.mediaId, 120);
  if (!mediaId) return res.status(400).json({ success: false, error: 'Título no válido.', code: 'INVALID_MEDIA' });
  const body = req.body?.review || req.body || {};
  const statuses: string[] = ['pendiente', 'en_proceso', 'terminada'];
  const status = statuses.includes(body.status) ? body.status : 'pendiente';
  const stars = Math.max(0, Math.min(5, Number(body.stars) || 0));
  const rewatchOptions: string[] = ['si_totalmente', 'quizas', 'no_suficiente', 'jamas'];
  const wouldRewatch = rewatchOptions.includes(body.wouldRewatch)
    ? body.wouldRewatch
    : 'quizas';
  const review = {
    mediaId,
    status,
    stars,
    year: Number(body.year) || new Date().getFullYear(),
    genres: Array.isArray(body.genres)
      ? body.genres.filter((g: unknown) => typeof g === 'string').map((g: string) => sanitizeText(g, 40)).slice(0, 12)
      : [],
    evaluation: sanitizeText(body.evaluation, 80),
    critique: sanitizeMultiline(body.critique, 4000),
    director: sanitizeText(body.director, 120),
    watchedDate: sanitizeText(body.watchedDate, 20),
    platform: sanitizeText(body.platform, 80),
    wouldRewatch,
    favoriteMoment: sanitizeText(body.favoriteMoment, 500),
    scriptRating: body.scriptRating ? Math.max(1, Math.min(10, Number(body.scriptRating))) : undefined,
    actingRating: body.actingRating ? Math.max(1, Math.min(10, Number(body.actingRating))) : undefined,
    directionRating: body.directionRating ? Math.max(1, Math.min(10, Number(body.directionRating))) : undefined,
    soundtrackRating: body.soundtrackRating ? Math.max(1, Math.min(10, Number(body.soundtrackRating))) : undefined,
    cinematographyRating: body.cinematographyRating ? Math.max(1, Math.min(10, Number(body.cinematographyRating))) : undefined,
    pacingRating: body.pacingRating ? Math.max(1, Math.min(10, Number(body.pacingRating))) : undefined,
    emotionalImpact: body.emotionalImpact ? Math.max(1, Math.min(10, Number(body.emotionalImpact))) : undefined,
    shortVerdict: sanitizeText(body.shortVerdict, 300),
    favoriteCharacter: sanitizeText(body.favoriteCharacter, 120),
    quote: sanitizeText(body.quote, 300),
    recommendation: ['si', 'quizas', 'no'].includes(body.recommendation) ? body.recommendation : 'si',
    moodRecommendation: sanitizeText(body.moodRecommendation, 100),
    tags: Array.isArray(body.tags)
      ? body.tags.filter((t: unknown) => typeof t === 'string').map((t: string) => sanitizeText(t, 50)).slice(0, 15)
      : [],
    updatedAt: new Date().toISOString(),
  };
  const existing = store.library.find((e) => e.userId === user.id && e.mediaId === mediaId);
  if (existing) {
    existing.review = review;
    existing.updatedAt = review.updatedAt;
    existing.hidden = false;
  } else {
    store.library.push({
      id: randomUUID(),
      userId: user.id,
      mediaId,
      review,
      hidden: false,
      updatedAt: review.updatedAt,
    });
  }
  await saveStore();
  res.json({ success: true, data: review });
});

router.delete('/:mediaId', async (req, res) => {
  const store = await getStore();
  if (!req.authUser) return;
  const mediaId = sanitizeText(req.params.mediaId, 120);
  store.library = store.library.filter(
    (e) => !(e.userId === req.authUser?.id && e.mediaId === mediaId),
  );
  await saveStore();
  res.json({ success: true });
});

export { router as libraryRoutes };