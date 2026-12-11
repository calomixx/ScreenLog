import { Router } from 'express';
import {
  addAudit,
  addLog,
  asyncRoute,
  canManageTarget,
  cleanUsername,
  createUserRecord,
  detachSessionsForUser,
  findUserByEmail,
  findUserById,
  findUserByIdentifier,
  generateTemporaryPassword,
  getClientIp,
  getEmailValidationError,
  getStore,
  hashPassword,
  isMonitorStoredUser,
  listFirestoreUsers,
  mergePortalModules,
  mergeRatingBoxes,
  ownerOnly,
  publicUser,
  safeError,
  sanitizeMultiline,
  sanitizeText,
  saveStore,
  staffOnly,
  syncUserToFirestore,
  validatePassword,
  type AuthedRequest,
} from './shared';

const router = Router();

router.get(
  '/users',
  staffOnly,
  asyncRoute(async (req: AuthedRequest, res) => {
    const store = await getStore();
    const search = sanitizeText(req.query.search, 100).toLowerCase();
    const roleFilter = sanitizeText(req.query.role, 20);
    const statusFilter = sanitizeText(req.query.status, 20);

    type AdminUserRow = ReturnType<typeof publicUser> & { sessionsCount: number };

    const rows: AdminUserRow[] = store.users.map((u) => ({
      ...publicUser(u),
      sessionsCount: store.sessions.filter((s) => s.userId === u.id).length,
    }));

    try {
      const cloudUsers = await listFirestoreUsers();
      const rowByEmail = new Map(rows.map((row) => [row.email.trim().toLowerCase(), row]));
      for (const cloud of cloudUsers) {
        const email = cloud.email.trim().toLowerCase();
        if (!email) continue;
        const existingRow = rowByEmail.get(email);
        if (existingRow) {
          if (!existingRow.firebaseUid) existingRow.firebaseUid = cloud.uid;
          continue;
        }
        const name = cloud.displayName || email.split('@')[0] || 'Cinéfilo';
        const createdAt = cloud.createdAt || new Date().toISOString();
        const usernameBase = name.toLowerCase().replace(/[^a-z0-9._-]/g, '') || email.split('@')[0];
        const username = usernameBase.slice(0, 30);
        const defaultAvatar =
          'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80';
        const newRow: AdminUserRow = {
          id: cloud.uid,
          name,
          username,
          email: cloud.email,
          role: 'user',
          avatar: cloud.photoURL || defaultAvatar,
          bio: '',
          favoriteGenres: cloud.favoriteGenres,
          city: '',
          platforms: [],
          socialLinks: {},
          customFields: [],
          blocked: false,
          mustChangePassword: false,
          monitorOnly: false,
          firebaseUid: cloud.uid,
          joinedDate: createdAt.slice(0, 10),
          createdAt,
          lastLoginAt: null,
          sessionsCount: 0,
        };
        rows.push(newRow);
        rowByEmail.set(email, newRow);
      }
    } catch (error) {
      console.warn('El panel seguirá mostrando solo las cuentas del servidor:', error);
    }

    const items = rows
      .filter((u) => {
        if (search && !`${u.name} ${u.email}`.toLowerCase().includes(search)) return false;
        if (roleFilter && u.role !== roleFilter) return false;
        if (statusFilter === 'blocked' && !u.blocked) return false;
        if (statusFilter === 'active' && u.blocked) return false;
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    res.json({ success: true, data: items });
  }),
);

router.post(
  '/users',
  staffOnly,
  asyncRoute(async (req: AuthedRequest, res) => {
    const store = await getStore();
    const actor = req.authUser;
    if (!actor) return;

    const name = sanitizeText(req.body?.name, 80);
    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    const rawUsername = cleanUsername(req.body?.username || '');
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const requestedRole = sanitizeText(req.body?.role, 20);
    const role = requestedRole === 'admin' && actor.role === 'owner' ? 'admin' : 'user';
    const firebaseUid = sanitizeText(req.body?.firebaseUid, 128) || null;

    if (!name) {
      safeError(res, 400, 'Indica el nombre del usuario.', 'INVALID_NAME');
      return;
    }
    const emailErr = getEmailValidationError(email);
    if (emailErr) {
      safeError(res, 400, emailErr, 'INVALID_EMAIL');
      return;
    }
    const passwordError = validatePassword(password);
    if (passwordError) {
      safeError(res, 400, passwordError, 'INVALID_PASSWORD');
      return;
    }
    if (findUserByEmail(store, email)) {
      safeError(res, 409, 'Ya existe un usuario con este correo.', 'EMAIL_IN_USE');
      return;
    }
    if (rawUsername && findUserByIdentifier(store, rawUsername)) {
      safeError(res, 409, 'Este nombre de usuario ya está en uso.', 'USERNAME_IN_USE');
      return;
    }

    const user = createUserRecord({
      id: firebaseUid || undefined,
      name,
      username: rawUsername || undefined,
      email,
      password,
      role,
    });
    if (firebaseUid) user.firebaseUid = firebaseUid;
    store.users.push(user);

    addLog(store, {
      level: 'info',
      category: 'admin',
      message: `Usuario creado desde consola admin: ${email} (rol: ${role})`,
      actorId: actor.id,
      actorName: actor.name,
      target: email,
      ip: getClientIp(req),
    });
    addAudit(store, {
      actorId: actor.id,
      actorName: actor.name,
      action: 'user.create',
      targetType: 'user',
      targetId: user.id,
      targetName: user.name,
      result: 'success',
    });
    await saveStore();
    void syncUserToFirestore(user).catch(() => undefined);
    res.json({ success: true, data: publicUser(user) });
  }),
);

router.post(
  '/sync-users',
  staffOnly,
  asyncRoute(async (req: AuthedRequest, res) => {
    const store = await getStore();
    const incoming: unknown[] = Array.isArray(req.body?.users) ? req.body.users : [];
    if (incoming.length === 0) {
      safeError(res, 400, 'No se recibieron usuarios para sincronizar.', 'EMPTY_SYNC');
      return;
    }

    const takenUsernames = new Set(store.users.map((u) => (u.username || '').toLowerCase()));
    const uniqueUsername = (base: string) => {
      const clean = cleanUsername(base) || 'usuario';
      if (!takenUsernames.has(clean)) {
        takenUsernames.add(clean);
        return clean;
      }
      for (let i = 2; i < 1000; i += 1) {
        const candidate = `${clean}${i}`;
        if (!takenUsernames.has(candidate)) {
          takenUsernames.add(candidate);
          return candidate;
        }
      }
      return `${clean}${Date.now()}`;
    };

    let created = 0;
    let updated = 0;
    let skipped = 0;

    for (const raw of incoming.slice(0, 500)) {
      if (!raw || typeof raw !== 'object') {
        skipped += 1;
        continue;
      }
      const item = raw as Record<string, unknown>;
      const uid = sanitizeText(item.uid, 128);
      const email = sanitizeText(item.email, 160).toLowerCase();
      if (!uid || !email || !/^[a-zA-Z0-9_-]+$/.test(uid) || !email.includes('@')) {
        skipped += 1;
        continue;
      }
      const name = sanitizeText(item.displayName, 80) || email.split('@')[0] || 'Cinéfilo';
      const avatar =
        typeof item.photoURL === 'string' && item.photoURL.length <= 1000 ? item.photoURL : '';
      const genres = Array.isArray(item.favoriteGenres)
        ? item.favoriteGenres
            .filter((genre): genre is string => typeof genre === 'string')
            .map((genre) => sanitizeText(genre, 40))
            .filter(Boolean)
            .slice(0, 10)
        : [];

      const existing =
        store.users.find((user) => user.id === uid) || store.users.find((user) => user.email === email);
      if (existing) {
        let changed = false;
        if (name && existing.name !== name) {
          existing.name = name;
          changed = true;
        }
        if (avatar && existing.avatar !== avatar) {
          existing.avatar = avatar;
          changed = true;
        }
        if (genres.length > 0) {
          const current = existing.favoriteGenres || [];
          const same =
            current.length === genres.length && current.every((genre, index) => genre === genres[index]);
          if (!same) {
            existing.favoriteGenres = genres;
            changed = true;
          }
        }
        if (changed) {
          existing.updatedAt = new Date().toISOString();
          updated += 1;
        } else {
          skipped += 1;
        }
        continue;
      }

      const now = new Date().toISOString();
      store.users.push({
        id: uid,
        name,
        username: uniqueUsername(name || email.split('@')[0]),
        email,
        passwordHash: '',
        salt: '',
        role: 'user',
        avatar:
          avatar ||
          'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80',
        bio: '',
        favoriteGenres: genres,
        city: '',
        platforms: [],
        socialLinks: {},
        customFields: [],
        blocked: false,
        mustChangePassword: false,
        createdAt: typeof item.createdAt === 'string' && item.createdAt.length <= 40 ? item.createdAt : now,
        updatedAt: now,
        lastLoginAt: null,
        failedLoginCount: 0,
        lockedUntil: null,
      });
      created += 1;
    }

    addLog(store, {
      level: 'info',
      category: 'admin',
      message: `Sincronización de usuarios desde Firestore: ${created} creados, ${updated} actualizados, ${skipped} sin cambios`,
      actorId: req.authUser?.id,
      actorName: req.authUser?.name,
      ip: getClientIp(req),
    });
    await saveStore();
    res.json({
      success: true,
      data: { created, updated, skipped, total: store.users.length },
    });
  }),
);

router.post(
  '/users/:id/block',
  staffOnly,
  asyncRoute(async (req: AuthedRequest, res) => {
    const store = await getStore();
    const actor = req.authUser;
    const target = findUserById(store, req.params.id);
    if (!actor) return;
    if (!target) {
      safeError(res, 404, 'Usuario no encontrado.', 'NOT_FOUND');
      return;
    }
    if (!canManageTarget(actor, target)) {
      safeError(res, 403, 'No puedes gestionar este usuario.', 'FORBIDDEN');
      return;
    }
    target.blocked = true;
    target.updatedAt = new Date().toISOString();
    detachSessionsForUser(store, target.id);
    addLog(store, {
      level: 'security',
      category: 'admin',
      message: `Usuario bloqueado: ${target.email}`,
      actorId: actor.id,
      actorName: actor.name,
      target: target.email,
      ip: getClientIp(req),
    });
    addAudit(store, {
      actorId: actor.id,
      actorName: actor.name,
      action: 'user.block',
      targetType: 'user',
      targetId: target.id,
      targetName: target.name,
      result: 'success',
    });
    await saveStore();
    res.json({ success: true, data: publicUser(target) });
  }),
);

router.post(
  '/users/:id/unblock',
  staffOnly,
  asyncRoute(async (req: AuthedRequest, res) => {
    const store = await getStore();
    const actor = req.authUser;
    const target = findUserById(store, req.params.id);
    if (!actor) return;
    if (!target) {
      safeError(res, 404, 'Usuario no encontrado.', 'NOT_FOUND');
      return;
    }
    if (!canManageTarget(actor, target)) {
      safeError(res, 403, 'No puedes gestionar este usuario.', 'FORBIDDEN');
      return;
    }
    target.blocked = false;
    target.failedLoginCount = 0;
    target.lockedUntil = null;
    target.updatedAt = new Date().toISOString();
    addLog(store, {
      level: 'info',
      category: 'admin',
      message: `Usuario desbloqueado: ${target.email}`,
      actorId: actor.id,
      actorName: actor.name,
      target: target.email,
      ip: getClientIp(req),
    });
    addAudit(store, {
      actorId: actor.id,
      actorName: actor.name,
      action: 'user.unblock',
      targetType: 'user',
      targetId: target.id,
      targetName: target.name,
      result: 'success',
    });
    await saveStore();
    res.json({ success: true, data: publicUser(target) });
  }),
);

router.post(
  '/users/:id/reset-password',
  staffOnly,
  asyncRoute(async (req: AuthedRequest, res) => {
    const store = await getStore();
    const actor = req.authUser;
    const target = findUserById(store, req.params.id);
    if (!actor) return;
    if (!target) {
      safeError(res, 404, 'Usuario no encontrado.', 'NOT_FOUND');
      return;
    }
    if (!canManageTarget(actor, target)) {
      safeError(res, 403, 'No puedes gestionar este usuario.', 'FORBIDDEN');
      return;
    }
    const temporaryPassword = generateTemporaryPassword();
    const { salt, hash } = hashPassword(temporaryPassword);
    target.salt = salt;
    target.passwordHash = hash;
    target.mustChangePassword = true;
    target.failedLoginCount = 0;
    target.lockedUntil = null;
    target.updatedAt = new Date().toISOString();
    detachSessionsForUser(store, target.id);
    addLog(store, {
      level: 'security',
      category: 'admin',
      message: `Contraseña restablecida para ${target.email}. Sesiones invalidadas.`,
      actorId: actor.id,
      actorName: actor.name,
      target: target.email,
      ip: getClientIp(req),
    });
    addAudit(store, {
      actorId: actor.id,
      actorName: actor.name,
      action: 'user.reset_password',
      targetType: 'user',
      targetId: target.id,
      targetName: target.name,
      result: 'success',
      details: 'Se generó una contraseña temporal y se invalidaron las sesiones.',
    });
    await saveStore();
    res.json({
      success: true,
      data: { user: publicUser(target), temporaryPassword },
      message: 'Contraseña temporal generada. Muéstrala al usuario por un canal seguro.',
    });
  }),
);

router.post(
  '/users/:id/force-logout',
  staffOnly,
  asyncRoute(async (req: AuthedRequest, res) => {
    const store = await getStore();
    const actor = req.authUser;
    const target = findUserById(store, req.params.id);
    if (!actor) return;
    if (!target) {
      safeError(res, 404, 'Usuario no encontrado.', 'NOT_FOUND');
      return;
    }
    if (!canManageTarget(actor, target)) {
      safeError(res, 403, 'No puedes gestionar este usuario.', 'FORBIDDEN');
      return;
    }
    detachSessionsForUser(store, target.id);
    addLog(store, {
      level: 'security',
      category: 'admin',
      message: `Sesiones cerradas por un administrador: ${target.email}`,
      actorId: actor.id,
      actorName: actor.name,
      target: target.email,
      ip: getClientIp(req),
    });
    addAudit(store, {
      actorId: actor.id,
      actorName: actor.name,
      action: 'user.force_logout',
      targetType: 'user',
      targetId: target.id,
      targetName: target.name,
      result: 'success',
    });
    await saveStore();
    res.json({ success: true });
  }),
);

router.get(
  '/moderation',
  staffOnly,
  asyncRoute(async (_req, res) => {
    const store = await getStore();
    const comments = store.reviews
      .slice()
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((r) => ({
        id: r.id,
        type: 'comment',
        mediaId: r.mediaId,
        userId: r.userId,
        author: r.author,
        avatar: r.avatar,
        rating: r.rating,
        comment: r.comment,
        createdAt: r.createdAt,
        hidden: r.hidden,
        deleted: r.deleted,
        moderatedBy: r.moderatedBy || null,
        moderationReason: r.moderationReason || null,
      }));
    const reviews = store.library
      .filter((e) => e.review.critique || e.hidden)
      .slice()
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map((e) => {
        const user = findUserById(store, e.userId);
        return {
          id: e.id,
          type: 'review',
          mediaId: e.mediaId,
          userId: e.userId,
          author: user?.name || 'Usuario eliminado',
          avatar: user?.avatar || '',
          rating: e.review.stars,
          comment: e.review.critique,
          createdAt: e.updatedAt,
          hidden: e.hidden,
          deleted: false,
          moderatedBy: null,
          moderationReason: null,
        };
      });
    res.json({ success: true, data: [...comments, ...reviews] });
  }),
);

router.post(
  '/moderation/:id/hide',
  staffOnly,
  asyncRoute(async (req: AuthedRequest, res) => {
    const store = await getStore();
    const actor = req.authUser;
    if (!actor) return;
    const type = sanitizeText(req.body?.type, 20) || 'comment';
    const reason = sanitizeText(req.body?.reason, 300);
    if (type === 'review') {
      const entry = store.library.find((e) => e.id === req.params.id);
      if (!entry) {
        safeError(res, 404, 'Reseña no encontrada.', 'NOT_FOUND');
        return;
      }
      entry.hidden = true;
      entry.updatedAt = new Date().toISOString();
      addAudit(store, {
        actorId: actor.id,
        actorName: actor.name,
        action: 'moderation.hide',
        targetType: 'review',
        targetId: entry.id,
        targetName: entry.mediaId,
        result: 'success',
        details: reason || undefined,
      });
      addLog(store, {
        level: 'info',
        category: 'moderation',
        message: `Reseña ocultada (${entry.mediaId})`,
        actorId: actor.id,
        actorName: actor.name,
        ip: getClientIp(req),
      });
      await saveStore();
      res.json({ success: true });
      return;
    }
    const review = store.reviews.find((r) => r.id === req.params.id);
    if (!review) {
      safeError(res, 404, 'Comentario no encontrado.', 'NOT_FOUND');
      return;
    }
    review.hidden = true;
    review.moderatedBy = actor.id;
    review.moderationReason = reason;
    addAudit(store, {
      actorId: actor.id,
      actorName: actor.name,
      action: 'moderation.hide',
      targetType: 'comment',
      targetId: review.id,
      targetName: review.mediaId,
      result: 'success',
      details: reason || undefined,
    });
    addLog(store, {
      level: 'info',
      category: 'moderation',
      message: `Comentario ocultado (${review.mediaId})`,
      actorId: actor.id,
      actorName: actor.name,
      ip: getClientIp(req),
    });
    await saveStore();
    res.json({ success: true });
  }),
);

router.post(
  '/moderation/:id/unhide',
  staffOnly,
  asyncRoute(async (req: AuthedRequest, res) => {
    const store = await getStore();
    const actor = req.authUser;
    if (!actor) return;
    const type = sanitizeText(req.body?.type, 20) || 'comment';
    if (type === 'review') {
      const entry = store.library.find((e) => e.id === req.params.id);
      if (!entry) {
        safeError(res, 404, 'Reseña no encontrada.', 'NOT_FOUND');
        return;
      }
      entry.hidden = false;
      entry.updatedAt = new Date().toISOString();
      addAudit(store, {
        actorId: actor.id,
        actorName: actor.name,
        action: 'moderation.unhide',
        targetType: 'review',
        targetId: entry.id,
        targetName: entry.mediaId,
        result: 'success',
      });
      await saveStore();
      res.json({ success: true });
      return;
    }
    const review = store.reviews.find((r) => r.id === req.params.id);
    if (!review) {
      safeError(res, 404, 'Comentario no encontrado.', 'NOT_FOUND');
      return;
    }
    review.hidden = false;
    review.moderatedBy = undefined;
    review.moderationReason = undefined;
    addAudit(store, {
      actorId: actor.id,
      actorName: actor.name,
      action: 'moderation.unhide',
      targetType: 'comment',
      targetId: review.id,
      targetName: review.mediaId,
      result: 'success',
    });
    await saveStore();
    res.json({ success: true });
  }),
);

router.delete(
  '/moderation/:id',
  staffOnly,
  asyncRoute(async (req: AuthedRequest, res) => {
    const store = await getStore();
    const actor = req.authUser;
    if (!actor) return;
    const type = sanitizeText(req.query.type, 20) || 'comment';
    const reason = sanitizeText(req.body?.reason, 300);
    if (type === 'review') {
      const entry = store.library.find((e) => e.id === req.params.id);
      if (!entry) {
        safeError(res, 404, 'Reseña no encontrada.', 'NOT_FOUND');
        return;
      }
      entry.review = { ...entry.review, critique: '' };
      entry.hidden = true;
      entry.updatedAt = new Date().toISOString();
      addAudit(store, {
        actorId: actor.id,
        actorName: actor.name,
        action: 'moderation.delete',
        targetType: 'review',
        targetId: entry.id,
        targetName: entry.mediaId,
        result: 'success',
        details: reason || undefined,
      });
      await saveStore();
      res.json({ success: true });
      return;
    }
    const review = store.reviews.find((r) => r.id === req.params.id);
    if (!review) {
      safeError(res, 404, 'Comentario no encontrado.', 'NOT_FOUND');
      return;
    }
    review.deleted = true;
    review.hidden = true;
    review.moderatedBy = actor.id;
    review.moderationReason = reason;
    addAudit(store, {
      actorId: actor.id,
      actorName: actor.name,
      action: 'moderation.delete',
      targetType: 'comment',
      targetId: review.id,
      targetName: review.mediaId,
      result: 'success',
      details: reason || undefined,
    });
    addLog(store, {
      level: 'info',
      category: 'moderation',
      message: `Comentario eliminado (${review.mediaId})`,
      actorId: actor.id,
      actorName: actor.name,
      ip: getClientIp(req),
    });
    await saveStore();
    res.json({ success: true });
  }),
);

router.get(
  '/settings',
  staffOnly,
  asyncRoute(async (_req, res) => {
    const store = await getStore();
    res.json({ success: true, data: store.settings });
  }),
);

router.put(
  '/settings',
  staffOnly,
  asyncRoute(async (req: AuthedRequest, res) => {
    const store = await getStore();
    const actor = req.authUser;
    if (!actor) return;
    const body = req.body || {};
    const settings = store.settings;
    if (typeof body.portalName === 'string') {
      settings.portalName = sanitizeText(body.portalName, 80) || settings.portalName;
    }
    if (typeof body.tagline === 'string') settings.tagline = sanitizeText(body.tagline, 160);
    if (typeof body.logoUrl === 'string') settings.logoUrl = sanitizeText(body.logoUrl, 300);
    if (typeof body.communityCommentsEnabled === 'boolean') {
      settings.communityCommentsEnabled = body.communityCommentsEnabled;
    }
    if (typeof body.allowPublicRegistration === 'boolean') {
      settings.allowPublicRegistration = body.allowPublicRegistration;
    }
    if (typeof body.monitorModeEnforced === 'boolean') {
      settings.monitorModeEnforced = body.monitorModeEnforced;
    }
    if (body.modules && typeof body.modules === 'object') {
      settings.modules = mergePortalModules({ ...settings.modules, ...body.modules });
    }
    if (body.ratingBoxes && typeof body.ratingBoxes === 'object') {
      settings.ratingBoxes = mergeRatingBoxes({ ...settings.ratingBoxes, ...body.ratingBoxes });
    }
    if (body.catalogPerPage !== undefined) {
      settings.catalogPerPage = Math.max(8, Math.min(100, Number(body.catalogPerPage) || 24));
    }
    settings.updatedAt = new Date().toISOString();
    settings.updatedBy = actor.id;
    addLog(store, {
      level: 'info',
      category: 'admin',
      message: `Configuración general y casillas actualizadas por ${actor.email}`,
      actorId: actor.id,
      actorName: actor.name,
      ip: getClientIp(req),
    });
    addAudit(store, {
      actorId: actor.id,
      actorName: actor.name,
      action: 'settings.update',
      targetType: 'settings',
      targetName: 'Configuración general',
      result: 'success',
    });
    await saveStore();
    res.json({ success: true, data: settings });
  }),
);

router.get(
  '/tickets',
  staffOnly,
  asyncRoute(async (_req, res) => {
    const store = await getStore();
    const tickets = store.tickets.map((t) => ({
      id: t.id,
      ticketCode: t.ticketCode,
      userId: t.userId || '',
      name: t.name,
      email: t.email,
      category: t.category || 'Soporte Técnico',
      subject: t.subject,
      message: t.message,
      status: t.status === 'open' ? 'abierto' : t.status === 'closed' ? 'cerrado' : t.status,
      priority: t.priority || (t.urgency === 'alta' ? 'alta' : 'media'),
      adminNote: t.adminNote,
      resolvedBy: t.resolvedBy,
      createdAt: t.createdAt,
      updatedAt: t.updatedAt || t.createdAt,
      source: 'server',
    }));
    res.json({ success: true, data: tickets });
  }),
);

router.patch(
  '/tickets/:id',
  staffOnly,
  asyncRoute(async (req: AuthedRequest, res) => {
    const store = await getStore();
    const actor = req.authUser;
    if (!actor) return;
    const ticket = store.tickets.find((t) => t.id === req.params.id);
    if (!ticket) {
      safeError(res, 404, 'Ticket no encontrado.', 'NOT_FOUND');
      return;
    }
    const validStatuses = ['abierto', 'en_revision', 'resuelto', 'cerrado'];
    const validPriorities = ['baja', 'media', 'alta'];
    if (validStatuses.includes(req.body?.status)) {
      ticket.status = req.body.status;
    }
    if (validPriorities.includes(req.body?.priority)) {
      ticket.priority = req.body.priority;
      ticket.urgency = req.body.priority === 'alta' ? 'alta' : 'normal';
    }
    if (typeof req.body?.adminNote === 'string') {
      ticket.adminNote = sanitizeMultiline(req.body.adminNote, 2000);
    }
    ticket.resolvedBy = actor.name;
    ticket.updatedAt = new Date().toISOString();
    addAudit(store, {
      actorId: actor.id,
      actorName: actor.name,
      action: 'support.ticket_update',
      targetType: 'ticket',
      targetId: ticket.id,
      targetName: ticket.subject,
      details: `Estado: ${ticket.status}`,
      result: 'success',
    });
    await saveStore();
    res.json({ success: true, data: ticket });
  }),
);

router.delete(
  '/tickets/:id',
  staffOnly,
  asyncRoute(async (req, res) => {
    const store = await getStore();
    const before = store.tickets.length;
    store.tickets = store.tickets.filter((t) => t.id !== req.params.id);
    if (store.tickets.length === before) {
      safeError(res, 404, 'Ticket no encontrado.', 'NOT_FOUND');
      return;
    }
    await saveStore();
    res.json({ success: true });
  }),
);

router.post(
  '/cleanup-monitor-library',
  ownerOnly,
  asyncRoute(async (req: AuthedRequest, res) => {
    const store = await getStore();
    const actor = req.authUser;
    if (!actor) return;
    const monitorIds = new Set(store.users.filter((u) => isMonitorStoredUser(u)).map((u) => u.id));
    const before = store.library.length;
    store.library = store.library.filter((entry) => !monitorIds.has(entry.userId));
    const removedCount = before - store.library.length;
    addLog(store, {
      level: 'info',
      category: 'admin',
      message: `Limpieza de lista del superusuario monitor: ${removedCount} entrada(s) removida(s).`,
      actorId: actor.id,
      actorName: actor.name,
      ip: getClientIp(req),
    });
    await saveStore();
    res.json({ success: true, data: { removedCount } });
  }),
);

router.get(
  '/history',
  staffOnly,
  asyncRoute(async (_req, res) => {
    const store = await getStore();
    const items = store.audit.filter(
      (a) => a.action.startsWith('moderation.') || a.action.startsWith('user.'),
    );
    res.json({ success: true, data: items.slice(0, 500) });
  }),
);

export { router as adminRoutes };