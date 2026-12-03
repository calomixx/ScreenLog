import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  Timestamp,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import { clampString, sanitizeFirestoreId } from './schema';

/**
 * Sistema de cumpleaños.
 *
 * Documentos:
 * - users/{uid}                       birthDate, birthdayPublic, birthdayTimezone
 * - users_public/{uid}                birthdayDay, birthdayMonth (solo si es público)
 * - users/{uid}/birthdays/{year}      regalo anual (marco + fondo + postal)
 * - birthday_wall/{YYYY-MM-DD}/messages/{fromUid}_{toUid}  felicitaciones del día
 */

export const BIRTHDAY_GIFT = {
  id: 'fiesta_cinefila',
  title: 'Pack Fiesta Cinéfila',
  description:
    'Marco de avatar y fondo festivo durante 30 días, además de tu postal de cumpleaños descargable.',
  frameDays: 30,
} as const;

export const BIRTHDAY_LIMITS = {
  DATE_LEN: 10,
  MESSAGE_MAX_LEN: 300,
  NAME_MAX_LEN: 80,
  AVATAR_MAX_LEN: 1000,
  TIMEZONE_MAX_LEN: 64,
} as const;

export interface BirthdaySettings {
  /** `YYYY-MM-DD` o `MM-DD` cuando el año es privado. */
  birthDate: string;
  isPublic: boolean;
  timezone: string;
}

export interface BirthdayGiftState {
  uid: string;
  year: number;
  giftId: string;
  seenAt: Timestamp | null;
  claimedAt: Timestamp | null;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface BirthdayPerson {
  uid: string;
  name: string;
  username: string;
  avatar: string;
  month: number;
  day: number;
}

export interface BirthdayMessage {
  id: string;
  fromUid: string;
  fromName: string;
  fromAvatar: string;
  toUid: string;
  message: string;
  createdAt: Timestamp | null;
}

const DATE_REGEX = /^(?:\d{4}-)?\d{2}-\d{2}$/;

function currentUid(): string | null {
  const uid = auth.currentUser?.uid;
  return uid ? sanitizeFirestoreId(uid) : null;
}

function userRef(uid: string) {
  return doc(db, 'users', uid);
}

function publicRef(uid: string) {
  return doc(db, 'users_public', uid);
}

function giftRef(uid: string, year: number) {
  return doc(db, 'users', uid, 'birthdays', String(year));
}

export function birthdayYear(now = new Date()): number {
  return now.getFullYear();
}

/** UID real de Firebase Auth (no el id interno del servidor). */
export function currentAuthUid(): string | null {
  return currentUid();
}

export function dateKey(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

/** Devuelve mes/día de una fecha `YYYY-MM-DD` o `MM-DD`. */
export function parseBirthday(birthDate: string): { month: number; day: number } | null {
  const value = String(birthDate || '').trim();
  if (!DATE_REGEX.test(value)) return null;
  const tail = value.slice(-5);
  const month = Number(tail.slice(0, 2));
  const day = Number(tail.slice(3, 5));
  if (!Number.isInteger(month) || !Number.isInteger(day)) return null;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { month, day };
}

export function isValidBirthDate(value: string): boolean {
  return Boolean(parseBirthday(value));
}

/** `true` solo el día del cumpleaños (hora local del dispositivo). */
export function isBirthdayToday(settings: BirthdaySettings | null, now = new Date()): boolean {
  if (!settings) return false;
  const parsed = parseBirthday(settings.birthDate);
  if (!parsed) return false;
  return parsed.month === now.getMonth() + 1 && parsed.day === now.getDate();
}

/**
 * El marco festivo dura 30 días desde el cumpleaños. Se calcula con la
 * ocurrencia más reciente (incluida la del año anterior si aún no llega).
 */
export function isBirthdayFrameActive(
  settings: BirthdaySettings | null,
  now = new Date(),
): boolean {
  if (!settings) return false;
  const parsed = parseBirthday(settings.birthDate);
  if (!parsed) return false;

  const candidates = [now.getFullYear(), now.getFullYear() - 1].map(
    (year) => new Date(year, parsed.month - 1, parsed.day),
  );
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  for (const date of candidates) {
    const diffDays = Math.floor((today.getTime() - date.getTime()) / 86_400_000);
    if (diffDays >= 0 && diffDays < BIRTHDAY_GIFT.frameDays) return true;
  }
  return false;
}

export function deviceTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export function normalizeBirthdaySettings(raw: Record<string, unknown> | undefined): BirthdaySettings {
  const birthDate = clampString(raw?.birthDate, BIRTHDAY_LIMITS.DATE_LEN);
  return {
    birthDate: isValidBirthDate(birthDate) ? birthDate : '',
    isPublic: Boolean(raw?.birthdayPublic),
    timezone: clampString(raw?.birthdayTimezone, BIRTHDAY_LIMITS.TIMEZONE_MAX_LEN) || deviceTimezone(),
  };
}

export async function getBirthdaySettings(): Promise<BirthdaySettings | null> {
  const uid = currentUid();
  if (!uid) return null;
  try {
    const snap = await getDoc(userRef(uid));
    if (!snap.exists()) return null;
    const settings = normalizeBirthdaySettings(snap.data() as Record<string, unknown>);
    return settings.birthDate ? settings : null;
  } catch (error) {
    console.warn('No se pudo leer el cumpleaños:', error);
    return null;
  }
}

/**
 * Guarda (o borra, con birthDate vacío) la fecha de cumpleaños.
 * El año es opcional: en la interfaz se usa `--MM-DD`.
 */
export async function saveBirthdaySettings(input: {
  birthDate: string;
  isPublic: boolean;
  timezone?: string;
}): Promise<{ ok: boolean; message?: string }> {
  const uid = currentUid();
  if (!uid) return { ok: false, message: 'Inicia sesión para guardar tu cumpleaños.' };

  const birthDate = String(input.birthDate || '').trim();
  if (birthDate && !isValidBirthDate(birthDate)) {
    return { ok: false, message: 'La fecha de cumpleaños no es válida.' };
  }
  const timezone =
    clampString(input.timezone, BIRTHDAY_LIMITS.TIMEZONE_MAX_LEN) || deviceTimezone();
  const parsed = parseBirthday(birthDate);
  const isPublic = Boolean(input.isPublic) && Boolean(parsed);

  try {
    await setDoc(
      userRef(uid),
      birthDate
        ? {
            birthDate,
            birthdayPublic: isPublic,
            birthdayTimezone: timezone,
            updatedAt: serverTimestamp(),
          }
        : {
            birthDate: deleteField(),
            birthdayPublic: deleteField(),
            birthdayTimezone: deleteField(),
            updatedAt: serverTimestamp(),
          },
      { merge: true },
    );

    await setDoc(
      publicRef(uid),
      parsed && isPublic
        ? {
            birthdayMonth: parsed.month,
            birthdayDay: parsed.day,
            updatedAt: serverTimestamp(),
          }
        : {
            birthdayMonth: deleteField(),
            birthdayDay: deleteField(),
            updatedAt: serverTimestamp(),
          },
      { merge: true },
    );

    return { ok: true };
  } catch (error) {
    console.warn('No se pudo guardar el cumpleaños:', error);
    return { ok: false, message: 'No se pudo guardar el cumpleaños en Firebase.' };
  }
}

export async function ensureBirthdayGift(year = birthdayYear()): Promise<BirthdayGiftState | null> {
  const uid = currentUid();
  if (!uid) return null;
  const ref = giftRef(uid, year);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as Record<string, unknown>;
      return {
        uid,
        year,
        giftId: clampString(data.giftId, 60) || BIRTHDAY_GIFT.id,
        seenAt: (data.seenAt as Timestamp) ?? null,
        claimedAt: (data.claimedAt as Timestamp) ?? null,
        createdAt: (data.createdAt as Timestamp) ?? null,
        updatedAt: (data.updatedAt as Timestamp) ?? null,
      };
    }

    await setDoc(ref, {
      uid,
      year,
      giftId: BIRTHDAY_GIFT.id,
      seenAt: null,
      claimedAt: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return await ensureBirthdayGift(year);
  } catch (error) {
    console.warn('No se pudo preparar el regalo de cumpleaños:', error);
    return null;
  }
}

export async function markBirthdayGiftSeen(year = birthdayYear()): Promise<void> {
  const uid = currentUid();
  if (!uid) return;
  try {
    await setDoc(
      giftRef(uid, year),
      { seenAt: serverTimestamp(), updatedAt: serverTimestamp() },
      { merge: true },
    );
  } catch (error) {
    console.warn('No se pudo marcar el regalo como visto:', error);
  }
}

export async function claimBirthdayGift(year = birthdayYear()): Promise<boolean> {
  const uid = currentUid();
  if (!uid) return false;
  try {
    await setDoc(
      giftRef(uid, year),
      { claimedAt: serverTimestamp(), seenAt: serverTimestamp(), updatedAt: serverTimestamp() },
      { merge: true },
    );
    return true;
  } catch (error) {
    console.warn('No se pudo reclamar el regalo:', error);
    return false;
  }
}

/** Personas que hoy cumplen años y aceptaron aparecer en el muro. */
export async function listTodayBirthdayPeople(
  now = new Date(),
): Promise<BirthdayPerson[]> {
  const uid = currentUid();
  if (!uid) return [];
  try {
    const snapshot = await getDocs(collection(db, 'users_public'));
    const month = now.getMonth() + 1;
    const day = now.getDate();
    const people: BirthdayPerson[] = [];
    snapshot.forEach((docSnap) => {
      const data = docSnap.data() as Record<string, unknown>;
      if (Number(data.birthdayMonth) !== month || Number(data.birthdayDay) !== day) return;
      people.push({
        uid: docSnap.id,
        name: clampString(data.name, BIRTHDAY_LIMITS.NAME_MAX_LEN) || 'Cinéfilo',
        username: clampString(data.username, 40),
        avatar: clampString(data.avatar, BIRTHDAY_LIMITS.AVATAR_MAX_LEN),
        month,
        day,
      });
    });
    return people.sort((a, b) => a.name.localeCompare(b.name));
  } catch (error) {
    console.warn('No se pudo cargar el muro de cumpleaños:', error);
    return [];
  }
}

export async function listBirthdayMessages(
  key = dateKey(),
): Promise<BirthdayMessage[]> {
  try {
    const snapshot = await getDocs(collection(db, 'birthday_wall', key, 'messages'));
    return snapshot.docs.map((docSnap) => {
      const data = docSnap.data() as Record<string, unknown>;
      return {
        id: docSnap.id,
        fromUid: clampString(data.fromUid, 128),
        fromName: clampString(data.fromName, BIRTHDAY_LIMITS.NAME_MAX_LEN) || 'Cinéfilo',
        fromAvatar: clampString(data.fromAvatar, BIRTHDAY_LIMITS.AVATAR_MAX_LEN),
        toUid: clampString(data.toUid, 128),
        message: clampString(data.message, BIRTHDAY_LIMITS.MESSAGE_MAX_LEN),
        createdAt: (data.createdAt as Timestamp) ?? null,
      };
    });
  } catch (error) {
    console.warn('No se pudieron leer las felicitaciones:', error);
    return [];
  }
}

export async function sendBirthdayGreeting(
  toUid: string,
  message: string,
  sender?: { name?: string; avatar?: string },
): Promise<{ ok: boolean; message?: string }> {
  const uid = currentUid();
  if (!uid) return { ok: false, message: 'Inicia sesión para felicitar.' };
  const target = sanitizeFirestoreId(toUid);
  const clean = clampString(message, BIRTHDAY_LIMITS.MESSAGE_MAX_LEN);
  if (!target || !clean) return { ok: false, message: 'Escribe una felicitación.' };
  if (target === uid) return { ok: false, message: 'No puedes felicitarte a ti mismo.' };

  try {
    await setDoc(doc(db, 'birthday_wall', dateKey(), 'messages', `${uid}_${target}`), {
      fromUid: uid,
      fromName: clampString(sender?.name, BIRTHDAY_LIMITS.NAME_MAX_LEN) || 'Cinéfilo',
      fromAvatar: clampString(sender?.avatar, BIRTHDAY_LIMITS.AVATAR_MAX_LEN),
      toUid: target,
      message: clean,
      createdAt: serverTimestamp(),
    });
    return { ok: true };
  } catch (error) {
    console.warn('No se pudo enviar la felicitación:', error);
    return { ok: false, message: 'No se pudo enviar la felicitación.' };
  }
}

export async function deleteBirthdayGreeting(messageId: string): Promise<boolean> {
  const uid = currentUid();
  if (!uid || !messageId) return false;
  try {
    await deleteDoc(doc(db, 'birthday_wall', dateKey(), 'messages', messageId));
    return true;
  } catch (error) {
    console.warn('No se pudo borrar la felicitación:', error);
    return false;
  }
}

/** Clave local para no repetir el overlay si Firestore tarda o falla. */
export function localSeenKey(year = birthdayYear()): string {
  const uid = currentUid() || 'anon';
  return `screenlog_birthday_seen_${uid}_${year}`;
}

export function wasBirthdaySeenLocally(year = birthdayYear()): boolean {
  try {
    return localStorage.getItem(localSeenKey(year)) === '1';
  } catch {
    return false;
  }
}

export function markBirthdaySeenLocally(year = birthdayYear()): void {
  try {
    localStorage.setItem(localSeenKey(year), '1');
  } catch {
    // Sin almacenamiento local: el estado de Firestore sigue siendo la fuente.
  }
}
