import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from './AuthContext';
import { useMediaCatalog } from './MediaCatalogContext';
import { useToast } from './ToastContext';
import type { UserReview, WatchStatus, MediaItem, MediaLookup } from '../types';
import { apiRequest, ApiError } from '../lib/api';
import {
  FirebaseSessionMissingError,
  maybeMigrateServerLibrary,
  migrateLegacyLibraryForUser,
  removeLibraryEntryFromFirestore,
  saveLibraryEntryToFirestore,
  subscribeToUserLibrary,
} from '../lib/firestore';
import { auth } from '../lib/firebase';

interface UserLibraryContextType {
  userReviews: Record<string, UserReview>;
  myListEntries: { media: MediaItem; review: UserReview }[];
  statusCounts: { all: number; pendiente: number; en_proceso: number; terminada: number };
  isHydrated: boolean;
  isSyncing: boolean;
  lastSyncTime: string | null;
  updateUserReview: (review: UserReview) => void;
  updateMediaStatus: (mediaId: string, status: WatchStatus) => void;
  removeFromMyList: (mediaId: string) => void;
  syncOfflineQueue: () => Promise<{ success: boolean; syncedCount: number }>;
  exportLocalBackup: () => void;
  importLocalBackup: (file: File) => Promise<{ success: boolean; message: string; count: number }>;
  clearLocalData: () => void;
  getReview: (mediaId: string) => UserReview | undefined;
}

const UserLibraryContext = createContext<UserLibraryContextType | undefined>(undefined);

const STORAGE_REVIEWS_KEY = 'cinetrack_user_reviews_v1';
const STORAGE_SYNC_QUEUE_KEY = 'cinetrack_offline_sync_queue_v1';
const STORAGE_LAST_SYNC_KEY = 'cinetrack_last_sync_timestamp';

interface OfflineSyncAction {
  id: string;
  type: 'save_list_entry' | 'delete_list_entry' | 'create_media' | 'create_review';
  payload: any;
  timestamp: string;
}

function generateId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function UserLibraryProvider({ children }: { children: React.ReactNode }) {
  const { currentUser, requestLogin, firebaseLinkError } = useAuth();
  const { showToast } = useToast();
  const { mediaList } = useMediaCatalog();
  const [userReviews, setUserReviews] = useState<Record<string, UserReview>>({});
  const [isHydrated, setIsHydrated] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);
  const libraryHydratedRef = useRef(false);
  const mediaLookupRef = useRef<MediaLookup>(new Map());

  // Check if user is authenticated
  const authUser = currentUser;

  // Build media lookup map
  useEffect(() => {
    mediaLookupRef.current = new Map(
      mediaList.map((item) => [
        item.id,
        { year: item.year, genres: item.genres, director: item.director },
      ] as const)
    );
  }, [mediaList]);

  // Load from localStorage immediately (optimistic)
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_REVIEWS_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        setUserReviews(parsed);
      }
    } catch {
      // ignore corrupted localStorage
    }
  }, []);

  // Full hydration with server + Firestore
  useEffect(() => {
    if (!authUser) {
      setUserReviews({});
      setIsHydrated(true);
      libraryHydratedRef.current = true;
      return;
    }

    libraryHydratedRef.current = false;
    let cancelled = false;
    let unsubFirestore: (() => void) | undefined;

    const hydrate = async () => {
      // 1) Optimistic load from server
      let serverEntries: Record<string, UserReview> = {};
      try {
        const response = await apiRequest<{ success: boolean; data: Record<string, UserReview> }>('/api/me/library');
        serverEntries = response.data || {};
        if (!cancelled) setUserReviews((prev) => ({ ...serverEntries, ...prev }));
      } catch {
        // Server unavailable, continue with local/Firestore
      }

      const fbUser = auth.currentUser;
      if (!fbUser?.uid) {
        if (!cancelled) {
          libraryHydratedRef.current = true;
          setIsHydrated(true);
          if (firebaseLinkError) {
            showToast(`Firebase no vinculado: ${firebaseLinkError}`, 'warning');
          }
        }
        return;
      }

      // 2) Migration
      try {
        await maybeMigrateServerLibrary(fbUser.uid, Object.values(serverEntries), mediaLookupRef.current);
      } catch (err) {
        console.warn('Server library migration failed:', err);
      }
      try {
        await migrateLegacyLibraryForUser(fbUser.uid);
      } catch (err) {
        console.warn('Legacy library migration failed:', err);
      }

      if (cancelled) return;

      // 3) Firestore real-time subscription
      try {
        unsubFirestore = subscribeToUserLibrary(
          fbUser.uid,
          (firestoreEntries) => {
            if (cancelled) return;
            setUserReviews(firestoreEntries);
            libraryHydratedRef.current = true;
            setIsHydrated(true);
          },
          mediaLookupRef.current
        );
      } catch (err) {
        console.error('Firestore subscription error:', err);
        if (!cancelled) {
          libraryHydratedRef.current = true;
          setIsHydrated(true);
        }
      }
    };

    hydrate();

    return () => {
      cancelled = true;
      unsubFirestore?.();
    };
  }, [authUser, firebaseLinkError, showToast]);

  // Persist to localStorage on change
  useEffect(() => {
    if (isHydrated) {
      try {
        localStorage.setItem(STORAGE_REVIEWS_KEY, JSON.stringify(userReviews));
      } catch {
        // ignore quota errors
      }
    }
  }, [userReviews, isHydrated]);

  // Derived: myListEntries with media
  const myListEntries = useMemo(() => {
    return Object.entries(userReviews)
      .map(([mediaId, review]) => {
        const media = mediaList.find((m) => m.id === mediaId);
        return media ? { media, review } : null;
      })
      .filter((entry): entry is { media: MediaItem; review: UserReview } => entry !== null);
  }, [userReviews, mediaList]);

  // Derived: status counts
  const statusCounts = useMemo(() => {
    const counts = { all: 0, pendiente: 0, en_proceso: 0, terminada: 0 };
    const reviews = Object.values(userReviews) as UserReview[];
    for (const review of reviews) {
      counts.all++;
      if (review.status === 'pendiente') counts.pendiente++;
      else if (review.status === 'en_proceso') counts.en_proceso++;
      else if (review.status === 'terminada') counts.terminada++;
    }
    return counts;
  }, [userReviews]);

  const updateUserReview = useCallback(
    (review: UserReview) => {
      if (!authUser) {
        requestLogin();
        return;
      }

      const normalized: UserReview = { ...review, updatedAt: new Date().toISOString() };
      setUserReviews((prev) => ({ ...prev, [review.mediaId]: normalized }));

      // Offline queue
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        showToast('Sin conexión: el cambio se sincronizará al volver.', 'warning');
        try {
          const queue = JSON.parse(localStorage.getItem(STORAGE_SYNC_QUEUE_KEY) || '[]') as OfflineSyncAction[];
          queue.push({ id: generateId(), type: 'save_list_entry', payload: normalized, timestamp: new Date().toISOString() });
          localStorage.setItem(STORAGE_SYNC_QUEUE_KEY, JSON.stringify(queue));
        } catch { }
        return;
      }

      // Server
      apiRequest(`/api/me/library/${encodeURIComponent(review.mediaId)}`, {
        method: 'PUT',
        body: JSON.stringify({ review: normalized }),
      }).catch((error) => {
        showToast(error instanceof ApiError ? error.message : 'No se pudo guardar en el servidor.', 'warning');
      });

      // Firestore
      void (async () => {
        try {
          const fb = auth.currentUser;
          if (!fb?.uid) throw new FirebaseSessionMissingError();
          await saveLibraryEntryToFirestore(normalized);
        } catch (err) {
          console.error('Firestore save error:', err);
          if (err instanceof FirebaseSessionMissingError) {
            showToast(err.message, 'warning');
          } else {
            showToast('No se pudo guardar en Firebase.', 'warning');
          }
        }
      })();
    },
    [authUser, requestLogin, showToast]
  );

  const updateMediaStatus = useCallback(
    (mediaId: string, status: WatchStatus) => {
      if (!authUser) {
        requestLogin();
        return;
      }
      const targetMedia = mediaList.find((m) => m.id === mediaId);
      if (!targetMedia) return;
      const existingReview = userReviews[mediaId];

      updateUserReview({
        ...existingReview,
        mediaId,
        status,
        stars: existingReview?.stars ?? 0,
        year: existingReview?.year || targetMedia.year,
        genres: existingReview?.genres || targetMedia.genres,
        evaluation: existingReview?.evaluation || '',
        critique: existingReview?.critique || '',
        director: existingReview?.director || targetMedia.director,
        watchedDate: existingReview?.watchedDate || (status === 'terminada' ? new Date().toISOString().split('T')[0] : ''),
        platform: existingReview?.platform || targetMedia.defaultPlatform,
        wouldRewatch: existingReview?.wouldRewatch || 'quizas',
        favoriteMoment: existingReview?.favoriteMoment || '',
        updatedAt: new Date().toISOString(),
      });
    },
    [authUser, mediaList, userReviews, updateUserReview, requestLogin]
  );

  const removeFromMyList = useCallback(
    (mediaId: string) => {
      if (!authUser) {
        requestLogin();
        return;
      }
      setUserReviews((prev) => {
        const next = { ...prev };
        delete next[mediaId];
        return next;
      });

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        showToast('Sin conexión: se sincronizará al volver.', 'warning');
        try {
          const queue = JSON.parse(localStorage.getItem(STORAGE_SYNC_QUEUE_KEY) || '[]') as OfflineSyncAction[];
          queue.push({ id: generateId(), type: 'delete_list_entry', payload: { mediaId }, timestamp: new Date().toISOString() });
          localStorage.setItem(STORAGE_SYNC_QUEUE_KEY, JSON.stringify(queue));
        } catch { }
        return;
      }

      apiRequest(`/api/me/library/${encodeURIComponent(mediaId)}`, { method: 'DELETE' }).catch((error) => {
        showToast(error instanceof ApiError ? error.message : 'No se pudo borrar en el servidor.', 'warning');
      });

      void (async () => {
        try {
          const fb = auth.currentUser;
          if (!fb?.uid) throw new FirebaseSessionMissingError();
          await removeLibraryEntryFromFirestore(mediaId);
        } catch (err) {
          console.error('Firestore delete error:', err);
          showToast('No se pudo borrar en Firebase.', 'warning');
        }
      })();
    },
    [authUser, requestLogin, showToast]
  );

  const syncOfflineQueue = useCallback(async () => {
    if (isSyncing) return { success: false, syncedCount: 0 };
    setIsSyncing(true);
    try {
      const queueStr = localStorage.getItem(STORAGE_SYNC_QUEUE_KEY);
      if (!queueStr) return { success: true, syncedCount: 0 };
      const queue = JSON.parse(queueStr) as OfflineSyncAction[];
      if (queue.length === 0) return { success: true, syncedCount: 0 };

      let synced = 0;
      const remaining: OfflineSyncAction[] = [];

      for (const action of queue) {
        try {
          if (action.type === 'save_list_entry') {
            await apiRequest(`/api/me/library/${encodeURIComponent(action.payload.mediaId)}`, {
              method: 'PUT',
              body: JSON.stringify({ review: action.payload }),
            });
            const fb = auth.currentUser;
            if (fb?.uid) await saveLibraryEntryToFirestore(action.payload);
          } else if (action.type === 'delete_list_entry') {
            await apiRequest(`/api/me/library/${encodeURIComponent(action.payload.mediaId)}`, { method: 'DELETE' });
            const fb = auth.currentUser;
            if (fb?.uid) await removeLibraryEntryFromFirestore(action.payload.mediaId);
          }
          synced++;
        } catch {
          remaining.push(action);
        }
      }

      localStorage.setItem(STORAGE_SYNC_QUEUE_KEY, JSON.stringify(remaining));
      const now = new Date().toISOString();
      localStorage.setItem(STORAGE_LAST_SYNC_KEY, now);
      setLastSyncTime(now);

      if (synced > 0) showToast(`${synced} cambio(s) sincronizado(s).`, 'success');
      return { success: true, syncedCount: synced };
    } finally {
      setIsSyncing(false);
    }
  }, [isSyncing, showToast]);

  const exportLocalBackup = useCallback(() => {
    const backup = {
      version: '1.0',
      exportedAt: new Date().toISOString(),
      currentUser: authUser,
      mediaList,
      userReviews,
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `screenlog-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup exportado.', 'success');
  }, [authUser, mediaList, userReviews, showToast]);

  const importLocalBackup = useCallback(
    async (file: File) => {
      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = (e) => {
          try {
            const data = JSON.parse(e.target?.result as string);
            if (data.userReviews) {
              setUserReviews(data.userReviews);
              localStorage.setItem(STORAGE_REVIEWS_KEY, JSON.stringify(data.userReviews));
              resolve({ success: true, message: 'Backup importado correctamente.', count: Object.keys(data.userReviews).length });
            } else {
              resolve({ success: false, message: 'Formato de backup inválido.', count: 0 });
            }
          } catch {
            resolve({ success: false, message: 'Error al leer el archivo.', count: 0 });
          }
        };
        reader.readAsText(file);
      });
    },
    []
  );

  const clearLocalData = useCallback(() => {
    localStorage.removeItem(STORAGE_REVIEWS_KEY);
    localStorage.removeItem(STORAGE_SYNC_QUEUE_KEY);
    localStorage.removeItem(STORAGE_LAST_SYNC_KEY);
    setUserReviews({});
    setLastSyncTime(null);
    showToast('Datos locales limpiados.', 'info');
  }, [showToast]);

  const getReview = useCallback((mediaId: string) => userReviews[mediaId], [userReviews]);

  const value = useMemo<UserLibraryContextType>(() => ({
    userReviews,
    myListEntries,
    statusCounts,
    isHydrated,
    isSyncing,
    lastSyncTime,
    updateUserReview,
    updateMediaStatus,
    removeFromMyList,
    syncOfflineQueue,
    exportLocalBackup,
    importLocalBackup,
    clearLocalData,
    getReview,
  }), [
    userReviews,
    myListEntries,
    statusCounts,
    isHydrated,
    isSyncing,
    lastSyncTime,
    updateUserReview,
    updateMediaStatus,
    removeFromMyList,
    syncOfflineQueue,
    exportLocalBackup,
    importLocalBackup,
    clearLocalData,
  ]);

  return (
    <UserLibraryContext.Provider value={value}>
      {children}
    </UserLibraryContext.Provider>
  );
}

export function useUserLibrary() {
  const context = useContext(UserLibraryContext);
  if (!context) {
    throw new Error('useUserLibrary must be used within a UserLibraryProvider');
  }
  return context;
}

export function useMyList() {
  const context = useContext(UserLibraryContext);
  if (!context) {
    throw new Error('useMyList must be used within a UserLibraryProvider');
  }
  return {
    entries: context.myListEntries,
    byStatus: context.myListEntries.reduce((acc, entry) => {
      if (!acc[entry.review.status]) acc[entry.review.status] = [];
      acc[entry.review.status].push(entry);
      return acc;
    }, {} as Record<string, { media: any; review: any }[]>),
    stats: {
      total: context.myListEntries.length,
      pendiente: context.myListEntries.filter(e => e.review.status === 'pendiente').length,
      en_proceso: context.myListEntries.filter(e => e.review.status === 'en_proceso').length,
      terminada: context.myListEntries.filter(e => e.review.status === 'terminada').length,
    },
    updateStatus: context.updateMediaStatus,
    remove: context.removeFromMyList,
    getReview: context.getReview,
    isInList: (mediaId: string) => mediaId in context.userReviews,
  };
}

export function useReviews() {
  const context = useContext(UserLibraryContext);
  if (!context) {
    throw new Error('useReviews must be used within a UserLibraryProvider');
  }
  return {
    userReviews: context.userReviews,
    getReview: context.getReview,
    isInList: (mediaId: string) => mediaId in context.userReviews,
    getStatus: (mediaId: string) => context.userReviews[mediaId]?.status ?? null,
    getUserRating: (mediaId: string) => context.userReviews[mediaId]?.stars ?? 0,
    updateReview: context.updateUserReview,
    updateStatus: context.updateMediaStatus,
    removeFromList: context.removeFromMyList,
  };
}