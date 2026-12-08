import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { MediaItem, MediaType } from '../types';
import { INITIAL_MEDIA_LIST } from '../data/initialMedia';
import { apiRequest } from '../lib/api';
import { subscribeToCatalogMedia } from '../lib/firebase';

interface MediaFilters {
  genre: string;
  year: string;
  minRating: string;
  platform: string;
  sortBy: 'rating' | 'popularity' | 'year' | 'title';
  sortOrder: 'asc' | 'desc';
  type: MediaType | 'all';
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
}

const MediaCatalogContext = createContext<MediaCatalogContextType | undefined>(undefined);

export function MediaCatalogProvider({ children }: { children: React.ReactNode }) {
  const [mediaList, setMediaList] = useState<MediaItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFiltersState] = useState<MediaFilters>(DEFAULT_FILTERS);
  const [searchQuery, setSearchQuery] = useState('');
  const unsubRef = useRef<(() => void) | null>(null);

  const setFilters = useCallback((newFilters: Partial<MediaFilters>) => {
    setFiltersState((prev) => ({ ...prev, ...newFilters }));
  }, []);

  const resetFilters = useCallback(() => {
    setFiltersState(DEFAULT_FILTERS);
  }, []);

  // Initial load + real-time subscription
  useEffect(() => {
    let cancelled = false;

    const loadInitial = async () => {
      try {
        setIsLoading(true);
        const response = await apiRequest<{ success: boolean; data: MediaItem[] }>('/api/media');
        if (!cancelled) {
          const serverMedia = response.data || [];
          // Merge with initial, server wins on duplicates
          const merged = [...serverMedia];
          for (const initial of INITIAL_MEDIA_LIST) {
            if (!merged.find((m) => m.id === initial.id)) {
              merged.push(initial);
            }
          }
          setMediaList(merged);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          console.warn('Failed to load catalog from server, using initial:', err);
          setMediaList(INITIAL_MEDIA_LIST);
          setError('Usando catálogo local (sin conexión al servidor)');
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    loadInitial();

    // Real-time updates
    try {
      unsubRef.current = subscribeToCatalogMedia((firestoreMedia) => {
        if (cancelled) return;
        const merged = [...firestoreMedia];
        for (const initial of INITIAL_MEDIA_LIST) {
          if (!merged.find((m) => m.id === initial.id)) {
            merged.push(initial);
          }
        }
        setMediaList(merged);
      });
    } catch (err) {
      console.warn('Firestore subscription unavailable:', err);
    }

    return () => {
      cancelled = true;
      unsubRef.current?.();
    };
  }, []);

  // Derived: featured, top classified, most added
  const featuredMedia = useMemo(() =>
    mediaList.filter((m) => m.isFeatured).slice(0, 10),
    [mediaList]
  );

  const topClassifiedMedia = useMemo(() =>
    [...mediaList].sort((a, b) => (b.communityRating || 0) - (a.communityRating || 0)).slice(0, 10),
    [mediaList]
  );

  const mostAddedMedia = useMemo(() =>
    [...mediaList].sort((a, b) => (b.addedToListCount || 0) - (a.addedToListCount || 0)).slice(0, 10),
    [mediaList]
  );

  // Filtered media
  const filteredMedia = useMemo(() => {
    let result = mediaList;

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      result = result.filter((m) =>
        m.title.toLowerCase().includes(q) ||
        m.originalTitle?.toLowerCase().includes(q) ||
        m.director.toLowerCase().includes(q) ||
        m.genres.some((g) => g.toLowerCase().includes(q))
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
      result = result.filter((m) =>
        m.streamingPlatforms?.includes(filters.platform) ||
        m.defaultPlatform === filters.platform
      );
    }

    // Sort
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
      // Both are numbers
      return filters.sortOrder === 'asc' ? (aVal as number) - (bVal as number) : (bVal as number) - (aVal as number);
    });

    return result;
  }, [mediaList, searchQuery, filters]);

  const refreshCatalog = useCallback(async () => {
    try {
      const response = await apiRequest<{ success: boolean; data: MediaItem[] }>('/api/media');
      const serverMedia = response.data || [];
      const merged = [...serverMedia];
      for (const initial of INITIAL_MEDIA_LIST) {
        if (!merged.find((m) => m.id === initial.id)) {
          merged.push(initial);
        }
      }
      setMediaList(merged);
    } catch (err) {
      console.warn('Failed to refresh catalog:', err);
    }
  }, []);

  const value = useMemo<MediaCatalogContextType>(() => ({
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
  }), [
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
  ]);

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