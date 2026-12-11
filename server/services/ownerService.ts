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

export interface OwnerService {
  getBilling(): Promise<any>;
  updateBilling(data: { plan?: string; paymentMethod?: string; autoRenew?: boolean }): Promise<any>;
  getCredentials(): Promise<any>;
  updateCredentials(data: any): Promise<any>;
  testCredentials(type: string): Promise<any>;
}

export class OwnerServiceImpl implements OwnerService {
  async getBilling(): Promise<any> {
    const store = await getStore();
    return store.settings.billing || {};
  }

  async updateBilling(data: { plan?: string; paymentMethod?: string; autoRenew?: boolean }): Promise<any> {
    const store = await getStore();
    store.settings.billing = { ...store.settings.billing, ...data };
    store.settings.updatedAt = new Date().toISOString();
    store.settings.updatedBy = 'owner';
    await saveStore();
    return { success: true, data: store.settings.billing };
  }

  async getCredentials(): Promise<any> {
    const store = await getStore();
    const creds = store.settings.credentials || {};
    return {
      firebase: creds.firebase ? { projectId: creds.firebase.projectId } : null,
      tmdb: creds.tmdb ? { apiKey: creds.tmdb.apiKey ? '****' : null } : null,
      gemini: creds.gemini ? { apiKey: creds.gemini.apiKey ? '****' : null } : null,
      resend: creds.resend ? { apiKey: creds.resend.apiKey ? '****' : null } : null,
      smtp: creds.smtp ? { host: creds.smtp.host, port: creds.smtp.port, user: creds.smtp.user } : null,
    };
  }

  async updateCredentials(data: any): Promise<any> {
    const store = await getStore();
    store.settings.credentials = { ...store.settings.credentials, ...data };
    store.settings.updatedAt = new Date().toISOString();
    store.settings.updatedBy = 'owner';
    await saveStore();
    return { success: true, message: 'Credenciales actualizadas.' };
  }

  async testCredentials(type: string): Promise<any> {
    // TODO: Implement credential testing for each service
    return { success: true, message: `Test de ${type} no implementado.` };
  }
}

export const ownerService = new OwnerServiceImpl();
export { ownerService as ownerServiceInstance };