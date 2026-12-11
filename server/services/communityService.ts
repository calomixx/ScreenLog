import {
  buildStats,
  findUserById,
  getStore,
  randomUUID,
  saveStore,
} from '../routes/shared';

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
    const user = findUserById(store, userId);
    const record = {
      id: randomUUID(),
      mediaId,
      userId,
      author: user?.name || 'Usuario',
      avatar: user?.avatar || '',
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

export const communityService = new CommunityServiceImpl();
export { communityService as communityServiceInstance };