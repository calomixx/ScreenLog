import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  isSystemMonitorUser,
  type CommunityComment,
  type MediaItem,
  type MediaType,
} from '../types';
import { INITIAL_MEDIA_LIST } from '../data/initialMedia';
import { apiRequest, ApiError } from '../lib/api';
import {
  auth,
  deleteCatalogMediaFromFirestore,
  doesFirebaseUserMatchAccount,
  loadCommunityReviewsFromFirestore,
  publishCommunityReviewToFirestore,
  saveCatalogMediaToFirestore,
  subscribeToCatalogMedia,
} from '../lib/firebase';
import { canEditCatalog, useAuth } from './AuthContext';
import { useToast } from './ToastContext';

export interface MediaFilters {
  genre: string;
  year: string;
  minRating: string;
  platform: string;
  sortBy: 'rating' | 'popularity' | 'year' | 'title';
  sortOrder: 'asc' | 'desc';
  type: MediaType | 'all';
}

export type NewCustomMediaInput = Omit<
  MediaItem,
  | 'id'
  | 'communityRating'
  | 'communityVotesCount'
  | 'addedToListCount'
  | 'detailedVotes'
  | 'comments'
  | 'createdAt'
> & {
  animeFormat?: string;
};

export interface DetailedVoteInput {
  script: number;
  acting: number;
  soundtrack: number;
  visuals: number;
  direction: number;
  pacing?: number;
  emotionalImpact?: number;
}

interface ServerReview {
  id: string;
  mediaId: string;
  author: string;
  avatar: string;
  rating: number;
  comment: string;
  date: string;
  likes: number;
}

const DEFAULT_FILTERS: MediaFilters = {
  genre: 'all',
  year: 'all',
  minRating: 'all',
  platform: 'all',
  sortBy: 'rating',
  sortOrder: 'desc',
  type: 'all',
};

const STORAGE_CUSTOM_MEDIA_KEY = 'cinetrack_custom_media_v1';
const STORAGE_OVERRIDES_KEY = 'cinetrack_media_overrides_v1';

const DEFAULT_DETAILED_VOTES = {
  script: 0,
  acting: 0,
  soundtrack: 0,
  visuals: 0,
  direction: 0,
  pacing: 0,
  emotionalImpact: 0,
  totalVotes: 0,
  ratingDistribution: {},
};

function mapServerMedia(raw: any): MediaItem {
  const defaultPlatform = String(raw?.defaultPlatform || raw?.platform || 'Cine / Sala');
  return {
    ...raw,
    id: String(raw?.id || ''),
    title: String(raw?.title || 'Sin título'),
    originalTitle: raw?.originalTitle ? String(raw.originalTitle) : String(raw?.title || ''),
    type: raw?.type || 'pelicula',
    year: Number(raw?.year) || new Date().getFullYear(),
    genres: Array.isArray(raw?.genres) && raw.genres.length > 0 ? raw.genres : ['Drama'],
    director: String(raw?.director || 'Director Desconocido'),
    cast: Array.isArray(raw?.cast) ? raw.cast : [],
    synopsis: String(raw?.synopsis || ''),
    duration: raw?.duration ? String(raw.duration) : '2h 00m',
    posterUrl: String(raw?.posterUrl || ''),
    backdropUrl: String(raw?.backdropUrl || raw?.posterUrl || ''),
    trailerYoutubeId: raw?.trailerYoutubeId ? String(raw.trailerYoutubeId) : undefined,
    defaultPlatform,
    streamingPlatforms:
      Array.isArray(raw?.streamingPlatforms) && raw.streamingPlatforms.length > 0
        ? raw.streamingPlatforms
        : [defaultPlatform],
    communityRating: Number(raw?.communityRating) || 0,
    communityVotesCount: Number(raw?.communityVotesCount) || 0,
    addedToListCount: Number(raw?.addedToListCount) || 0,
    detailedVotes: raw?.detailedVotes
      ? {
          ...DEFAULT_DETAILED_VOTES,
          ...raw.detailedVotes,
          ratingDistribution: raw.detailedVotes.ratingDistribution || {},
        }
      : { ...DEFAULT_DETAILED_VOTES, ratingDistribution: {} },
    comments: Array.isArray(raw?.comments) ? raw.comments : [],
    createdAt: raw?.createdAt ? String(raw.createdAt) : new Date().toISOString().slice(0, 10),
  };
}

function attachCommunityReviews(items: MediaItem[], reviews: ServerReview[]): MediaItem[] {
  if (!reviews.length) return items;
  const byMedia = new Map<string, CommunityComment[]>();
  for (const r of reviews) {
    if (!r?.mediaId) continue;
    const list = byMedia.get(r.mediaId) || [];
    list.push({
      id: r.id,
      author: r.author || 'Cinéfilo',
      avatar: r.avatar || '',
      rating: Number(r.rating) || 5,
      comment: r.comment || '',
      date: r.date || new Date().toISOString().slice(0, 10),
      likes: Number(r.likes) || 0,
    });
    byMedia.set(r.mediaId, list);
  }
  return items.map((item) => {
    const remote = byMedia.get(item.id);
    if (!remote || remote.length === 0) return item;
    const existingIds = new Set((item.comments || []).map((c) => c.id));
    const mergedComments = [
      ...remote.filter((c) => !existingIds.has(c.id)),
      ...(item.comments || []),
    ];
    return { ...item, comments: mergedComments };
  });
}

function normalizeCatalogTitle(title: string): string {
  return String(title || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function mergeCatalogSources(
  serverItems: MediaItem[],
  firestoreItems: MediaItem[],
  previousItems: MediaItem[] = [],
): MediaItem[] {
  const prevById = new Map(previousItems.map((m) => [m.id, m]));
  const mergedMap = new Map<string, MediaItem>();
  const titleIndex = new Map<string, { title: string; year: number }>();

  const isDuplicateTitle = (item: MediaItem): boolean => {
    const normalized = normalizeCatalogTitle(item.title);
    if (!normalized) return false;
    for (const entry of titleIndex.values()) {
      if (entry.title === normalized && Math.abs((entry.year || 0) - (item.year || 0)) < 2) {
        return true;
      }
    }
    return false;
  };

  const upsertCatalogItem = (item: MediaItem, skipDuplicateTitle = false): void => {
    if (!item?.id) return;
    const existing = mergedMap.get(item.id);
    if (!existing && skipDuplicateTitle && isDuplicateTitle(item)) return;
    mergedMap.set(item.id, item);
    titleIndex.set(item.id, {
      title: normalizeCatalogTitle(item.title),
      year: item.year || 0,
    });
  };

  // Solo usar el catálogo incrustado como respaldo sin conexión. Si ya hay
  // datos del servidor o Firestore, un título eliminado no debe reaparecer.
  if (serverItems.length === 0 && firestoreItems.length === 0) {
    for (const item of INITIAL_MEDIA_LIST) {
      upsertCatalogItem(mapServerMedia(item));
    }
  }
  for (const item of serverItems) {
    upsertCatalogItem(mapServerMedia(item), true);
  }
  for (const item of firestoreItems) {
    if (!item?.id) continue;
    const existing = mergedMap.get(item.id) || prevById.get(item.id);
    upsertCatalogItem(
      {
        ...mapServerMedia(item),
        comments: existing?.comments?.length ? existing.comments : item.comments || [],
        detailedVotes:
          existing?.detailedVotes && existing.detailedVotes.totalVotes > (item.detailedVotes?.totalVotes || 0)
            ? existing.detailedVotes
            : item.detailedVotes || { ...DEFAULT_DETAILED_VOTES, ratingDistribution: {} },
      },
      true,
    );
  }

  // Merge local custom media & overrides so local edits persist seamlessly
  try {
    const savedCustom = localStorage.getItem(STORAGE_CUSTOM_MEDIA_KEY);
    if (savedCustom) {
      const parsed = JSON.parse(savedCustom) as MediaItem[];
      if (Array.isArray(parsed)) {
        for (const c of parsed) {
          if (c?.id && !mergedMap.has(c.id) && !isDuplicateTitle(mapServerMedia(c))) {
            upsertCatalogItem(mapServerMedia(c));
          }
        }
      }
    }
    const savedOverrides = localStorage.getItem(STORAGE_OVERRIDES_KEY);
    if (savedOverrides) {
      const overrides = JSON.parse(savedOverrides) as Record<string, Partial<MediaItem>>;
      for (const [id, patch] of Object.entries(overrides || {})) {
        const base = mergedMap.get(id);
        if (base) mergedMap.set(id, { ...base, ...patch });
      }
    }
  } catch {
    // ignore malformed localStorage
  }

  // Preserve attached comments from previous state when re-merging
  const result: MediaItem[] = [];
  for (const item of mergedMap.values()) {
    const prev = prevById.get(item.id);
    if (prev?.comments?.length && item.comments.length === 0) {
      result.push({ ...item, comments: prev.comments });
    } else {
      result.push(item);
    }
  }
  return result;
}

function saveLocalCustomMedia(item: MediaItem) {
  try {
    const raw = localStorage.getItem(STORAGE_CUSTOM_MEDIA_KEY);
    const list = raw ? (JSON.parse(raw) as MediaItem[]) : [];
    const filtered = Array.isArray(list) ? list.filter((m) => m.id !== item.id) : [];
    localStorage.setItem(STORAGE_CUSTOM_MEDIA_KEY, JSON.stringify([item, ...filtered]));
  } catch {
    // ignore storage errors
  }
}

function saveLocalOverride(mediaId: string, patch: Partial<MediaItem>) {
  try {
    const raw = localStorage.getItem(STORAGE_OVERRIDES_KEY);
    const overrides = raw ? (JSON.parse(raw) as Record<string, Partial<MediaItem>>) : {};
    overrides[mediaId] = { ...(overrides[mediaId] || {}), ...patch };
    localStorage.setItem(STORAGE_OVERRIDES_KEY, JSON.stringify(overrides));
  } catch {
    // ignore storage errors
  }
}

function removeLocalOverride(mediaId: string) {
  try {
    const raw = localStorage.getItem(STORAGE_OVERRIDES_KEY);
    if (!raw) return;
    const overrides = JSON.parse(raw) as Record<string, Partial<MediaItem>>;
    delete overrides[mediaId];
    localStorage.setItem(STORAGE_OVERRIDES_KEY, JSON.stringify(overrides));
  } catch {
    // ignore
  }
}

function removeLocalCustomMedia(mediaId: string) {
  try {
    const raw = localStorage.getItem(STORAGE_CUSTOM_MEDIA_KEY);
    if (!raw) return;
    const list = JSON.parse(raw) as MediaItem[];
    if (Array.isArray(list)) {
      localStorage.setItem(
        STORAGE_CUSTOM_MEDIA_KEY,
        JSON.stringify(list.filter((m) => m.id !== mediaId)),
      );
    }
  } catch {
    // ignore
  }
}

interface MediaCatalogContextType {
  mediaList: MediaItem[];
  featuredMedia: MediaItem[];
  topClassifiedMedia: MediaItem[];
  mostAddedMedia: MediaItem[];
  isLoading: boolean;
  error: string | null;
  filters: MediaFilters;
  setFilters: (filters: Partial<MediaFilters>) => void;
  resetFilters: () => void;
  filteredMedia: MediaItem[];
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  refreshCatalog: () => Promise<void>;
  addCustomMedia: (data: NewCustomMediaInput) => string | null;
  updateMediaItem: (updatedItem: MediaItem, reason?: string) => { success: boolean; message?: string };
  restoreMediaItem: (mediaId: string) => void;
  undoLastMediaChange: (mediaId: string) => void;
  deleteMediaItem: (mediaId: string) => Promise<{ success: boolean; message?: string }>;
  addCommunityComment: (mediaId: string, comment: string, rating: number) => void;
  toggleCommentLike: (mediaId: string, commentId: string) => void;
  submitDetailedVote: (mediaId: string, vote: DetailedVoteInput) => void;
}

const MediaCatalogContext = createContext<MediaCatalogContextType | undefined>(undefined);

export function MediaCatalogProvider({ children }: { children: React.ReactNode }) {
  const { currentUser, requestLogin } = useAuth();
  const { showToast } = useToast();

  const [mediaList, setMediaList] = useState<MediaItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFiltersState] = useState<MediaFilters>(DEFAULT_FILTERS);
  const [searchQuery, setSearchQuery] = useState('');

  const unsubRef = useRef<(() => void) | null>(null);
  const serverMediaRef = useRef<MediaItem[]>([]);
  const firestoreMediaRef = useRef<MediaItem[]>([]);
  const mediaListRef = useRef<MediaItem[]>([]);

  useEffect(() => {
    mediaListRef.current = mediaList;
  }, [mediaList]);

  const setFilters = useCallback((newFilters: Partial<MediaFilters>) => {
    setFiltersState((prev) => ({ ...prev, ...newFilters }));
  }, []);

  const resetFilters = useCallback(() => {
    setFiltersState(DEFAULT_FILTERS);
  }, []);

  const refreshCatalog = useCallback(async () => {
    try {
      const [mediaResponse, serverReviews, cloudReviews] = await Promise.all([
        apiRequest<{ success: boolean; data: any[] }>('/api/media'),
        apiRequest<{ success: boolean; data: ServerReview[] }>('/api/community/reviews')
          .then((res) => (Array.isArray(res.data) ? res.data : []))
          .catch(() => [] as ServerReview[]),
        loadCommunityReviewsFromFirestore(),
      ]);

      const serverItems = Array.isArray(mediaResponse.data)
        ? mediaResponse.data.map(mapServerMedia)
        : [];
      serverMediaRef.current = serverItems;

      const reviewMap = new Map<string, ServerReview>();
      for (const r of [...cloudReviews, ...serverReviews]) {
        if (r?.id && r.mediaId) reviewMap.set(r.id, r);
      }

      const merged = mergeCatalogSources(
        serverItems,
        firestoreMediaRef.current,
        mediaListRef.current,
      );
      setMediaList(attachCommunityReviews(merged, [...reviewMap.values()]));
      setError(null);
    } catch (err) {
      console.warn('Failed to refresh catalog:', err);
      const fallback = mergeCatalogSources(
        serverMediaRef.current,
        firestoreMediaRef.current,
        mediaListRef.current,
      );
      if (fallback.length > 0) setMediaList(fallback);
    }
  }, []);

  // Initial load + real-time subscription
  useEffect(() => {
    let cancelled = false;

    const loadInitial = async () => {
      try {
        setIsLoading(true);
        const [mediaResponse, serverReviews, cloudReviews] = await Promise.all([
          apiRequest<{ success: boolean; data: any[] }>('/api/media'),
          apiRequest<{ success: boolean; data: ServerReview[] }>('/api/community/reviews')
            .then((res) => (Array.isArray(res.data) ? res.data : []))
            .catch(() => [] as ServerReview[]),
          loadCommunityReviewsFromFirestore(),
        ]);

        if (!cancelled) {
          const serverItems = Array.isArray(mediaResponse.data)
            ? mediaResponse.data.map(mapServerMedia)
            : [];
          serverMediaRef.current = serverItems;

          const reviewMap = new Map<string, ServerReview>();
          for (const r of [...cloudReviews, ...serverReviews]) {
            if (r?.id && r.mediaId) reviewMap.set(r.id, r);
          }

          const merged = mergeCatalogSources(
            serverItems,
            firestoreMediaRef.current,
            mediaListRef.current,
          );
          setMediaList(attachCommunityReviews(merged, [...reviewMap.values()]));
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          console.warn('Failed to load catalog from server, using initial:', err);
          setMediaList(mergeCatalogSources([], firestoreMediaRef.current, mediaListRef.current));
          setError('Usando catálogo local (sin conexión al servidor)');
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    void loadInitial();

    try {
      unsubRef.current = subscribeToCatalogMedia((firestoreMedia) => {
        if (cancelled) return;
        firestoreMediaRef.current = firestoreMedia;
        setMediaList((prev) =>
          mergeCatalogSources(serverMediaRef.current, firestoreMedia, prev),
        );
      });
    } catch (err) {
      console.warn('Firestore subscription unavailable:', err);
    }

    return () => {
      cancelled = true;
      unsubRef.current?.();
    };
  }, []);

  const addCustomMedia = useCallback(
    (data: NewCustomMediaInput): string | null => {
      if (!currentUser) {
        requestLogin();
        return null;
      }
      if (isSystemMonitorUser(currentUser)) {
        showToast('La cuenta monitor no puede publicar en el catálogo.', 'warning');
        return null;
      }

      const normalizedTitle = normalizeCatalogTitle(data.title);
      const existing = mediaListRef.current.find(
        (m) =>
          normalizeCatalogTitle(m.title) === normalizedTitle &&
          Math.abs((m.year || 0) - (data.year || 0)) < 2,
      );
      if (existing) {
        showToast(`"${existing.title}" ya está en el catálogo.`, 'info');
        return existing.id;
      }

      const slug = data.title
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 40);
      const tempId = `custom-${Date.now()}-${slug || 'titulo'}`;

      const newItem: MediaItem = mapServerMedia({
        ...data,
        id: tempId,
        communityRating: 0,
        communityVotesCount: 0,
        addedToListCount: 1,
        detailedVotes: { ...DEFAULT_DETAILED_VOTES, ratingDistribution: {} },
        comments: [],
        createdAt: new Date().toISOString().slice(0, 10),
        isCustomUserCreated: true,
        createdByUserId: currentUser.id,
      });

      setMediaList((prev) => [newItem, ...prev]);
      saveLocalCustomMedia(newItem);
      showToast(`"${newItem.title}" añadido al catálogo.`, 'success');

      void apiRequest<{ success: boolean; data?: any; alreadyExisted?: boolean }>('/api/media', {
        method: 'POST',
        body: JSON.stringify(newItem),
      })
        .then((res) => {
          const saved = res?.data ? mapServerMedia(res.data) : null;
          if (saved && saved.id && saved.id !== tempId) {
            setMediaList((prev) => {
              const withoutTemp = prev.filter((m) => m.id !== tempId && m.id !== saved.id);
              return [saved, ...withoutTemp];
            });
            removeLocalCustomMedia(tempId);
            saveLocalCustomMedia(saved);
          }
          if (auth.currentUser && doesFirebaseUserMatchAccount(auth.currentUser, currentUser)) {
            void saveCatalogMediaToFirestore(saved || newItem).catch(() => undefined);
          }
        })
        .catch((err) => {
          console.warn('Error persisting custom media to server:', err);
          if (auth.currentUser && doesFirebaseUserMatchAccount(auth.currentUser, currentUser)) {
            void saveCatalogMediaToFirestore(newItem).catch(() => undefined);
          }
        });

      return tempId;
    },
    [currentUser, requestLogin, showToast],
  );

  const updateMediaItem = useCallback(
    (updatedItem: MediaItem, reason = 'Edición de ficha'): { success: boolean; message?: string } => {
      if (!currentUser) {
        requestLogin();
        return { success: false, message: 'Debes iniciar sesión.' };
      }

      const existing = mediaListRef.current.find((m) => m.id === updatedItem.id);
      const isCreator = Boolean(existing?.createdByUserId && existing.createdByUserId === currentUser.id);
      if (!canEditCatalog(currentUser.role) && !isCreator) {
        const msg = 'No tienes permisos para editar este título del catálogo.';
        showToast(msg, 'warning');
        return { success: false, message: msg };
      }

      const trackedFields: (keyof MediaItem)[] = [
        'title',
        'originalTitle',
        'type',
        'year',
        'director',
        'synopsis',
        'duration',
        'defaultPlatform',
        'trailerYoutubeId',
        'posterUrl',
        'backdropUrl',
        'genres',
        'cast',
      ];
      const previousValues: Record<string, any> = {};
      if (existing) {
        for (const key of trackedFields) {
          if (JSON.stringify(existing[key]) !== JSON.stringify(updatedItem[key])) {
            previousValues[key] = existing[key];
          }
        }
      }

      const nowIso = new Date().toISOString();
      const historyEntry = {
        id: `edit-${Date.now()}`,
        timestamp: nowIso,
        user: currentUser.name,
        field: reason,
        oldValue: previousValues,
        newValue: updatedItem.title,
      };

      const nextItem: MediaItem = {
        ...existing,
        ...updatedItem,
        lastEditedBy: currentUser.name,
        lastEditedAt: nowIso.slice(0, 10),
        editHistory: [historyEntry, ...(existing?.editHistory || [])].slice(0, 20),
      };

      setMediaList((prev) => prev.map((m) => (m.id === nextItem.id ? nextItem : m)));
      if (nextItem.isCustomUserCreated) {
        saveLocalCustomMedia(nextItem);
      } else {
        saveLocalOverride(nextItem.id, nextItem);
      }
      showToast(`"${nextItem.title}" actualizado correctamente.`, 'success');

      void apiRequest(`/api/media/${encodeURIComponent(nextItem.id)}`, {
        method: 'PATCH',
        body: JSON.stringify(nextItem),
      }).catch(() => undefined);

      if (auth.currentUser && doesFirebaseUserMatchAccount(auth.currentUser, currentUser)) {
        void saveCatalogMediaToFirestore(nextItem).catch(() => undefined);
      }

      return { success: true };
    },
    [currentUser, requestLogin, showToast],
  );

  const undoLastMediaChange = useCallback(
    (mediaId: string) => {
      const target = mediaListRef.current.find((m) => m.id === mediaId);
      if (!target || !target.editHistory || target.editHistory.length === 0) {
        showToast('No hay cambios recientes para deshacer.', 'info');
        return;
      }

      const [latest, ...restHistory] = target.editHistory;
      const revertedPatch =
        latest?.oldValue && typeof latest.oldValue === 'object' ? latest.oldValue : {};
      const reverted: MediaItem = {
        ...target,
        ...revertedPatch,
        editHistory: restHistory,
        lastEditedAt: new Date().toISOString().slice(0, 10),
      };

      setMediaList((prev) => prev.map((m) => (m.id === mediaId ? reverted : m)));
      if (reverted.isCustomUserCreated) saveLocalCustomMedia(reverted);
      else saveLocalOverride(mediaId, reverted);

      void apiRequest(`/api/media/${encodeURIComponent(mediaId)}`, {
        method: 'PATCH',
        body: JSON.stringify(reverted),
      }).catch(() => undefined);

      if (auth.currentUser && doesFirebaseUserMatchAccount(auth.currentUser, currentUser)) {
        void saveCatalogMediaToFirestore(reverted).catch(() => undefined);
      }

      showToast('Último cambio deshecho.', 'success');
    },
    [currentUser, showToast],
  );

  const restoreMediaItem = useCallback(
    (mediaId: string) => {
      const factoryItem = INITIAL_MEDIA_LIST.find((m) => m.id === mediaId);
      if (!factoryItem) {
        showToast('Este título fue creado por la comunidad y no tiene datos de fábrica.', 'info');
        return;
      }
      const current = mediaListRef.current.find((m) => m.id === mediaId);
      const restored: MediaItem = {
        ...mapServerMedia(factoryItem),
        comments: current?.comments || factoryItem.comments || [],
        detailedVotes: current?.detailedVotes || factoryItem.detailedVotes,
      };
      removeLocalOverride(mediaId);
      setMediaList((prev) => prev.map((m) => (m.id === mediaId ? restored : m)));

      void apiRequest(`/api/media/${encodeURIComponent(mediaId)}`, {
        method: 'PATCH',
        body: JSON.stringify(restored),
      }).catch(() => undefined);

      if (auth.currentUser && doesFirebaseUserMatchAccount(auth.currentUser, currentUser)) {
        void saveCatalogMediaToFirestore(restored).catch(() => undefined);
      }

      showToast(`"${restored.title}" restaurado a valores originales.`, 'success');
    },
    [currentUser, showToast],
  );

  const deleteMediaItem = useCallback(
    async (mediaId: string): Promise<{ success: boolean; message?: string }> => {
      if (!currentUser) {
        requestLogin();
        return { success: false, message: 'Debes iniciar sesión.' };
      }

      const target = mediaListRef.current.find((m) => m.id === mediaId);
      const isCreator = Boolean(target?.createdByUserId && target.createdByUserId === currentUser.id);
      if (!canEditCatalog(currentUser.role) && !isCreator) {
        const msg = 'No tienes permisos para eliminar este título del catálogo.';
        showToast(msg, 'warning');
        return { success: false, message: msg };
      }

      try {
        await apiRequest(`/api/media/${encodeURIComponent(mediaId)}`, { method: 'DELETE' });
      } catch (err) {
        // Si es un elemento local/inicial no guardado en store.json, permitimos quitarlo localmente si es admin
        if (err instanceof ApiError && err.status !== 404) {
          showToast(err.message, 'warning');
          return { success: false, message: err.message };
        }
      }

      if (auth.currentUser && doesFirebaseUserMatchAccount(auth.currentUser, currentUser)) {
        await deleteCatalogMediaFromFirestore(mediaId).catch(() => undefined);
      }

      removeLocalCustomMedia(mediaId);
      removeLocalOverride(mediaId);
      serverMediaRef.current = serverMediaRef.current.filter((m) => m.id !== mediaId);
      firestoreMediaRef.current = firestoreMediaRef.current.filter((m) => m.id !== mediaId);
      setMediaList((prev) => prev.filter((m) => m.id !== mediaId));
      showToast(
        target ? `"${target.title}" eliminado del catálogo.` : 'Título eliminado del catálogo.',
        'success',
      );
      return { success: true };
    },
    [currentUser, requestLogin, showToast],
  );

  const addCommunityComment = useCallback(
    (mediaId: string, comment: string, rating: number) => {
      if (!currentUser) {
        requestLogin();
        return;
      }
      const cleanComment = comment.trim();
      if (!cleanComment) return;

      const safeRating = Math.max(1, Math.min(5, Math.round(Number(rating) || 5)));
      const tempId = `comment-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const optimistic: CommunityComment = {
        id: tempId,
        author: currentUser.name,
        avatar: currentUser.avatar,
        rating: safeRating,
        comment: cleanComment,
        date: new Date().toISOString().slice(0, 10),
        likes: 0,
        isUserLiked: false,
      };

      setMediaList((prev) =>
        prev.map((m) =>
          m.id === mediaId ? { ...m, comments: [optimistic, ...(m.comments || [])] } : m,
        ),
      );
      showToast('Comentario publicado.', 'success');

      void apiRequest<{ success: boolean; data?: ServerReview }>('/api/community/reviews', {
        method: 'POST',
        body: JSON.stringify({ mediaId, comment: cleanComment, rating: safeRating }),
      })
        .then((res) => {
          const saved = res?.data;
          const finalId = saved?.id || tempId;
          if (saved && saved.id !== tempId) {
            setMediaList((prev) =>
              prev.map((m) =>
                m.id === mediaId
                  ? {
                      ...m,
                      comments: m.comments.map((c) =>
                        c.id === tempId ? { ...c, id: saved.id, date: saved.date || c.date } : c,
                      ),
                    }
                  : m,
              ),
            );
          }
          if (auth.currentUser && doesFirebaseUserMatchAccount(auth.currentUser, currentUser)) {
            void publishCommunityReviewToFirestore({
              id: finalId,
              mediaId,
              author: currentUser.name,
              avatar: currentUser.avatar,
              rating: safeRating,
              comment: cleanComment,
            }).catch(() => undefined);
          }
        })
        .catch((err) => {
          showToast(
            err instanceof ApiError ? err.message : 'No se pudo guardar el comentario en el servidor.',
            'warning',
          );
        });
    },
    [currentUser, requestLogin, showToast],
  );

  const toggleCommentLike = useCallback(
    (mediaId: string, commentId: string) => {
      if (!currentUser) {
        requestLogin();
        return;
      }

      setMediaList((prev) =>
        prev.map((m) => {
          if (m.id !== mediaId) return m;
          return {
            ...m,
            comments: (m.comments || []).map((c) => {
              if (c.id !== commentId) return c;
              const liked = !c.isUserLiked;
              return {
                ...c,
                isUserLiked: liked,
                likes: Math.max(0, (c.likes || 0) + (liked ? 1 : -1)),
              };
            }),
          };
        }),
      );

      void apiRequest<{ success: boolean; data?: { liked: boolean; likes: number } }>(
        `/api/community/reviews/${encodeURIComponent(commentId)}/like`,
        { method: 'POST' },
      )
        .then((res) => {
          if (!res?.data) return;
          setMediaList((prev) =>
            prev.map((m) =>
              m.id === mediaId
                ? {
                    ...m,
                    comments: m.comments.map((c) =>
                      c.id === commentId
                        ? { ...c, isUserLiked: res.data!.liked, likes: res.data!.likes }
                        : c,
                    ),
                  }
                : m,
            ),
          );
        })
        .catch(() => undefined);
    },
    [currentUser, requestLogin],
  );

  const submitDetailedVote = useCallback(
    (mediaId: string, vote: DetailedVoteInput) => {
      if (!currentUser) {
        requestLogin();
        return;
      }

      let updatedItem: MediaItem | null = null;
      setMediaList((prev) =>
        prev.map((m) => {
          if (m.id !== mediaId) return m;
          const prevVotes = m.detailedVotes || { ...DEFAULT_DETAILED_VOTES, ratingDistribution: {} };
          const n = Math.max(0, prevVotes.totalVotes || 0);
          const nextTotal = n + 1;
          const avg = (oldVal: number | undefined, newVal: number) =>
            Number((((oldVal || newVal) * n + newVal) / nextTotal).toFixed(1));

          const nextDetailed = {
            script: avg(prevVotes.script, vote.script),
            acting: avg(prevVotes.acting, vote.acting),
            soundtrack: avg(prevVotes.soundtrack, vote.soundtrack),
            visuals: avg(prevVotes.visuals, vote.visuals),
            direction: avg(prevVotes.direction, vote.direction),
            pacing: avg(prevVotes.pacing, vote.pacing ?? 8),
            emotionalImpact: avg(prevVotes.emotionalImpact, vote.emotionalImpact ?? 8),
            totalVotes: nextTotal,
            ratingDistribution: { ...(prevVotes.ratingDistribution || {}) },
          };

          const meanScore =
            (nextDetailed.script +
              nextDetailed.acting +
              nextDetailed.soundtrack +
              nextDetailed.visuals +
              nextDetailed.direction) /
            5;
          const nextRating = Number(meanScore.toFixed(1));

          updatedItem = {
            ...m,
            detailedVotes: nextDetailed,
            communityRating: m.communityRating > 0 ? Number(((m.communityRating * n + meanScore) / nextTotal).toFixed(1)) : nextRating,
            communityVotesCount: (m.communityVotesCount || 0) + 1,
          };
          return updatedItem;
        }),
      );

      if (updatedItem) {
        saveLocalOverride(mediaId, {
          detailedVotes: (updatedItem as MediaItem).detailedVotes,
          communityRating: (updatedItem as MediaItem).communityRating,
          communityVotesCount: (updatedItem as MediaItem).communityVotesCount,
        });
      }
      showToast('Votación técnica registrada.', 'success');
    },
    [currentUser, requestLogin, showToast],
  );

  // Derived: featured, top classified, most added
  const featuredMedia = useMemo(
    () => mediaList.filter((m) => m.isFeatured).slice(0, 10),
    [mediaList],
  );

  const topClassifiedMedia = useMemo(
    () => [...mediaList].sort((a, b) => (b.communityRating || 0) - (a.communityRating || 0)).slice(0, 10),
    [mediaList],
  );

  const mostAddedMedia = useMemo(
    () => [...mediaList].sort((a, b) => (b.addedToListCount || 0) - (a.addedToListCount || 0)).slice(0, 10),
    [mediaList],
  );

  // Filtered media
  const filteredMedia = useMemo(() => {
    let result = [...mediaList];

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      result = result.filter(
        (m) =>
          m.title.toLowerCase().includes(q) ||
          m.originalTitle?.toLowerCase().includes(q) ||
          m.director.toLowerCase().includes(q) ||
          m.genres.some((g) => g.toLowerCase().includes(q)),
      );
    }

    if (filters.type !== 'all') {
      result = result.filter((m) => m.type === filters.type);
    }
    if (filters.genre !== 'all') {
      result = result.filter((m) => m.genres.includes(filters.genre));
    }
    if (filters.year !== 'all') {
      const year = parseInt(filters.year, 10);
      if (!isNaN(year)) {
        result = result.filter((m) => m.year === year);
      }
    }
    if (filters.minRating !== 'all') {
      const min = parseFloat(filters.minRating);
      if (!isNaN(min)) {
        result = result.filter((m) => (m.communityRating || 0) >= min);
      }
    }
    if (filters.platform !== 'all') {
      result = result.filter(
        (m) =>
          m.streamingPlatforms?.includes(filters.platform) ||
          m.defaultPlatform === filters.platform,
      );
    }

    result.sort((a, b) => {
      let aVal: string | number = 0;
      let bVal: string | number = 0;

      switch (filters.sortBy) {
        case 'rating':
          aVal = a.communityRating || 0;
          bVal = b.communityRating || 0;
          break;
        case 'popularity':
          aVal = a.addedToListCount || 0;
          bVal = b.addedToListCount || 0;
          break;
        case 'year':
          aVal = a.year;
          bVal = b.year;
          break;
        case 'title':
          aVal = a.title.toLowerCase();
          bVal = b.title.toLowerCase();
          break;
      }

      if (typeof aVal === 'string' && typeof bVal === 'string') {
        return filters.sortOrder === 'asc'
          ? aVal.localeCompare(bVal)
          : bVal.localeCompare(aVal);
      }
      return filters.sortOrder === 'asc'
        ? (aVal as number) - (bVal as number)
        : (bVal as number) - (aVal as number);
    });

    return result;
  }, [mediaList, searchQuery, filters]);

  const value = useMemo<MediaCatalogContextType>(
    () => ({
      mediaList,
      featuredMedia,
      topClassifiedMedia,
      mostAddedMedia,
      isLoading,
      error,
      filters,
      setFilters,
      resetFilters,
      filteredMedia,
      searchQuery,
      setSearchQuery,
      refreshCatalog,
      addCustomMedia,
      updateMediaItem,
      restoreMediaItem,
      undoLastMediaChange,
      deleteMediaItem,
      addCommunityComment,
      toggleCommentLike,
      submitDetailedVote,
    }),
    [
      mediaList,
      featuredMedia,
      topClassifiedMedia,
      mostAddedMedia,
      isLoading,
      error,
      filters,
      setFilters,
      resetFilters,
      filteredMedia,
      searchQuery,
      setSearchQuery,
      refreshCatalog,
      addCustomMedia,
      updateMediaItem,
      restoreMediaItem,
      undoLastMediaChange,
      deleteMediaItem,
      addCommunityComment,
      toggleCommentLike,
      submitDetailedVote,
    ],
  );

  return (
    <MediaCatalogContext.Provider value={value}>
      {children}
    </MediaCatalogContext.Provider>
  );
}

export function useMediaCatalog() {
  const context = useContext(MediaCatalogContext);
  if (!context) {
    throw new Error('useMediaCatalog must be used within a MediaCatalogProvider');
  }
  return context;
}