import dns from 'node:dns/promises';
import { Router } from 'express';
import {
  addAudit,
  addLog,
  asyncRoute,
  createUserRecord,
  decryptSecret,
  encryptSecret,
  findUserByEmail,
  findUserById,
  getClientIp,
  getEmailValidationError,
  getStore,
  maskSecret,
  ownerOnly,
  publicUser,
  safeError,
  sanitizeText,
  saveStore,
  validatePassword,
  verifyPassword,
  type AuthedRequest,
} from './shared';

const router = Router();
router.use(ownerOnly);

const credentialFields = [
  'stripeSecretKey',
  'stripeWebhookSecret',
  'smtpHost',
  'smtpPort',
  'smtpUser',
  'smtpPassword',
  'emailFrom',
] as const;

router.get(
  '/billing',
  asyncRoute(async (_req, res) => {
    const store = await getStore();
    const stripeSecret = await decryptSecret(store.secrets.stripeSecretKey || '');
    res.json({
      success: true,
      data: {
        ...store.billing,
        stripePublishableKey: maskSecret(store.billing.stripePublishableKey),
        stripeConfigured: Boolean(stripeSecret),
        webhookConfigured: Boolean(await decryptSecret(store.secrets.stripeWebhookSecret || '')),
      },
    });
  }),
);

router.put(
  '/billing',
  asyncRoute(async (req: AuthedRequest, res) => {
    const store = await getStore();
    const actor = req.authUser;
    if (!actor) return;
    const body = req.body || {};
    if (typeof body.planName === 'string') store.billing.planName = sanitizeText(body.planName, 80);
    if (typeof body.planStatus === 'string') store.billing.planStatus = sanitizeText(body.planStatus, 80);
    if (typeof body.stripePublishableKey === 'string') {
      store.billing.stripePublishableKey = sanitizeText(body.stripePublishableKey, 200);
    }
    store.billing.updatedAt = new Date().toISOString();
    addLog(store, {
      level: 'info',
      category: 'billing',
      message: `Configuración de facturación actualizada por ${actor.email}`,
      actorId: actor.id,
      actorName: actor.name,
      ip: getClientIp(req),
    });
    addAudit(store, {
      actorId: actor.id,
      actorName: actor.name,
      action: 'billing.update',
      targetType: 'billing',
      targetName: 'Facturación',
      result: 'success',
    });
    await saveStore();
    res.json({ success: true, data: store.billing });
  }),
);

router.get(
  '/credentials',
  asyncRoute(async (_req, res) => {
    const store = await getStore();
    const result: Record<string, { configured: boolean; masked: string }> = {};
    for (const field of credentialFields) {
      const value = await decryptSecret(store.secrets[field] || '');
      result[field] = { configured: Boolean(value), masked: value ? maskSecret(value) : '' };
    }
    res.json({ success: true, data: result });
  }),
);

router.put(
  '/credentials',
  asyncRoute(async (req: AuthedRequest, res) => {
    const store = await getStore();
    const actor = req.authUser;
    if (!actor) return;
    const body = req.body || {};
    for (const field of credentialFields) {
      if (!(field in body)) continue;
      const raw = typeof body[field] === 'string' ? body[field].trim() : '';
      if (raw === '') {
        delete store.secrets[field];
      } else {
        store.secrets[field] = await encryptSecret(raw);
      }
    }
    addLog(store, {
      level: 'security',
      category: 'security',
      message: `Credenciales de API actualizadas por ${actor.email}`,
      actorId: actor.id,
      actorName: actor.name,
      ip: getClientIp(req),
    });
    addAudit(store, {
      actorId: actor.id,
      actorName: actor.name,
      action: 'credentials.update',
      targetType: 'credentials',
      targetName: 'Credenciales de API',
      result: 'success',
    });
    await saveStore();
    res.json({ success: true, message: 'Credenciales guardadas de forma cifrada.' });
  }),
);

router.post(
  '/credentials/test',
  asyncRoute(async (req: AuthedRequest, res) => {
    const store = await getStore();
    const provider = sanitizeText(req.body?.provider, 20);
    if (provider === 'stripe') {
      const secret = await decryptSecret(store.secrets.stripeSecretKey || '');
      if (!secret) {
        safeError(res, 400, 'Stripe no está configurado.', 'NOT_CONFIGURED');
        return;
      }
      const valid = /^sk_(live|test)_[A-Za-z0-9]{10,}$/.test(secret);
      res.json({
        success: true,
        data: {
          ok: valid,
          message: valid
            ? 'Clave de Stripe con formato válido.'
            : 'La clave de Stripe no tiene un formato válido.',
        },
      });
      return;
    }
    if (provider === 'smtp') {
      const host = await decryptSecret(store.secrets.smtpHost || '');
      const user = await decryptSecret(store.secrets.smtpUser || '');
      const password = await decryptSecret(store.secrets.smtpPassword || '');
      if (!host || !user || !password) {
        safeError(res, 400, 'La configuración SMTP está incompleta.', 'NOT_CONFIGURED');
        return;
      }
      try {
        await dns.lookup(host);
        res.json({
          success: true,
          data: { ok: true, message: `Host SMTP resuelto correctamente (${host}).` },
        });
      } catch {
        res.json({ success: true, data: { ok: false, message: 'No se pudo resolver el host SMTP.' } });
      }
      return;
    }
    safeError(res, 400, 'Proveedor no soportado.', 'INVALID_PROVIDER');
  }),
);

router.get(
  '/logs',
  asyncRoute(async (req: AuthedRequest, res) => {
    const store = await getStore();
    const category = sanitizeText(req.query.category, 30);
    const level = sanitizeText(req.query.level, 20);
    const items = store.logs
      .filter((l) => (!category || l.category === category) && (!level || l.level === level))
      .slice(0, 500);
    res.json({ success: true, data: items });
  }),
);

router.get(
  '/admins',
  asyncRoute(async (_req, res) => {
    const store = await getStore();
    const admins = store.users
      .filter((u) => u.role === 'admin')
      .map((u) => ({
        ...publicUser(u),
        sessionsCount: store.sessions.filter((s) => s.userId === u.id).length,
      }));
    res.json({ success: true, data: admins });
  }),
);

router.post(
  '/admins',
  asyncRoute(async (req: AuthedRequest, res) => {
    const store = await getStore();
    const actor = req.authUser;
    if (!actor) return;
    const mode = sanitizeText(req.body?.mode, 20) || 'promote';
    if (mode === 'create') {
      const name = sanitizeText(req.body?.name, 80);
      const email = sanitizeText(req.body?.email, 160).toLowerCase();
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      if (!name) {
        safeError(res, 400, 'Indica el nombre del administrador.', 'INVALID_NAME');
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
        safeError(res, 409, 'Ya existe una cuenta con este correo.', 'EMAIL_IN_USE');
        return;
      }
      const user = createUserRecord({ name, email, password, role: 'admin' });
      store.users.push(user);
      addLog(store, {
        level: 'security',
        category: 'admin',
        message: `Cuenta de administrador creada: ${email}`,
        actorId: actor.id,
        actorName: actor.name,
        target: email,
        ip: getClientIp(req),
      });
      addAudit(store, {
        actorId: actor.id,
        actorName: actor.name,
        action: 'admin.create',
        targetType: 'user',
        targetId: user.id,
        targetName: user.name,
        result: 'success',
      });
      await saveStore();
      res.json({ success: true, data: publicUser(user) });
      return;
    }

    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    const user = findUserByEmail(store, email);
    if (!user) {
      safeError(res, 404, 'Usuario no encontrado.', 'NOT_FOUND');
      return;
    }
    if (user.role === 'owner') {
      safeError(res, 400, 'El propietario no puede ser promovido.', 'INVALID_TARGET');
      return;
    }
    user.role = 'admin';
    user.updatedAt = new Date().toISOString();
    addLog(store, {
      level: 'security',
      category: 'admin',
      message: `Usuario promovido a administrador: ${user.email}`,
      actorId: actor.id,
      actorName: actor.name,
      target: user.email,
      ip: getClientIp(req),
    });
    addAudit(store, {
      actorId: actor.id,
      actorName: actor.name,
      action: 'admin.promote',
      targetType: 'user',
      targetId: user.id,
      targetName: user.name,
      result: 'success',
    });
    await saveStore();
    res.json({ success: true, data: publicUser(user) });
  }),
);

router.delete(
  '/admins/:id',
  asyncRoute(async (req: AuthedRequest, res) => {
    const store = await getStore();
    const actor = req.authUser;
    if (!actor) return;
    const target = findUserById(store, req.params.id);
    if (!target) {
      safeError(res, 404, 'Usuario no encontrado.', 'NOT_FOUND');
      return;
    }
    if (target.role !== 'admin') {
      safeError(res, 400, 'El usuario no es administrador.', 'INVALID_TARGET');
      return;
    }
    target.role = 'user';
    target.updatedAt = new Date().toISOString();
    addLog(store, {
      level: 'security',
      category: 'admin',
      message: `Rol de administrador revocado: ${target.email}`,
      actorId: actor.id,
      actorName: actor.name,
      target: target.email,
      ip: getClientIp(req),
    });
    addAudit(store, {
      actorId: actor.id,
      actorName: actor.name,
      action: 'admin.revoke',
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
  '/transfer-ownership',
  asyncRoute(async (req: AuthedRequest, res) => {
    const store = await getStore();
    const actor = req.authUser;
    if (!actor) return;
    const targetId = sanitizeText(req.body?.targetUserId, 80);
    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const confirmation = sanitizeText(req.body?.confirmation, 60);
    const doubleConfirm = Boolean(req.body?.doubleConfirm);
    const target = targetId ? findUserById(store, targetId) : findUserByEmail(store, email);
    if (!target) {
      safeError(res, 404, 'Usuario destino no encontrado.', 'NOT_FOUND');
      return;
    }
    if (target.id === actor.id) {
      safeError(res, 400, 'No puedes transferir la propiedad a ti mismo.', 'INVALID_TARGET');
      return;
    }
    if (target.blocked) {
      safeError(res, 400, 'El usuario destino está bloqueado.', 'INVALID_TARGET');
      return;
    }
    if (!verifyPassword(password, actor.salt, actor.passwordHash)) {
      addLog(store, {
        level: 'security',
        category: 'security',
        message: `Intento fallido de transferencia de propiedad por ${actor.email}`,
        actorId: actor.id,
        actorName: actor.name,
        ip: getClientIp(req),
      });
      await saveStore();
      safeError(res, 401, 'La contraseña actual no es correcta.', 'INVALID_PASSWORD');
      return;
    }
    if (confirmation !== 'TRANSFERIR PROPIEDAD' || !doubleConfirm) {
      safeError(res, 400, 'Debes confirmar la transferencia por doble vía.', 'CONFIRMATION_REQUIRED');
      return;
    }
    target.role = 'owner';
    target.updatedAt = new Date().toISOString();
    actor.role = 'admin';
    actor.updatedAt = new Date().toISOString();
    addLog(store, {
      level: 'security',
      category: 'admin',
      message: `Propiedad transferida de ${actor.email} a ${target.email}`,
      actorId: actor.id,
      actorName: actor.name,
      target: target.email,
      ip: getClientIp(req),
    });
    addAudit(store, {
      actorId: actor.id,
      actorName: actor.name,
      action: 'ownership.transfer',
      targetType: 'user',
      targetId: target.id,
      targetName: target.name,
      result: 'success',
    });
    await saveStore();
    res.json({ success: true, data: { user: publicUser(actor), newOwner: publicUser(target) } });
  }),
);

export { router as ownerRoutes };