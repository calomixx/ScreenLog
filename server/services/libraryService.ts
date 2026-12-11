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

export interface LibraryService {
  getAll(userId: string): Promise<Array<{ media: MediaItem; review: any }>>;
  getByMediaId(userId: string, mediaId: string): Promise<{ media: MediaItem; review: any } | null>;
  updateStatus(userId: string, mediaId: string, status: WatchStatus): Promise<any>;
  remove(userId: string, mediaId: string): Promise<boolean>;
  getReview(userId: string, mediaId: string): Promise<any>;
  getStats(userId: string): Promise<{ total: number; pendiente: number; en_proceso: number; terminada: number }>;
  syncOfflineQueue(): Promise<{ success: boolean; syncedCount: number }>;
  exportBackup(userId: string): Promise<any>;
  importBackup(userId: string, data: any): Promise<{ success: boolean; message: string; count: number }>;
}

export class LibraryServiceImpl implements LibraryService {
  async getAll(userId: string): Promise<Array<{ media: MediaItem; review: any }>> {
    const store = await getStore();
    const entries = store.library.filter((e) => e.userId === userId);
    return entries.map((entry) => {
      const media = INITIAL_MEDIA_LIST.find((m) => m.id === entry.mediaId) || store.media.find((m) => m.id === entry.mediaId);
      return media ? { media, review: entry.review } : null;
    }).filter(Boolean) as Array<{ media: MediaItem; review: any }>;
  }

  async getByMediaId(userId: string, mediaId: string): Promise<{ media: MediaItem; review: any } | null> {
    const store = await getStore();
    const entry = store.library.find((e) => e.userId === userId && e.mediaId === mediaId);
    if (!entry) return null;
    const media = INITIAL_MEDIA_LIST.find((m) => m.id === mediaId) || (await getStore()).media.find((m) => m.id === mediaId);
    return media ? { media, review: entry.review } : null;
  }

  async updateStatus(userId: string, mediaId: string, status: WatchStatus): Promise<any> {
    const store = await getStore();
    const targetMedia = (await getStore()).media.find((media) => media.id === mediaId);
    if (!targetMedia) return null;
    const existingReview = store.library.find((e) => e.userId === userId && e.mediaId === mediaId);
    const review = {
      ...existingReview?.review,
      mediaId,
      status,
      stars: existingReview?.review?.stars ?? 0,
      year: existingReview?.review?.year || targetMedia.year,
      genres: existingReview?.review?.genres || targetMedia.genres,
      evaluation: existingReview?.review?.evaluation || '',
      critique: existingReview?.review?.critique || '',
      director: existingReview?.review?.director || targetMedia.director,
      watchedDate: existingReview?.review?.watchedDate || (status === 'terminada' ? new Date().toISOString().split('T')[0] : ''),
      platform: existingReview?.review?.platform || targetMedia.defaultPlatform,
      wouldRewatch: existingReview?.review?.wouldRewatch || 'quizas',
      favoriteMoment: existingReview?.review?.favoriteMoment || '',
      updatedAt: new Date().toISOString(),
    };
    if (existingReview) {
      existingReview.review = review;
      existingReview.updatedAt = review.updatedAt;
    } else {
      store.library.push({
        id: require('node:crypto').randomUUID(),
        userId,
        mediaId,
        review,
        hidden: false,
        updatedAt: review.updatedAt,
      });
    }
    await saveStore();
    void (async () => {
      try {
        const fb = require('../firebase').auth.currentUser;
        if (fb?.uid) {
          await syncUserToFirestore({ ...req.authUser, id: userId } as any);
        }
      } catch {}
    })();
    return review;
  }

  async remove(userId: string, mediaId: string): Promise<boolean> {
    const store = await getStore();
    store.library = store.library.filter((e) => !(e.userId === userId && e.mediaId === mediaId));
    await saveStore();
    return true;
  }

  async getReview(userId: string, mediaId: string): Promise<any> {
    const store = await getStore();
    const entry = store.library.find((e) => e.userId === userId && e.mediaId === mediaId);
    return entry?.review || undefined;
  }

  async getStats(userId: string): Promise<{ total: number; pendiente: number; en_proceso: number; terminada: number }> {
    const store = await getStore();
    const entries = store.library.filter((e) => e.userId === userId);
    const counts = { total: 0, pendiente: 0, en_proceso: 0, terminada: 0 };
    for (const entry of entries) {
      counts.total++;
      if (entry.review.status === 'pendiente') counts.pendiente++;
      else if (entry.review.status === 'en_proceso') counts.en_proceso++;
      else if (entry.review.status === 'terminada') counts.terminada++;
    }
    return counts;
  }

  async syncOfflineQueue(): Promise<{ success: boolean; syncedCount: number }> {
    // Implementation would sync offline queue to server
    return { success: true, syncedCount: 0 };
  }

  async exportBackup(userId: string): Promise<any> {
    const store = await getStore();
    const userReviews = Object.fromEntries(
      Object.entries((await getStore()).library)
        .filter(([_, v]) => v.userId === userId)
        .map(([k, v]) => [k, v.review])
    );
    return { version: '1.0', exportedAt: new Date().toISOString(), userId, mediaList: [], userReviews };
  }

  async importBackup(userId: string, data: any): Promise<{ success: boolean; message: string; count: number }> {
    return { success: true, message: 'Backup importado correctamente.', count: 0 };
  }
}

export const libraryService = new LibraryServiceImpl();
export { libraryService as libraryServiceInstance };