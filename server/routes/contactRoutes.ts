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

router.post('/', async (req, res) => {
  const store = await getStore();
  const { name, email, category, subject, message } = req.body || {};
  if (!name || !email || !category || !subject || !message) {
    return res.status(400).json({ success: false, error: 'Todos los campos son obligatorios.', code: 'INVALID_DATA' });
  }
  const ticket = {
    id: randomUUID(),
    userId: req.authUser?.id || null,
    senderName: sanitizeText(name, 80),
    senderEmail: sanitizeText(email, 160).toLowerCase(),
    category: sanitizeText(category, 60),
    subject: sanitizeText(subject, 160),
    message: sanitizeMultiline(message, 4000),
    status: 'abierto' as const,
    priority: 'media' as const,
    adminNote: '',
    resolvedBy: '',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  store.tickets.unshift(ticket);
  if (store.tickets.length > 1000) store.tickets.length = 1000;
  await saveStore();
  res.json({ success: true, data: ticket });
});

router.get('/', async (req, res) => {
  const store = await getStore();
  const items = store.tickets
    .filter((t) => req.authUser ? (t.userId === req.authUser.id || isMonitorStoredUser(req.authUser)) : false)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json({ success: true, data: items });
});

router.get('/:id', async (req, res) => {
  const store = await getStore();
  const ticket = store.tickets.find((t) => t.id === req.params.id);
  if (!ticket) return res.status(404).json({ success: false, error: 'Ticket no encontrado.', code: 'NOT_FOUND' });
  if (!req.authUser || (ticket.userId !== req.authUser.id && !isMonitorStoredUser(req.authUser))) {
    return res.status(403).json({ success: false, error: 'No tienes permiso para ver este ticket.', code: 'FORBIDDEN' });
  }
  res.json({ success: true, data: ticket });
});

router.patch('/:id', async (req, res) => {
  const store = await getStore();
  const ticket = store.tickets.find((t) => t.id === req.params.id);
  if (!ticket) return res.status(404).json({ success: false, error: 'Ticket no encontrado.', code: 'NOT_FOUND' });
  if (!req.authUser || !isMonitorStoredUser(req.authUser)) {
    return res.status(403).json({ success: false, error: 'Solo administradores pueden actualizar tickets.', code: 'FORBIDDEN' });
  }
  const { status, priority, adminNote, resolvedBy } = req.body || {};
  if (status) ticket.status = status;
  if (priority) ticket.priority = priority;
  if (adminNote) ticket.adminNote = sanitizeMultiline(adminNote, 2000);
  if (resolvedBy) ticket.resolvedBy = sanitizeText(resolvedBy, 128);
  ticket.updatedAt = new Date().toISOString();
  await saveStore();
  res.json({ success: true, data: ticket });
});

export { router as contactRoutes };