import { Router } from 'express';
import { asyncRoute, getStore } from './shared';

const router = Router();

router.get(
  '/public',
  asyncRoute(async (_req, res) => {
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
        monitorModeEnforced: store.settings.monitorModeEnforced,
      },
    });
  }),
);

export { router as settingsRoutes };