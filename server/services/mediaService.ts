import {
  INITIAL_MEDIA_LIST,
  addAudit,
  addLog,
  buildMediaFromBody,
  getStore,
  saveStore,
  type MediaItem,
} from '../routes/shared';
import { fetchFromTMDB } from '../routes/mediaRoutes';

const TMDB_DEFAULT_KEY = '5aeed13f63f1071425b9ab7815b80949';

function getValidTmdbKey(): string {
  const envKey = (process.env.TMDB_API_KEY || '').trim();
  if (/^[a-f0-9]{32}$/i.test(envKey)) return envKey;
  return TMDB_DEFAULT_KEY;
}

async function searchTMDB(query: string, type?: string): Promise<any[]> {
  const apiKey = getValidTmdbKey();
  const baseUrl = 'https://api.themoviedb.org/3';
  try {
    const searchUrl = `${baseUrl}/search/multi?query=${encodeURIComponent(query)}&language=es-ES&include_adult=false&api_key=${apiKey}`;
    const res = await fetch(searchUrl, { signal: AbortSignal.timeout(4500) });
    if (!res.ok) return [];
    const data = await res.json();
    const results = (data.results || []).filter(
      (r: any) => r.media_type === 'movie' || r.media_type === 'tv',
    );

    return results.slice(0, 8).map((r: any) => {
      const isMovie = r.media_type === 'movie';
      const isAnime = r.origin_country?.includes('JP') && (r.genre_ids?.includes(16) || type === 'anime');
      const isDocumentary = r.genre_ids?.includes(99);
      const inferredType = isAnime ? 'anime' : isDocumentary ? 'documental' : isMovie ? 'pelicula' : 'serie';
      const title = isMovie ? r.title || r.name : r.name || r.title;
      const originalTitle = isMovie ? r.original_title : r.original_name;
      const releaseYear = (r.release_date || r.first_air_date || '').slice(0, 4);

      return {
        id: `tmdb-${r.media_type}-${r.id}`,
        tmdbId: r.id,
        mediaType: r.media_type as 'movie' | 'tv',
        title,
        originalTitle: originalTitle || title,
        type: inferredType,
        year: Number(releaseYear) || new Date().getFullYear(),
        posterUrl: r.poster_path ? `https://image.tmdb.org/t/p/w342${r.poster_path}` : '',
        backdropUrl: r.backdrop_path ? `https://image.tmdb.org/t/p/w1280${r.backdrop_path}` : '',
        synopsis: r.overview || '',
        source: 'tmdb',
      };
    });
  } catch {
    return [];
  }
}

async function fetchFromJikan(title: string) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const url = `https://api.jikan.moe/v4/anime?q=${encodeURIComponent(title)}&limit=1&sfw=1`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    const data = await res.json();
    const anime = data.data?.[0];
    if (!anime) return null;

    const genres = (anime.genres || []).map((g: any) => g.name);
    const studios = (anime.studios || []).map((s: any) => s.name);

    return {
      title: anime.title,
      originalTitle: anime.title_japanese || anime.title_english || anime.title,
      type: 'anime' as const,
      year: anime.year || new Date().getFullYear(),
      director: studios[0] || 'Desconocido',
      cast: (anime.characters || []).slice(0, 6).map((c: any) => c.character?.name || ''),
      genres: genres.length > 0 ? genres : ['Animación', 'Anime'],
      synopsis: anime.synopsis || '',
      duration: anime.episodes ? `${anime.episodes} eps` : 'Desconocido',
      defaultPlatform: 'Crunchyroll',
      trailerYoutubeId: anime.trailer?.youtube_id || '',
      posterUrl: anime.images?.jpg?.large_image_url || '',
      backdropUrl: anime.images?.jpg?.large_image_url || '',
      episodesCount: anime.episodes || 0,
      seasonsCount: 1,
      releaseDate: anime.aired?.from?.split('T')[0],
      country: 'JP',
      language: 'ja',
      confidence: 0.85,
      source: 'jikan',
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

function localFallbackLookup(title: string) {
  const normalized = title.trim().toLowerCase();
  for (const media of INITIAL_MEDIA_LIST) {
    if (
      media.title.toLowerCase().includes(normalized) ||
      normalized.includes(media.title.toLowerCase())
    ) {
      return {
        ...media,
        originalTitle: media.originalTitle || media.title,
        duration: media.duration || '2h 00m',
        trailerYoutubeId: media.trailerYoutubeId || '',
        confidence: 0.3,
        source: 'local',
        partial: true,
        message: 'Coincidencia local (revisa los datos)',
      };
    }
  }
  return null;
}

const trailerLookupCache = new Map<string, string>();

export interface MediaService {
  getAll(): Promise<MediaItem[]>;
  getById(id: string): Promise<MediaItem | null>;
  search(query: string, type?: string): Promise<any[]>;
  lookup(title: string, type?: string, year?: number, tmdbId?: number): Promise<any>;
  getTrailer(title: string, type?: string, year?: number): Promise<string>;
  create(data: Partial<MediaItem> & { title: string; type: string }): Promise<MediaItem>;
  update(id: string, data: Partial<MediaItem>): Promise<MediaItem | null>;
  delete(id: string): Promise<boolean>;
  syncCatalog(): Promise<{ success: number; failed: number }>;
}

export class MediaServiceImpl implements MediaService {
  async getAll(): Promise<MediaItem[]> {
    const store = await getStore();
    return [...store.media].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }

  async getById(id: string): Promise<MediaItem | null> {
    const store = await getStore();
    return store.media.find((media) => media.id === id) || null;
  }

  async search(query: string, type?: string): Promise<any[]> {
    return searchTMDB(query, type);
  }

  async lookup(title: string, type?: string, year?: number, tmdbId?: number): Promise<any> {
    let result = await fetchFromTMDB(title, type, year, tmdbId);
    if ((!result || result.confidence < 0.7) && (type === 'anime' || !type) && !tmdbId) {
      const jikanResult = await fetchFromJikan(title);
      if (jikanResult && (!result || jikanResult.confidence > result.confidence)) result = jikanResult;
    }
    if (!result && !tmdbId) result = localFallbackLookup(title);
    return result;
  }

  async getTrailer(title: string, type?: string, year?: number): Promise<string> {
    const cacheKey = `${title.toLowerCase()}|${type || ''}|${year || ''}`;
    if (trailerLookupCache.has(cacheKey)) {
      return trailerLookupCache.get(cacheKey) || '';
    }
    try {
      const tmdbData = await fetchFromTMDB(title, type, year);
      const trailerYoutubeId = tmdbData?.trailerYoutubeId || '';
      if (trailerLookupCache.size > 500) trailerLookupCache.clear();
      trailerLookupCache.set(cacheKey, trailerYoutubeId);
      return trailerYoutubeId;
    } catch {
      return '';
    }
  }

  async create(data: Partial<MediaItem> & { title: string; type: string }): Promise<MediaItem> {
    const store = await getStore();
    const item = buildMediaFromBody(data);
    item.createdByUserId = 'system';
    item.isCustomUserCreated = true;
    item.lastEditedBy = 'system';
    store.media.unshift(item);
    addLog(store, {
      level: 'info',
      category: 'admin',
      message: `Título creado: "${item.title}" (${item.year})`,
      actorId: 'system',
      actorName: 'Sistema',
      target: item.title,
      ip: 'system',
    });
    addAudit(store, {
      actorId: 'system',
      actorName: 'Sistema',
      action: 'catalog.create',
      targetType: 'media',
      targetId: item.id,
      targetName: item.title,
      result: 'success',
    });
    await saveStore();
    return item;
  }

  async update(id: string, data: Partial<MediaItem>): Promise<MediaItem | null> {
    const store = await getStore();
    const index = store.media.findIndex((media) => media.id === id);
    if (index === -1) return null;
    const update = buildMediaFromBody(data, store.media[index]);
    update.lastEditedBy = 'system';
    store.media[index] = update;
    addAudit(store, {
      actorId: 'system',
      actorName: 'Sistema',
      action: 'catalog.update',
      targetType: 'media',
      targetId: update.id,
      targetName: update.title,
      result: 'success',
    });
    await saveStore();
    return update;
  }

  async delete(id: string): Promise<boolean> {
    const store = await getStore();
    const index = store.media.findIndex((media) => media.id === id);
    if (index === -1) return false;
    const removedItem = store.media[index];
    store.media.splice(index, 1);
    addAudit(store, {
      actorId: 'system',
      actorName: 'Sistema',
      action: 'catalog.delete',
      targetType: 'media',
      targetId: id,
      targetName: removedItem.title,
      result: 'success',
    });
    addLog(store, {
      level: 'warning',
      category: 'admin',
      message: `Título eliminado del catálogo: "${removedItem.title}" (${removedItem.year})`,
      actorId: 'system',
      actorName: 'Sistema',
      target: removedItem.title,
      ip: 'system',
    });
    await saveStore();
    return true;
  }

  async syncCatalog(): Promise<{ success: number; failed: number }> {
    let success = 0;
    let failed = 0;
    for (const item of INITIAL_MEDIA_LIST) {
      try {
        const saved = await this.create(item);
        if (saved) success += 1;
        else failed += 1;
      } catch {
        failed += 1;
      }
    }
    return { success, failed };
  }
}

export const mediaService = new MediaServiceImpl();
export { mediaService as mediaServiceInstance };