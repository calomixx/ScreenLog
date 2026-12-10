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

router.get('/public', async (req, res) => {
  const store = await getStore();
  res.json({
    success: true,
    data: {
      portalName: store.settings.portalName,
      tagline: store.settings.tagline,
      logoUrl: store.settings.logoUrl,
      communityCommentsEnabled: store.settings.communityCommentsEnabled,
      allowPublicRegistration: store.settings.allowPublicRegistration,
      catalogPerPage: store.settings.catalogPerPage,
      modules: store.settings.modules,
      ratingBoxes: store.settings.ratingBoxes,
      catalogPerPage: store.settings.catalogPerPage,
      monitorModeEnforced: store.settings.monitorModeEnforced,
    },
  });
});

export { router as settingsRoutes };