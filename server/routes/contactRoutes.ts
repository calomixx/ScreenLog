import { Router } from 'express';
import {
  asyncRoute,
  getEmailValidationError,
  getStore,
  isMonitorStoredUser,
  randomUUID,
  requireAuth,
  safeError,
  sanitizeMultiline,
  sanitizeText,
  saveStore,
  staffOnly,
  type AuthedRequest,
} from './shared';
import type { StoredTicket } from '../store';

const router = Router();

router.post(
  '/',
  asyncRoute(async (req: AuthedRequest, res) => {
    const store = await getStore();
    const name = sanitizeText(req.body?.name, 100);
    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    const category = sanitizeText(req.body?.category, 60) || 'Soporte Técnico';
    const subject = sanitizeText(req.body?.subject, 160);
    const message = sanitizeMultiline(req.body?.message, 4000);

    if (!name || !message) {
      safeError(res, 400, 'Nombre y mensaje son obligatorios.', 'INVALID_TICKET');
      return;
    }
    const emailValidationError = getEmailValidationError(email);
    if (emailValidationError) {
      safeError(res, 400, emailValidationError, 'INVALID_EMAIL');
      return;
    }

    const rawPriority = sanitizeText(req.body?.priority, 20);
    const priority: 'baja' | 'media' | 'alta' =
      rawPriority === 'baja' || rawPriority === 'alta'
        ? rawPriority
        : req.body?.urgency === 'alta'
          ? 'alta'
          : 'media';

    const now = new Date().toISOString();
    const ticket: StoredTicket = {
      id: sanitizeText(req.body?.id, 100) || `tkt_${randomUUID().slice(0, 12)}`,
      ticketCode: `TV-${Math.floor(10000 + Math.random() * 90000)}`,
      userId: req.authUser?.id || null,
      name,
      email,
      category,
      subject: subject || 'Consulta general',
      message,
      urgency: priority === 'alta' ? 'alta' : 'normal',
      priority,
      status: 'abierto',
      createdAt: now,
      updatedAt: now,
    };
    store.tickets.unshift(ticket);
    if (store.tickets.length > 1000) store.tickets.length = 1000;
    await saveStore();
    res.json({ success: true, data: ticket });
  }),
);

router.get(
  '/',
  requireAuth,
  asyncRoute(async (req: AuthedRequest, res) => {
    const store = await getStore();
    const user = req.authUser;
    if (!user) return;
    const isStaff = user.role === 'owner' || user.role === 'admin' || isMonitorStoredUser(user);
    const items = store.tickets
      .filter((t) => isStaff || t.userId === user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    res.json({ success: true, data: items });
  }),
);

router.get(
  '/:id',
  requireAuth,
  asyncRoute(async (req: AuthedRequest, res) => {
    const store = await getStore();
    const user = req.authUser;
    if (!user) return;
    const ticket = store.tickets.find((t) => t.id === req.params.id);
    if (!ticket) {
      safeError(res, 404, 'Ticket no encontrado.', 'NOT_FOUND');
      return;
    }
    const isStaff = user.role === 'owner' || user.role === 'admin' || isMonitorStoredUser(user);
    if (!isStaff && ticket.userId !== user.id) {
      safeError(res, 403, 'No tienes permiso para ver este ticket.', 'FORBIDDEN');
      return;
    }
    res.json({ success: true, data: ticket });
  }),
);

router.patch(
  '/:id',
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
    const validStatuses: StoredTicket['status'][] = ['abierto', 'en_revision', 'resuelto', 'cerrado'];
    const validPriorities: Array<'baja' | 'media' | 'alta'> = ['baja', 'media', 'alta'];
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
    ticket.resolvedBy = sanitizeText(req.body?.resolvedBy, 128) || actor.name;
    ticket.updatedAt = new Date().toISOString();
    await saveStore();
    res.json({ success: true, data: ticket });
  }),
);

export { router as contactRoutes };