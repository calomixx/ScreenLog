/** Plataformas de streaming soportadas — única fuente de verdad. */
export const PLATFORM_OPTIONS = [
  'Netflix',
  'Max (HBO)',
  'Prime Video',
  'Disney+',
  'Apple TV+',
  'Crunchyroll',
  'Filmin',
  'MUBI',
  'SkyShowtime',
  'Paramount+',
  'Rakuten TV',
  'YouTube Movies',
  'Google Play',
  'Cine',
  'Otra',
] as const;

export type PlatformOption = (typeof PLATFORM_OPTIONS)[number];

/** Para formularios: incluye "Otra" al final. */
export const PLATFORM_OPTIONS_WITH_OTHER = [...PLATFORM_OPTIONS] as const;
