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
  checkForgotRateLimit,
  checkLoginRateLimit,
  clearLoginFailures,
  decryptSecret,
  encryptSecret,
  generateSessionToken,
  generateTemporaryPassword,
  getClientIp,
  hashPassword,
  hashToken,
  isOriginAllowed,
  maskSecret,
  parseCookies,
  parseUserAgent,
  redactSecrets,
  registerForgotAttempt,
  registerLoginFailure,
  sanitizeMultiline,
  sanitizeText,
  verifyPassword,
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
import { getCuratedRecommendations, type CineMatchRequest } from '../cinematch';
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
    const results = (data.results || []).filter((r: any) => r.media_type === 'movie' || r.media_type === 'tv');

    return results.slice(0, 8).map((r: any) => {
      const isMovie = r.media_type === 'movie';
      const isAnime = r.origin_country?.includes('JP') && (r.genre_ids?.includes(16) || type === 'anime');
      const inferredType = isAnime ? 'anime' : isMovie ? 'pelicula' : 'serie';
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

const trailerLookupCache = new Map<string, string>();

async function fetchFromTMDB(
  title: string,
  type?: string,
  year?: number,
  tmdbId?: number | string,
  mediaTypeParam?: 'movie' | 'tv',
): Promise<any | null> {
  const apiKey = getValidTmdbKey();
  const baseUrl = 'https://api.themoviedb.org/3';
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);

  try {
    let mediaType: 'movie' | 'tv' = mediaTypeParam || (type === 'serie' || type === 'anime' || type === 'novela' || type === 'documental' ? 'tv' : 'movie');
    let targetId: number | string | null = tmdbId || null;

    if (!targetId) {
      const searchUrl = `${baseUrl}/search/multi?query=${encodeURIComponent(title)}&language=es-ES&include_adult=false&api_key=${apiKey}`;
      const searchRes = await fetch(searchUrl, { signal: controller.signal });
      if (!searchRes.ok) {
        console.warn(`TMDB search returned HTTP ${searchRes.status} for query "${title}"`);
        return null;
      }
      const searchData = await searchRes.json();
      const results = (searchData.results || []).filter((r: any) => r.media_type === 'movie' || r.media_type === 'tv');
      if (results.length === 0) return null;

      let bestMatch = results[0];

      if (year && !isNaN(Number(year))) {
        const targetYear = Number(year);
        const yearMatch = results.find((r: any) => {
          const rYear = new Date(r.release_date || r.first_air_date || 0).getFullYear();
          const typeMatch = !type || (type === 'pelicula' ? r.media_type === 'movie' : r.media_type === 'tv');
          return typeMatch && Math.abs(rYear - targetYear) <= 1;
        });
        if (yearMatch) bestMatch = yearMatch;
      } else {
        for (const r of results) {
          if (type === 'anime' && r.media_type === 'tv' && r.origin_country?.includes('JP')) { bestMatch = r; break; }
          if (type === 'serie' && r.media_type === 'tv' && !r.origin_country?.includes('JP')) { bestMatch = r; break; }
          if ((type === 'novela' || type === 'documental') && r.media_type === 'tv') { bestMatch = r; break; }
          if (type === 'pelicula' && r.media_type === 'movie') { bestMatch = r; break; }
        }
      }

      targetId = bestMatch.id;
      mediaType = bestMatch.media_type === 'movie' ? 'movie' : 'tv';
    }

    const detailUrl = `${baseUrl}/${mediaType}/${targetId}?language=es-ES&append_to_response=credits,videos,watch/providers,external_ids&api_key=${apiKey}`;
    const detailRes = await fetch(detailUrl, { signal: controller.signal });
    if (!detailRes.ok) {
      console.warn(`TMDB detail returned HTTP ${detailRes.status} for ID ${targetId}`);
      return null;
    }
    const detail = await detailRes.json();

    const crew = detail.credits?.crew || [];
    const director = crew.find((c: any) => c.job === 'Director')?.name ||
      (mediaType === 'tv' ? detail.created_by?.[0]?.name : null) || 'Desconocido';
    const cast = (detail.credits?.cast || []).slice(0, 6).map((c: any) => c.name);
    const genres = (detail.genres || []).map((g: any) => g.name);
    const videos = (detail.videos?.results || []).filter((v: any) => v.site === 'YouTube' && (v.type === 'Trailer' || v.type === 'Teaser'));
    const trailerYoutubeId = videos[0]?.key || '';

    const providers = detail['watch/providers']?.results?.ES?.flatrate || detail['watch/providers']?.results?.US?.flatrate || detail['watch/providers']?.results?.MX?.flatrate || [];
    const platformMap: Record<string, string> = {
      'Netflix': 'Netflix', 'HBO Max': 'Max (HBO)', 'Max': 'Max (HBO)',
      'Amazon Prime Video': 'Prime Video', 'Disney Plus': 'Disney+', 'Apple TV+': 'Apple TV+',
      'Crunchyroll': 'Crunchyroll'
    };
    const defaultPlatform = providers.length > 0
      ? (platformMap[providers[0].provider_name] || providers[0].provider_name) : 'Otra';

    const isAnime = detail.origin_country?.includes('JP') && genres.some((g: string) => g.toLowerCase().includes('anim'));
    const releaseYear = mediaType === 'movie'
      ? (detail.release_date ? new Date(detail.release_date).getFullYear() : new Date().getFullYear())
      : (detail.first_air_date ? new Date(detail.first_air_date).getFullYear() : new Date().getFullYear());

    return {
      title: mediaType === 'movie' ? detail.title : detail.name,
      originalTitle: mediaType === 'movie' ? detail.original_title : detail.original_name,
      type: isAnime ? 'anime' : (mediaType === 'movie' ? 'pelicula' : 'serie'),
      year: releaseYear,
      director,
      cast,
      genres: genres.length > 0 ? genres : ['Drama'],
      synopsis: detail.overview || '',
      duration: mediaType === 'movie'
        ? `${Math.floor((detail.runtime || 120) / 60)}h ${(detail.runtime || 120) % 60}m`
        : `${detail.number_of_seasons || 1} Temporadas (${detail.number_of_episodes || 0} eps)`,
      defaultPlatform,
      trailerYoutubeId,
      posterUrl: detail.poster_path ? `https://image.tmdb.org/t/p/w780${detail.poster_path}` : '',
      backdropUrl: detail.backdrop_path ? `https://image.tmdb.org/t/p/w1280${detail.backdrop_path}` : '',
      seasonsCount: mediaType === 'tv' ? detail.number_of_seasons : 0,
      episodesCount: mediaType === 'tv' ? detail.number_of_episodes : 0,
      releaseDate: mediaType === 'movie' ? detail.release_date : detail.first_air_date,
      country: detail.origin_country?.[0] || 'US',
      language: detail.original_language || 'es',
      confidence: 0.95,
      source: 'tmdb',
      createdByUserId: undefined
    };
  } catch (e: any) {
    if (e?.name !== 'AbortError') {
      console.warn('TMDB lookup failed:', e?.message || e);
    }
    return null;
  } finally {
    clearTimeout(timeout);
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
      createdByUserId: undefined
    };
  } catch (e) {
    console.warn('Jikan lookup failed:', e);
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function localFallbackLookup(title: string) {
  const { INITIAL_MEDIA_LIST } = await import('../src/data/initialMedia');
  const normalized = title.trim().toLowerCase();
  for (const media of INITIAL_MEDIA_LIST) {
    if (media.title.toLowerCase().includes(normalized) || normalized.includes(media.title.toLowerCase())) {
      return { 
        ...media, 
        originalTitle: media.originalTitle || media.title,
        duration: media.duration || '2h 00m',
        trailerYoutubeId: media.trailerYoutubeId || '',
        seasonsCount: media.seasonsCount ?? 0,
        episodesCount: media.episodesCount ?? 0,
        releaseDate: media.releaseDate || '',
        country: media.country || '',
        language: media.language || '',
        ageRating: media.ageRating || '',
        status: media.status || '',
        tags: media.tags || [],
        customFields: media.customFields || [],
        lastEditedBy: media.lastEditedBy || '',
        lastEditedAt: media.lastEditedAt || '',
        editHistory: media.editHistory || [],
        createdByUserId: media.createdByUserId || '',
        watchProviders: media.watchProviders || [],
        streamingPlatforms: media.streamingPlatforms || [media.defaultPlatform],
        confidence: 0.3, 
        source: 'local', 
        partial: true, 
        message: 'Coincidencia local (revisa los datos)' 
      };
    }
  }
  return null;
}

const { getStore, saveStore, findUserByEmail, findUserByIdentifier, findUserById, isMonitorStoredUser, ownerExists, publicUser, createUserRecord, syncUserToFirestore, sanitizeText, sanitizeMultiline, getClientIp } = require('../store');
const { asyncRoute, safeError, safeSession, createSession, detachSession, detachSessionsForUser, canManageTarget, addLog, addAudit, validateEmail, validatePassword, cleanUsername, sanitizeText, hashPassword, getClientIp } = require('../security');
const { FIREBASE_PROJECT_ID, verifyGoogleIdToken } = require('../firebase-auth');
const { verifyFirebasePassword } = require('../firebase-rest-auth');
const { createFirebaseCustomToken, getFirebaseAdminStatus, getFirebaseFirestore, isFirebaseIamError, markFirebaseAdminUnavailable } = require('../firebase-admin');
const { listFirestoreUsers, syncUserToFirestore } = require('../firestore-users');
const { getCuratedRecommendations, type CineMatchRequest } = require('../cinematch');
const { isRealEmail, getEmailValidationError, mediaFormSchema, userReviewSchema, extractYouTubeId } = require('../src/lib/validation');
const { FIREBASE_PROJECT_ID, verifyGoogleIdToken } = require('../firebase-auth');
const { verifyFirebasePassword } = require('../firebase-rest-auth');
const { createFirebaseCustomToken, getFirebaseAdminStatus, getFirebaseFirestore, isFirebaseIamError, markFirebaseAdminUnavailable } = require('../firebase-admin');
const { listFirestoreUsers, syncUserToFirestore } = require('../firestore-users');
const { getCuratedRecommendations, type CineMatchRequest } = require('../cinematch');
const { isRealEmail, getEmailValidationError, mediaFormSchema, userReviewSchema, extractYouTubeId } = require('../src/lib/validation');
const { FIREBASE_PROJECT_ID, verifyGoogleIdToken } = require('../firebase-auth');
const { verifyFirebasePassword } = require('../firebase-rest-auth');
const { createFirebaseCustomToken, getFirebaseAdminStatus, getFirebaseFirestore, isFirebaseIamError, markFirebaseAdminUnavailable } = require('../firebase-admin');
const { listFirestoreUsers, syncUserToFirestore } = require('../firestore-users');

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
    let result = await fetchFromTMDB(title, undefined, year, tmdbId);
    if ((!result || result.confidence < 0.7) && (type === 'anime' || !type) && !tmdbId) {
      const jikanResult = await fetchFromJikan(title);
      if (jikanResult && (!result || jikanResult.confidence > result.confidence)) result = jikanResult;
    }
    if (!result && !tmdbId) result = await localFallbackLookup(title);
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

  async create(data: Partial<MediaItem> & { title: string; type: string }): Promise<any> {
    const store = await getStore();
    const user = { id: 'system' } as any;
    const item = buildMediaFromBody(data);
    item.createdByUserId = 'system';
    item.isCustomUserCreated = true;
    item.lastEditedBy = 'system';
    store.media.unshift(item);
    addLog(store, {
      level: 'info',
      category: 'catalog',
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

  async update(id: string, data: Partial<any>): Promise<any> {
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
    const store = await getStore();
    let success = 0;
    let failed = 0;
    for (const item of INITIAL_MEDIA_LIST) {
      try {
        const saved = await this.create(item);
        if (saved) success++;
        else failed++;
      } catch {
        failed++;
      }
    }
    return { success, failed };
  }
}

export const mediaService = new MediaServiceImpl();
export { mediaService as mediaServiceInstance };