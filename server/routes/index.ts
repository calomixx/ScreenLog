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
import { authRoutes } from './authRoutes';
import { mediaRoutes } from './mediaRoutes';
import { libraryRoutes } from './libraryRoutes';
import { communityRoutes } from './communityRoutes';
import { testimonialRoutes } from './testimonialRoutes';
import { contactRoutes } from './contactRoutes';
import { settingsRoutes } from './settingsRoutes';
import { adminRoutes } from './adminRoutes';
import { ownerRoutes } from './ownerRoutes';
import { aiRoutes } from './aiRoutes';

export function createApiRouter(): Router {
  const router = Router();
  router.use(resolveSession);

  router.use('/auth', authRoutes);
  router.use('/media', mediaRoutes);
  router.use('/me/library', libraryRoutes);
  router.use('/community', communityRoutes);
  router.use('/testimonials', testimonialRoutes);
  router.use('/contact', contactRoutes);
  router.use('/settings', settingsRoutes);
  router.use('/admin', adminRoutes);
  router.use('/owner', ownerRoutes);
  router.use('/ai', aiRoutes);

  router.get('/healthz', (_req, res) => {
    res.status(200).json({ status: 'ok', uptime: process.uptime(), timestamp: new Date().toISOString() });
  });

  router.get('/api/health', (_req, res) => {
    res.status(200).json({ status: 'ok', uptime: process.uptime() });
  });

  router.get('/db-status', async (_req, res) => {
    const store = await getStore();

    let firestore: Record<string, number | string> | null = null;
    try {
      const db = getFirebaseFirestore();
      if (db) {
        const [users, catalog, reviews, serverUsers] = await Promise.all([
          db.collection('users').count().get(),
          db.collection('catalog_media').count().get(),
          db.collection('community_reviews').count().get(),
          db.collection('server_users').count().get(),
        ]);
        firestore = {
          users: users.data().count,
          catalogMedia: catalog.data().count,
          reviews: reviews.data().count,
          serverUsers: serverUsers.data().count,
        };
      } else {
        firestore = {
          serverAccess: 'browser-only',
          status:
            'Firebase Admin no configurado en el servidor; Firestore funciona directamente desde el navegador.',
        };
      }
    } catch (error) {
      if (isFirebaseIamError(error)) {
        markFirebaseAdminUnavailable();
      }
      firestore = {
        serverAccess: 'denied',
        message:
          'El hosting no tiene credenciales de Firestore, así que el respaldo del servidor queda desactivado. La app no se ve afectada: los usuarios, el catálogo y las reseñas se leen desde Firestore en el navegador.',
        detail: error instanceof Error ? error.message : String(error),
      };
    }

    res.json({
      success: true,
      database: 'Almacenamiento JSON del servidor',
      counts: {
        users: store.users.length,
        media: store.media.length,
        myListEntries: store.library.length,
        reviews: store.reviews.filter((review) => !review.deleted).length,
        testimonials: store.testimonials.length,
        tickets: store.tickets.length,
      },
      firestore,
    });
  });

  return router;
}

export { resolveSession } from './shared';