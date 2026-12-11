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

export interface CommunityService {
  getReviews(mediaId?: string): Promise<any[]>;
  createReview(userId: string, mediaId: string, comment: string, rating: number): Promise<any>;
  toggleLike(userId: string, reviewId: string): Promise<{ liked: boolean; likes: number }>;
  getStats(): Promise<any>;
}

export class CommunityServiceImpl implements CommunityService {
  async getReviews(mediaId?: string): Promise<any[]> {
    const store = await getStore();
    return store.reviews
      .filter((r) => !r.hidden && !r.deleted && (!mediaId || r.mediaId === mediaId))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 500)
      .map((r) => ({
        id: r.id,
        mediaId: r.mediaId,
        author: r.author,
        avatar: r.avatar,
        rating: r.rating,
        comment: r.comment,
        date: r.createdAt.slice(0, 10),
        createdAt: r.createdAt,
        likes: r.likes,
      }));
  }

  async createReview(userId: string, mediaId: string, comment: string, rating: number): Promise<any> {
    const store = await getStore();
    const user = { id: userId, name: 'User', avatar: '' } as any;
    const record = {
      id: require('node:crypto').randomUUID(),
      mediaId,
      userId,
      author: 'User',
      avatar: '',
      rating,
      comment,
      createdAt: new Date().toISOString(),
      likes: 0,
      likedBy: [] as string[],
      hidden: false,
      deleted: false,
    };
    store.reviews.push(record);
    await saveStore();
    return {
      id: record.id,
      mediaId: record.mediaId,
      author: record.author,
      avatar: record.avatar,
      rating: record.rating,
      comment: record.comment,
      date: record.createdAt.slice(0, 10),
      createdAt: record.createdAt,
      likes: 0,
    };
  }

  async toggleLike(userId: string, reviewId: string): Promise<{ liked: boolean; likes: number }> {
    const store = await getStore();
    const review = store.reviews.find((r) => r.id === reviewId && !r.deleted);
    if (!review) throw new Error('Comentario no encontrado');
    const index = review.likedBy.indexOf(userId);
    let liked: boolean;
    if (index >= 0) {
      review.likedBy.splice(index, 1);
      liked = false;
    } else {
      review.likedBy.push(userId);
      liked = true;
    }
    review.likes = review.likedBy.length;
    await saveStore();
    return { liked, likes: review.likes };
  }

  async getStats(): Promise<any> {
    const store = await getStore();
    return buildStats(store);
  }
}

function buildStats(store: any) {
  const stats: Record<string, { total: number; votes: number; addedToList: number }> = {};
  const ensure = (id: string) => {
    if (!stats[id]) stats[id] = { total: 0, votes: 0, addedToList: 0 };
    return stats[id];
  };
  for (const entry of store.library) {
    const item = ensure(entry.mediaId);
    item.addedToList += 1;
    if (!entry.hidden && entry.review.status === 'terminada' && entry.review.stars > 0) {
      item.total += entry.review.stars;
      item.votes += 1;
    }
  }
  for (const review of store.reviews) {
    if (review.deleted || review.hidden) continue;
    const item = ensure(review.mediaId);
    item.total += review.rating;
    item.votes += 1;
  }
  return Object.fromEntries(
    Object.entries(stats).map(([id, value]) => [
      id,
      {
        average: value.votes > 0 ? Number((value.total / value.votes).toFixed(1)) : 0,
        votes: value.votes,
        addedToList: value.addedToList,
      },
    ]),
  );
}

export const communityService = new CommunityServiceImpl();
export { communityService as communityServiceInstance };