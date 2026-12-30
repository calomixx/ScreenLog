import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  setDoc,
  deleteDoc,
  collection,
  query,
  where,
  limit,
  onSnapshot,
  writeBatch,
  serverTimestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import type { MediaItem, UserProfile } from '../types';

// Firebase config from Vite env vars (set at build time)
const firebaseConfig = {
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'screeamlog',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:902900722838:web:aee7c230037efe643466b7',
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyAZgINMqvi9CETXyIBznGic1QfTyLB44ec',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'screeamlog.firebaseapp.com',
  firestoreDatabaseId: import.meta.env.VITE_FIREBASE_DATABASE_ID || 'ai-studio-screenlogclasifi-9e808bfd-5bc7-44a8-ab49-74fba977ae4a',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'screeamlog.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '902900722838',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-BNC0EBKEEY',
  oAuthClientId: import.meta.env.VITE_FIREBASE_OAUTH_CLIENT_ID || '902900722838-0oscbu813j94k9v19vd1qtmll6l5l0m9.apps.googleusercontent.com',
  recaptchaSiteKey: import.meta.env.VITE_FIREBASE_RECAPTCHA_SITE_KEY || '',
};

const app = initializeApp(firebaseConfig);
export const db =
  firebaseConfig.firestoreDatabaseId && firebaseConfig.firestoreDatabaseId !== '(default)'
    ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
    : getFirestore(app);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map(provider => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Blueprint validation constants (mirrored from firebase-blueprint.json)
export const BLUEPRINT_LIMITS = {
  ID_REGEX: /^[a-zA-Z0-9_\-]+$/,
  ID_MAX_LEN: 128,
  NAME_MAX_LEN: 80,
  USERNAME_MAX_LEN: 40,
  AVATAR_MAX_LEN: 1000,
  BIO_MAX_LEN: 500,
  CITY_MAX_LEN: 120,
  EMAIL_MAX_LEN: 254,
  COMMENT_MAX_LEN: 2000,
  TITLE_MAX_LEN: 200,
  DIRECTOR_MAX_LEN: 120,
  SYNOPSIS_MAX_LEN: 2000,
  DURATION_MAX_LEN: 60,
  PLATFORM_MAX_LEN: 80,
  MAX_ARRAY_ITEMS: 10,
  GENRE_MAX_LEN: 40,
} as const;

export function sanitizeFirestoreId(raw: string): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_\-]/g, '_')
    .slice(0, BLUEPRINT_LIMITS.ID_MAX_LEN);
  return cleaned || 'item_default';
}

function clampString(val: unknown, maxLen: number, fallback = ''): string {
  const str = typeof val === 'string' ? val.trim() : '';
  if (!str) return fallback;
  return str.slice(0, maxLen);
}

// Validate connection to Firestore on boot
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export function doesFirebaseUserMatchAccount(
  fbUser: FirebaseUser | null | undefined,
  appUser?: { id?: string; email?: string; firebaseUid?: string | null } | null
): boolean {
  if (!fbUser?.uid || !appUser) return false;
  if (appUser.firebaseUid && appUser.firebaseUid === fbUser.uid) return true;
  if (appUser.id && appUser.id === fbUser.uid) return true;
  const fbEmail = String(fbUser.email || '')
    .trim()
    .toLowerCase();
  const appEmail = String(appUser.email || '')
    .trim()
    .toLowerCase();
  if (fbEmail && appEmail) {
    return fbEmail === appEmail;
  }
  return false;
}

/**
 * Atomically syncs the authenticated Firebase user's public profile and isolated private PII.
 */
const profileSyncChains = new Map<string, Promise<void>>();

export async function syncFirebaseUserProfile(
  fbUser: FirebaseUser,
  overrides?: Partial<UserProfile>
): Promise<void> {
  if (!fbUser?.uid) return;
  const uid = sanitizeFirestoreId(fbUser.uid);
  if (!BLUEPRINT_LIMITS.ID_REGEX.test(uid)) return;

  // Al registrarse, la app lanza dos sincronizaciones a la vez (la del registro
  // y la que dispara Firebase al abrir la sesión). Las dos creaban
  // `private/info` con `createdAt` distinto: la segunda llegaba como update y
  // las reglas la rechazaban ("Missing or insufficient permissions").
  // Se encadenan por usuario para que nunca se pisen.
  const previous = profileSyncChains.get(uid) ?? Promise.resolve();
  const current = previous
    .catch(() => undefined)
    .then(() => syncFirebaseUserProfileNow(fbUser, overrides));
  profileSyncChains.set(
    uid,
    current.catch(() => undefined)
  );
  return current;
}

async function syncFirebaseUserProfileNow(
  fbUser: FirebaseUser,
  overrides?: Partial<UserProfile>
): Promise<void> {
  const uid = sanitizeFirestoreId(fbUser.uid);

  const publicPath = `users_public/${uid}`;
  const privatePath = `users/${uid}/private/info`;

  const displayName = clampString(
    overrides?.name || fbUser.displayName || fbUser.email?.split('@')[0] || 'Cinéfilo',
    BLUEPRINT_LIMITS.NAME_MAX_LEN,
    'Cinéfilo'
  );
  const rawUsername = overrides?.username || displayName.toLowerCase().replace(/[^a-z0-9._-]/g, '');
  const username = clampString(
    rawUsername || 'usuario',
    BLUEPRINT_LIMITS.USERNAME_MAX_LEN,
    'usuario'
  );
  const rawAvatar =
    overrides?.avatar ||
    fbUser.photoURL ||
    'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80';
  const avatar = rawAvatar.startsWith('data:')
    ? 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80'
    : clampString(
        rawAvatar,
        BLUEPRINT_LIMITS.AVATAR_MAX_LEN,
        'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80'
      );
  const bio = clampString(overrides?.bio ?? '', BLUEPRINT_LIMITS.BIO_MAX_LEN, '');
  const city = clampString(overrides?.city ?? '', BLUEPRINT_LIMITS.CITY_MAX_LEN, '');
  const favoriteGenres = Array.isArray(overrides?.favoriteGenres)
    ? overrides!.favoriteGenres
        .filter((g): g is string => typeof g === 'string' && g.trim().length > 0)
        .map(g => g.trim().slice(0, BLUEPRINT_LIMITS.GENRE_MAX_LEN))
        .slice(0, BLUEPRINT_LIMITS.MAX_ARRAY_ITEMS)
    : ['Ciencia Ficción', 'Drama'];

  try {
    const publicRef = doc(db, 'users_public', uid);
    await setDoc(
      publicRef,
      {
        userId: uid,
        name: displayName,
        username,
        avatar,
        bio,
        city,
        favoriteGenres,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, publicPath);
  }

  try {
    const privateRef = doc(db, 'users', uid, 'private', 'info');
    let existingPrivateSnap;
    try {
      existingPrivateSnap = await getDoc(privateRef);
    } catch {
      existingPrivateSnap = null;
    }

    const email = clampString(
      overrides?.email || fbUser.email || 'user@takevault.app',
      BLUEPRINT_LIMITS.EMAIL_MAX_LEN,
      'user@takevault.app'
    );

    if (existingPrivateSnap && existingPrivateSnap.exists()) {
      // No tocar role ni blocked desde el cliente normal (las reglas prohíben
      // que un usuario no admin modifique role/blocked en affectedKeys).
      await setDoc(
        privateRef,
        {
          userId: uid,
          email,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } else {
      await setDoc(privateRef, {
        userId: uid,
        email,
        role: 'user',
        blocked: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, privatePath);
  }
}

/**
 * Publishes a community review to Firestore.
 */
export async function publishCommunityReviewToFirestore(params: {
  id: string;
  mediaId: string;
  author: string;
  avatar: string;
  rating: number;
  comment: string;
}): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser?.uid) return;

  const uid = sanitizeFirestoreId(fbUser.uid);
  const reviewId = sanitizeFirestoreId(params.id);
  const mediaId = sanitizeFirestoreId(params.mediaId);
  const path = `community_reviews/${reviewId}`;

  const author = clampString(
    params.author || fbUser.displayName || 'Cinéfilo',
    BLUEPRINT_LIMITS.NAME_MAX_LEN,
    'Cinéfilo'
  );
  const rawAvatar =
    params.avatar ||
    fbUser.photoURL ||
    'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80';
  const avatar = rawAvatar.startsWith('data:')
    ? 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80'
    : clampString(
        rawAvatar,
        BLUEPRINT_LIMITS.AVATAR_MAX_LEN,
        'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80'
      );
  const rating = Math.max(1, Math.min(5, Math.round(Number(params.rating) || 5)));
  const comment = clampString(
    params.comment,
    BLUEPRINT_LIMITS.COMMENT_MAX_LEN,
    'Excelente producción.'
  );

  try {
    // Las reglas exigen perfil público para publicar reseñas.
    const profileSnap = await getDoc(doc(db, 'users_public', uid));
    if (!profileSnap.exists()) {
      await syncFirebaseUserProfile(fbUser);
    }
    await setDoc(doc(db, 'community_reviews', reviewId), {
      userId: uid,
      mediaId,
      author,
      avatar,
      rating,
      comment,
      likes: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/**
 * Reseñas guardadas en Firestore. El JSON del servidor puede desaparecer al
 * reiniciar el contenedor; esto evita que una reseña publicada se pierda.
 */
export async function loadCommunityReviewsFromFirestore(): Promise<
  Array<{
    id: string;
    mediaId: string;
    author: string;
    avatar: string;
    rating: number;
    comment: string;
    date: string;
    likes: number;
  }>
> {
  try {
    const snapshot = await getDocs(
      query(collection(db, 'community_reviews'), where('rating', '>=', 1), where('rating', '<=', 5))
    );
    return snapshot.docs.map(item => {
      const data = item.data();
      const timestamp = data.createdAt as { toDate?: () => Date } | undefined;
      const createdAt = timestamp?.toDate ? timestamp.toDate().toISOString() : '';
      return {
        id: item.id,
        mediaId: String(data.mediaId || ''),
        author: String(data.author || 'Invitado Cinéfilo'),
        avatar: String(data.avatar || ''),
        rating: Number(data.rating) || 0,
        comment: String(data.comment || ''),
        date: createdAt,
        likes: Number(data.likes) || 0,
      };
    });
  } catch (error) {
    console.warn('No se pudieron leer las reseñas de Firestore:', error);
    return [];
  }
}

/**
 * Saves or updates a custom/curated catalog media item in Firestore.
 */
export async function saveCatalogMediaToFirestore(
  item: MediaItem,
  options?: { onlyIfMissing?: boolean }
): Promise<boolean> {
  const fbUser = auth.currentUser;
  if (!fbUser?.uid) {
    return false;
  }

  const uid = sanitizeFirestoreId(fbUser.uid);
  const mediaId = sanitizeFirestoreId(item.id);
  const path = `catalog_media/${mediaId}`;

  const title = clampString(item.title, BLUEPRINT_LIMITS.TITLE_MAX_LEN, 'Sin título');
  const type = ['pelicula', 'serie', 'anime', 'documental', 'novela'].includes(item.type)
    ? item.type
    : 'pelicula';
  const year = Math.max(
    1888,
    Math.min(2100, Math.round(Number(item.year) || new Date().getFullYear()))
  );
  const director = clampString(item.director, BLUEPRINT_LIMITS.DIRECTOR_MAX_LEN, 'Desconocido');
  const synopsis = clampString(
    item.synopsis,
    BLUEPRINT_LIMITS.SYNOPSIS_MAX_LEN,
    'Sin sinopsis disponible.'
  );
  const posterUrl = item.posterUrl?.startsWith('data:')
    ? 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=500&q=80'
    : clampString(
        item.posterUrl,
        BLUEPRINT_LIMITS.AVATAR_MAX_LEN,
        'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=500&q=80'
      );
  const backdropUrl = item.backdropUrl?.startsWith('data:')
    ? posterUrl
    : clampString(item.backdropUrl || posterUrl, BLUEPRINT_LIMITS.AVATAR_MAX_LEN, posterUrl);
  const duration = clampString(item.duration, BLUEPRINT_LIMITS.DURATION_MAX_LEN, '2h 00m');
  const defaultPlatform = clampString(
    item.defaultPlatform,
    BLUEPRINT_LIMITS.PLATFORM_MAX_LEN,
    'Cine / Sala'
  );
  const genres =
    Array.isArray(item.genres) && item.genres.length > 0
      ? item.genres
          .filter((g): g is string => typeof g === 'string' && g.trim().length > 0)
          .map(g => g.trim().slice(0, BLUEPRINT_LIMITS.GENRE_MAX_LEN))
          .slice(0, BLUEPRINT_LIMITS.MAX_ARRAY_ITEMS)
      : ['Drama'];

  const cast = Array.isArray(item.cast)
    ? item.cast
        .filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
        .map(c => c.trim().slice(0, 80))
        .slice(0, 15)
    : [];

  const trailerYoutubeId = clampString(item.trailerYoutubeId || '', 120, '');

  const payload: Record<string, unknown> = {
    title,
    type,
    year,
    director,
    synopsis,
    posterUrl,
    backdropUrl,
    duration,
    defaultPlatform,
    genres,
    cast,
    trailerYoutubeId,
    communityRating: Math.max(0, Math.min(10, Number(item.communityRating) || 0)),
    communityVotesCount: Math.max(
      0,
      Math.min(1000000, Math.round(Number(item.communityVotesCount) || 0))
    ),
    addedToListCount: Math.max(
      0,
      Math.min(1000000, Math.round(Number(item.addedToListCount) || 0))
    ),
    isFeatured: Boolean(item.isFeatured),
    isTrending: Boolean(item.isTrending),
    isTopClassified: Boolean(item.isTopClassified),
    isCustomUserCreated: Boolean(item.isCustomUserCreated),
    updatedAt: serverTimestamp(),
  };

  try {
    const mediaRef = doc(db, 'catalog_media', mediaId);
    const snap = await getDoc(mediaRef);
    if (snap.exists()) {
      if (options?.onlyIfMissing) {
        return true;
      }
      const existing = snap.data();
      payload.authorId = existing.authorId || uid;
      payload.createdAt = existing.createdAt;
      await setDoc(mediaRef, payload, { merge: true });
    } else {
      const publicProfileSnap = await getDoc(doc(db, 'users_public', uid));
      if (!publicProfileSnap.exists()) {
        await syncFirebaseUserProfile(fbUser);
      }
      payload.authorId = uid;
      payload.createdAt = serverTimestamp();
      await setDoc(mediaRef, payload);
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Seeds a list of media items into Firestore catalog_media collection.
 */
export async function seedCatalogToFirestore(
  items: MediaItem[]
): Promise<{ success: number; failed: number }> {
  const fbUser = auth.currentUser;
  if (!fbUser?.uid) {
    throw new Error('Inicia sesión para sincronizar el catálogo con Firestore.');
  }

  let success = 0;
  let failed = 0;
  for (const item of items) {
    try {
      const saved = await saveCatalogMediaToFirestore(item);
      if (saved) success++;
      else failed++;
    } catch (err) {
      console.warn('Failed to seed item to Firestore:', item.title, err);
      failed++;
    }
  }
  return { success, failed };
}

/**
 * Deletes a catalog item from Firestore.
 */
export async function deleteCatalogMediaFromFirestore(mediaId: string): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser?.uid) return;

  const safeId = sanitizeFirestoreId(mediaId);
  const path = `catalog_media/${safeId}`;
  try {
    await deleteDoc(doc(db, 'catalog_media', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Subscribes to the shared cloud catalog in real-time.
 * Anyone can read (valid year between 1888 and 2100).
 */
export function subscribeToCatalogMedia(onMediaList: (items: MediaItem[]) => void): Unsubscribe {
  const collRef = collection(db, 'catalog_media');
  let fallbackUnsub: Unsubscribe | null = null;

  const handleSnap = (snapshot: any) => {
    const items: MediaItem[] = [];
    snapshot.forEach((docSnap: any) => {
      const d = docSnap.data();
      if (d && d.title) {
        items.push({
          id: docSnap.id,
          title: d.title,
          originalTitle: d.originalTitle || d.title,
          type: d.type || 'pelicula',
          year: Number(d.year) || new Date().getFullYear(),
          genres: Array.isArray(d.genres) && d.genres.length > 0 ? d.genres : ['Drama'],
          director: d.director || 'Desconocido',
          cast: Array.isArray(d.cast) ? d.cast : [],
          synopsis: d.synopsis || '',
          duration: d.duration || '2h 00m',
          posterUrl: d.posterUrl || '',
          backdropUrl: d.backdropUrl || d.posterUrl || '',
          trailerYoutubeId: d.trailerUrl || d.trailerYoutubeId || '',
          defaultPlatform: d.defaultPlatform || 'Cine / Sala',
          streamingPlatforms: Array.isArray(d.streamingPlatforms)
            ? d.streamingPlatforms
            : [d.defaultPlatform || 'Cine'],
          communityRating: Number(d.communityRating ?? d.rating) || 0,
          communityVotesCount: Number(d.communityVotesCount ?? d.ratingCount) || 0,
          addedToListCount: Number(d.addedToListCount) || 0,
          isFeatured: Boolean(d.isFeatured),
          isTrending: Boolean(d.isTrending),
          isTopClassified: Boolean(d.isTopClassified),
          createdByUserId: typeof d.authorId === 'string' ? d.authorId : undefined,
          createdAt: d.createdAt?.toDate
            ? d.createdAt.toDate().toISOString().slice(0, 10)
            : typeof d.createdAt === 'string'
              ? d.createdAt
              : new Date().toISOString().slice(0, 10),
          comments: [],
          detailedVotes: {
            script: 0,
            acting: 0,
            soundtrack: 0,
            visuals: 0,
            direction: 0,
            totalVotes: 0,
            ratingDistribution: {},
          },
          isCustomUserCreated: true,
        } as MediaItem);
      }
    });
    onMediaList(items);
  };

  const primaryUnsub = onSnapshot(collRef, handleSnap, err => {
    console.warn(
      'Firestore direct query subscription failed, trying filtered query:',
      err?.message
    );
    try {
      const q = query(collRef, where('year', '>=', 1888), where('year', '<=', 2100));
      fallbackUnsub = onSnapshot(q, handleSnap, fallbackErr => {
        console.warn('Firestore fallback subscription error:', fallbackErr?.message);
      });
    } catch (e) {
      console.warn('Could not attach fallback Firestore subscription:', e);
    }
  });

  return () => {
    primaryUnsub();
    if (fallbackUnsub) fallbackUnsub();
  };
}

/**
 * Quick diagnostic ping to verify live connectivity to Firestore.
 */
export async function pingFirestore(): Promise<{
  ok: boolean;
  latencyMs: number;
  message: string;
  docCount: number;
}> {
  const start = Date.now();
  try {
    // Lectura mínima y compatible con las reglas de `catalog_media`.
    const snap = await getDocs(
      query(
        collection(db, 'catalog_media'),
        where('year', '>=', 1888),
        where('year', '<=', 2100),
        limit(25)
      )
    );
    const latency = Date.now() - start;
    return {
      ok: true,
      latencyMs: latency,
      message: 'Conectado a Firebase Firestore en tiempo real.',
      docCount: snap.size,
    };
  } catch (err: any) {
    const latency = Date.now() - start;
    return {
      ok: false,
      latencyMs: latency,
      message: err?.message || 'Error al conectar con Firestore.',
      docCount: 0,
    };
  }
}

export { signInWithPopup, signOut, onAuthStateChanged };
export type { FirebaseUser };
