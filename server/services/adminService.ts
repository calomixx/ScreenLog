import {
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
} from '../store';
import {
  sanitizeText,
  sanitizeMultiline,
  getClientIp,
} from '../security';
import {
  type Role,
  type SessionRecord,
  type StoreData,
  type StoredUser,
  type SystemLogRecord,
  type AuditRecord,
  type MediaItem,
  type RewatchChoice,
  type SupportTicketPriority,
  type SupportTicketStatus,
  type WatchStatus,
  canEditCatalog,
  isSystemMonitorUser,
} from '../src/types';
import { INITIAL_MEDIA_LIST } from '../src/data/initialMedia';
import { isRealEmail, getEmailValidationError, mediaFormSchema, userReviewSchema, extractYouTubeId } from '../src/lib/validation';
import { FIREBASE_PROJECT_ID, verifyGoogleIdToken } from '../firebase-auth';
import { verifyFirebasePassword } from '../firebase-rest-auth';
import {
  createFirebaseCustomToken,
  getFirebaseAdminStatus,
  getFirebaseFirestore,
  isFirebaseIamError,
  markFirebaseAdminUnavailable,
} from '../firebase-admin';
import { listFirestoreUsers, syncUserToFirestore } from '../firestore-users';
import { deriveFirebasePassword } from '../firebase-auth';
import { hashPassword } from '../security';
import { randomUUID } from 'node:crypto';

interface AuthedRequest extends Request {
  authUser?: StoredUser;
  authSession?: SessionRecord;
}

export interface AdminService {
  getUsers(search?: string, roleFilter?: string, statusFilter?: string): Promise<any[]>;
  createUser(data: { name: string; email: string; password: string; username?: string; role?: Role; firebaseUid?: string }): Promise<any>;
  syncUsers(users: any[]): Promise<{ imported: number; skipped: number }>;
  getSettings(): Promise<any>;
  updateSettings(data: any): Promise<any>;
  getTickets(search?: string, statusFilter?: string): Promise<any[]>;
  updateTicket(id: string, data: any): Promise<any>;
  deleteTicket(id: string): Promise<boolean>;
  getLogs(search?: string, level?: string, category?: string): Promise<any[]>;
  getAudit(search?: string, action?: string): Promise<any[]>;
}

export class AdminServiceImpl implements AdminService {
  async getUsers(search?: string, roleFilter?: string, statusFilter?: string): Promise<any[]> {
    const store = await getStore();
    const searchTerm = search?.toLowerCase() || '';
    const roleFilterTerm = roleFilter || '';
    const statusFilterTerm = statusFilter || '';

    const rows = await Promise.all(store.users.map(async (u) => {
      const sessionsCount = store.sessions.filter((s: any) => s.userId === u.id).length;
      return {
        ...u,
        sessionsCount,
        firebaseUid: u.firebaseUid || null,
      };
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
        const usernameBase = name.toLowerCase().replace(/[^a-z0-9._-]/g, '') || 'usuario';
        const username = usernameBase.slice(0, 30);
        const defaultAvatar = 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80';
        const newRow = {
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
    return items;
  }

  async createUser(data: { name: string; email: string; password: string; username?: string; role?: string; firebaseUid?: string }): Promise<any> {
    const store = await getStore();
    const actor = { id: 'admin', name: 'Admin', email: 'admin@takevault.app', role: 'owner' } as any;
    const { name, email, password, username, role = 'user', firebaseUid } = data;

    if (!name) throw new Error('Indica el nombre del usuario.');
    const emailErr = getEmailValidationError(email);
    if (emailErr) throw new Error(emailErr);
    const passwordError = validatePassword(password);
    if (passwordError) throw new Error(passwordError);

    if (findUserByEmail(store, email)) throw new Error('Ya existe un usuario con este correo.');
    if (rawUsername && findUserByIdentifier(store, rawUsername)) throw new Error('Este nombre de usuario ya está en uso.');

    const user = createUserRecord({ name, username: rawUsername || undefined, email, password, role, avatar: data.avatar });
    if (data.firebaseUid) user.firebaseUid = data.firebaseUid;
    store.users.push(user);

    addLog(store, { level: 'info', category: 'admin', message: `Usuario creado desde consola admin: ${email} (rol: ${role})`, actorId: actor.id, actorName: actor.name, target: email, ip: 'admin' });
    addAudit(store, { actorId: actor.id, actorName: actor.name, action: 'user.create', targetType: 'user', targetId: user.id, targetName: user.name, result: 'success' });
    await saveStore();
    void syncUserToFirestore(user).catch(() => undefined);
    return { success: true, data: user };
  }

  async syncUsers(users: any[]): Promise<{ imported: number; skipped: number }> {
    const store = await getStore();
    let imported = 0, skipped = 0;
    for (const inc of users) {
      if (!inc || !inc.email) { continue; }
      const email = String(inc.email).trim().toLowerCase();
      if (findUserByEmail(store, email)) { continue; }
      const name = sanitizeText(inc.name, 80) || inc.email.split('@')[0] || 'Cinéfilo';
      const username = cleanUsername(inc.username || inc.name || inc.email.split('@')[0] || 'usuario');
      const password = inc.password || require('node:crypto').randomUUID();
      const user = createUserRecord({ name, username, email, password, role: 'user', avatar: inc.avatar });
      if (inc.firebaseUid) user.firebaseUid = inc.firebaseUid;
      store.users.push(user);
      imported++;
    }
    await saveStore();
    return { imported, skipped: users.length - imported };
  }

  async getSettings(): Promise<any> {
    const store = await getStore();
    return store.settings;
  }

  async updateSettings(data: any): Promise<any> {
    const store = await getStore();
    store.settings = { ...store.settings, ...data };
    store.settings.updatedAt = new Date().toISOString();
    store.settings.updatedBy = 'admin';
    await saveStore();
    return { success: true, data: store.settings };
  }

  async getTickets(search?: string, statusFilter?: string): Promise<any[]> {
    const store = await getStore();
    let tickets = store.tickets;
    if (search) {
      const searchTerm = search.toLowerCase();
      tickets = tickets.filter(t => t.subject.toLowerCase().includes(searchTerm) || t.senderEmail.toLowerCase().includes(searchTerm));
    }
    if (statusFilter) tickets = tickets.filter(t => t.status === statusFilter);
    return tickets.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async updateTicket(id: string, data: any): Promise<any> {
    const store = await getStore();
    const ticket = store.tickets.find((t) => t.id === id);
    if (!ticket) throw new Error('Ticket no encontrado');
    if (data.status) ticket.status = data.status;
    if (data.priority) ticket.priority = data.priority;
    if (data.adminNote) ticket.adminNote = data.adminNote;
    if (data.resolvedBy) ticket.resolvedBy = data.resolvedBy;
    ticket.updatedAt = new Date().toISOString();
    await saveStore();
    return ticket;
  }

  async deleteTicket(id: string): Promise<boolean> {
    const store = await getStore();
    const index = store.tickets.findIndex((t) => t.id === id);
    if (index === -1) return false;
    store.tickets.splice(index, 1);
    await saveStore();
    return true;
  }

  async getLogs(search?: string, level?: string, category?: string): Promise<any[]> {
    const store = await getStore();
    let logs = store.logs;
    if (search) logs = logs.filter(l => l.message.toLowerCase().includes(search.toLowerCase()));
    if (level) logs = logs.filter(l => l.level === level);
    if (category) logs = logs.filter(l => l.category === category);
    return logs.slice(0, 500);
  }

  async getAudit(search?: string, action?: string): Promise<any[]> {
    const store = await getStore();
    let audit = store.audit;
    if (search) audit = audit.filter(a => a.message?.toLowerCase().includes(search.toLowerCase()));
    if (action) audit = audit.filter(a => a.action === action);
    return audit.slice(0, 500);
  }
}

export const adminService = new AdminServiceImpl();
export { adminService as adminServiceInstance };