import { Router, type Response } from 'express';
import {
  type AuthedRequest,
  asyncRoute,
  cleanUsername,
  findUserByIdentifier,
  getStore,
  isMonitorStoredUser,
  publicUser,
  randomUUID,
  requireAuth,
  safeError,
  sanitizeMultiline,
  sanitizeText,
  saveStore,
  syncUserToFirestore,
  userReviewRateLimiter,
} from './shared';
import type { RewatchChoice, WatchStatus } from '../../src/types';

const router = Router();

router.patch('/profile', requireAuth, asyncRoute(async (req: AuthedRequest, res: Response) => {
  const store = await getStore();
  const user = req.authUser;
  if (!user) return;

  const body = req.body || {};
  if (typeof body.name === 'string' && sanitizeText(body.name, 80)) {
    user.name = sanitizeText(body.name, 80);
  }
  if (typeof body.username === 'string') {
    const sanitizedUsername = cleanUsername(body.username);
    if (sanitizedUsername) {
      if (sanitizedUsername.length < 3) {
        return safeError(res, 400, 'El nombre de usuario debe tener al menos 3 caracteres.', 'INVALID_USERNAME');
      }
      const existing = findUserByIdentifier(store, sanitizedUsername);
      if (existing && existing.id !== user.id) {
        return safeError(res, 409, 'Este nombre de usuario ya está en uso. Por favor elige otro.', 'USERNAME_IN_USE');
      }
      user.username = sanitizedUsername;
    }
  }
  if (typeof body.bio === 'string') user.bio = sanitizeMultiline(body.bio, 500);
  if (typeof body.city === 'string') user.city = sanitizeText(body.city, 120);
  if (typeof body.avatar === 'string' && body.avatar.length < 800000) user.avatar = body.avatar;
  if (Array.isArray(body.favoriteGenres)) {
    user.favoriteGenres = body.favoriteGenres
      .filter((g: unknown): g is string => typeof g === 'string')
      .map((g) => sanitizeText(g, 40))
      .filter(Boolean)
      .slice(0, 20);
  }
  if (Array.isArray(body.platforms)) {
    user.platforms = body.platforms
      .filter((p: unknown): p is string => typeof p === 'string')
      .map((p) => sanitizeText(p, 40))
      .filter(Boolean)
      .slice(0, 20);
  }
  if (body.socialLinks && typeof body.socialLinks === 'object') {
    user.socialLinks = {
      letterboxd: sanitizeText(body.socialLinks.letterboxd, 200),
      instagram: sanitizeText(body.socialLinks.instagram, 200),
      twitter: sanitizeText(body.socialLinks.twitter, 200),
    };
  }
  if (Array.isArray(body.customFields)) {
    user.customFields = body.customFields
      .filter((f: unknown): f is Record<string, unknown> => Boolean(f && typeof f === 'object'))
      .map((f) => ({
        id: typeof f.id === 'string' ? sanitizeText(f.id, 60) : randomUUID(),
        label: sanitizeText(f.label, 60),
        value: sanitizeText(f.value, 200),
      }))
      .filter((f: { label: string }) => f.label)
      .slice(0, 12);
  }
  user.updatedAt = new Date().toISOString();
  await saveStore();
  void syncUserToFirestore(user).catch(() => undefined);
  res.json({ success: true, data: { user: publicUser(user) } });
}));

router.get('/library', requireAuth, asyncRoute(async (req: AuthedRequest, res: Response) => {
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
}));

router.put('/library/:mediaId', requireAuth, userReviewRateLimiter, asyncRoute(async (req: AuthedRequest, res: Response) => {
  const store = await getStore();
  const user = req.authUser;
  if (!user) return;
  if (isMonitorStoredUser(user)) {
    return safeError(
      res,
      403,
      'Daemon opera como Superusuario de Monitoreo y Soporte; no administra lista personal.',
      'MONITOR_ACCOUNT_NO_LIBRARY',
    );
  }
  const mediaId = sanitizeText(req.params.mediaId, 120);
  if (!mediaId) return safeError(res, 400, 'Título no válido.', 'INVALID_MEDIA');
  const body = req.body?.review || req.body || {};
  const statuses: WatchStatus[] = ['pendiente', 'en_proceso', 'terminada'];
  const status: WatchStatus = statuses.includes(body.status) ? body.status : 'pendiente';
  const stars = Math.max(0, Math.min(5, Number(body.stars) || 0));
  const rewatchOptions: RewatchChoice[] = ['si_totalmente', 'quizas', 'no_suficiente', 'jamas'];
  const wouldRewatch: RewatchChoice = rewatchOptions.includes(body.wouldRewatch)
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
    recommendation: (['si', 'quizas', 'no'].includes(body.recommendation) ? body.recommendation : 'si') as 'si' | 'quizas' | 'no',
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
}));

router.delete('/library/:mediaId', requireAuth, asyncRoute(async (req: AuthedRequest, res: Response) => {
  const store = await getStore();
  if (!req.authUser) return;
  const mediaId = sanitizeText(req.params.mediaId, 120);
  store.library = store.library.filter(
    (e) => !(e.userId === req.authUser?.id && e.mediaId === mediaId),
  );
  await saveStore();
  res.json({ success: true });
}));

export { router as libraryRoutes };