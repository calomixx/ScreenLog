import { describe, it, expect } from 'vitest';
import { computeCinephileStats, LEVELS } from './cinephileRanks';
import type { MediaItem, UserReview } from '../types';

function makeMedia(overrides: Partial<MediaItem> = {}): MediaItem {
  return {
    id: 'm1',
    title: 'Test',
    originalTitle: 'Test',
    type: 'pelicula',
    year: 2024,
    genres: ['Drama'],
    director: 'Director',
    cast: [],
    synopsis: 'Sinopsis',
    duration: '2h',
    posterUrl: '',
    backdropUrl: '',
    trailerYoutubeId: '',
    defaultPlatform: 'Netflix',
    streamingPlatforms: [],
    communityRating: 4,
    communityVotesCount: 10,
    addedToListCount: 5,
    detailedVotes: { script: 0, acting: 0, soundtrack: 0, visuals: 0, direction: 0, totalVotes: 0, ratingDistribution: {} },
    comments: [],
    isFeatured: false,
    isTrending: false,
    isTopClassified: false,
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

function makeReview(overrides: Partial<UserReview> = {}): UserReview {
  return {
    mediaId: 'm1',
    status: 'pendiente',
    stars: 3,
    year: 2024,
    genres: ['Drama'],
    evaluation: 'Buena (7/10)',
    critique: '',
    director: 'Director',
    watchedDate: '',
    platform: 'Netflix',
    wouldRewatch: 'quizas',
    favoriteMoment: '',
    scriptRating: 5,
    actingRating: 5,
    directionRating: 5,
    soundtrackRating: 5,
    cinematographyRating: 5,
    pacingRating: 5,
    emotionalImpact: 5,
    shortVerdict: '',
    favoriteCharacter: '',
    quote: '',
    recommendation: 'quizas',
    moodRecommendation: '',
    tags: [],
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

function makeEntry(mediaOverrides = {}, reviewOverrides = {}) {
  return { media: makeMedia(mediaOverrides), review: makeReview(reviewOverrides) };
}

describe('Cinephile Ranks — computeCinephileStats', () => {
  it('lista vacía → nivel 1, 0 XP, badges bloqueadas', () => {
    const stats = computeCinephileStats([], []);
    expect(stats.xp).toBe(0);
    expect(stats.level.level).toBe(1);
    expect(stats.level.title).toBe('Espectador Curioso');
    expect(stats.nextLevelTitle).toContain('Cinéfilo Nocturno');
    expect(stats.levelProgressPct).toBe(0);
    expect(stats.xpToNextLevel).toBe(120);
    expect(stats.unlockedCount).toBe(0);
    stats.badges.forEach((b) => expect(b.unlocked).toBe(false));
  });

  it('1 película en lista → desbloquea "Primera Función", +25 XP', () => {
    const stats = computeCinephileStats([makeEntry()], []);
    expect(stats.xp).toBe(25);
    expect(stats.level.level).toBe(1);
    const badge = stats.badges.find((b) => b.id === 'primera_funcion');
    expect(badge?.unlocked).toBe(true);
    expect(badge?.progress).toBe(1);
  });

  it('3 terminadas → desbloquea "Maratonista", XP = 3*25 + 3*50 + 1*15 = 240', () => {
    const entries = [
      makeEntry({}, { status: 'terminada' }),
      makeEntry({}, { status: 'terminada' }),
      makeEntry({}, { status: 'terminada' }),
    ];
    const stats = computeCinephileStats(entries, []);
    expect(stats.xp).toBe(240);
    expect(stats.level.level).toBe(2); // 120 <= 240 < 300
    expect(stats.level.title).toBe('Cinéfilo Nocturno');
    const badge = stats.badges.find((b) => b.id === 'maratonista');
    expect(badge?.unlocked).toBe(true);
    expect(badge?.progress).toBe(3);
  });

  it('2 críticas → desbloquea "Pluma de Oro"', () => {
    const entries = [
      makeEntry({}, { critique: 'Esta película es increíble y me gustó mucho.' }),
      makeEntry({}, { favoriteMoment: 'El final emotivo' }),
    ];
    const stats = computeCinephileStats(entries, []);
    const badge = stats.badges.find((b) => b.id === 'pluma_de_oro');
    expect(badge?.unlocked).toBe(true);
  });

  it('crítica < 12 chars y momento < 6 chars NO cuenta', () => {
    const entries = [
      makeEntry({}, { critique: 'Corto' }),
      makeEntry({}, { favoriteMoment: 'Fin' }),
    ];
    const stats = computeCinephileStats(entries, []);
    const badge = stats.badges.find((b) => b.id === 'pluma_de_oro');
    expect(badge?.unlocked).toBe(false);
    expect(badge?.progress).toBe(0);
  });

  it('4 géneros únicos en terminadas → desbloquea "Paladar Ecléctico"', () => {
    const entries = [
      makeEntry({ genres: ['Drama'] }, { status: 'terminada' }),
      makeEntry({ genres: ['Ciencia Ficción'] }, { status: 'terminada' }),
      makeEntry({ genres: ['Comedia'] }, { status: 'terminada' }),
      makeEntry({ genres: ['Terror'] }, { status: 'terminada' }),
    ];
    const stats = computeCinephileStats(entries, []);
    const badge = stats.badges.find((b) => b.id === 'explorador_generos');
    expect(badge?.unlocked).toBe(true);
    expect(badge?.progress).toBe(4);
  });

  it('5 estrellas en 5 obras → badge "Cinco Estrellas"', () => {
    const entries = Array.from({ length: 5 }, () =>
      makeEntry({}, { status: 'terminada', stars: 5 })
    );
    const stats = computeCinephileStats(entries, []);
    const badge = stats.badges.find((b) => b.id === 'obra_maestra');
    expect(badge?.unlocked).toBe(true);
  });

  it('media creada por usuario cuenta para "Curador" (máx 10)', () => {
    const customMedia = Array.from({ length: 12 }, (_, i) =>
      makeMedia({ id: `m${i}`, isCustomUserCreated: true })
    );
    // 5 entries en lista, 12 custom media (máx 10 cuentan para XP)
    const entries = [
      ...Array.from({ length: 5 }, (_, i) =>
        makeEntry({ id: `m${i}` }, { status: 'terminada' })
      ),
    ];
    const stats = computeCinephileStats(entries, customMedia);
    // totalInList=5 → 125, finished=5 → 250, uniqueGenres=1 → 15, customAdded=10 → 200
    expect(stats.xp).toBe(590);
    const badge = stats.badges.find((b) => b.id === 'curador_cine');
    expect(badge?.unlocked).toBe(true);
    expect(badge?.progress).toBe(5); // badge usa totalInList, target=5
    expect(badge?.target).toBe(5);
  });

  it('series/anime → badge "Seriéfilo"', () => {
    const entries = [
      makeEntry({ type: 'serie' }, { status: 'terminada' }),
      makeEntry({ type: 'anime' }, { status: 'terminada' }),
      makeEntry({ type: 'novela' }, { status: 'terminada' }),
    ];
    const stats = computeCinephileStats(entries, []);
    const badge = stats.badges.find((b) => b.id === 'serie_adicto');
    expect(badge?.unlocked).toBe(true);
  });

  it('nivel progresa correctamente: 0→120→300→600→1000', () => {
    expect(computeCinephileStats([], []).level.level).toBe(1); // 0 XP
    // 3 entries con critique = 360 XP → nivel 3
    const e360 = Array.from({ length: 3 }, () => makeEntry({}, { status: 'terminada', critique: 'Una crítica muy larga y detallada.' }));
    expect(computeCinephileStats(e360, []).level.level).toBe(3);
    // 6 entries = 705 XP → nivel 4
    const e600 = Array.from({ length: 6 }, () => makeEntry({}, { status: 'terminada', critique: 'Una crítica muy larga y detallada.' }));
    expect(computeCinephileStats(e600, []).level.level).toBe(4);
    // 9 entries = 1050 XP → nivel 5
    const e1000 = Array.from({ length: 9 }, () => makeEntry({}, { status: 'terminada', critique: 'Una crítica muy larga y detallada.' }));
    expect(computeCinephileStats(e1000, []).level.level).toBe(5);
  });

  it('levelProgressPct calcula porcentaje correcto dentro del nivel', () => {
    // Nivel 1: 0-120 XP. Con 60 XP = 50%
    const entries = [makeEntry(), makeEntry()]; // 2 * 25 = 50 XP
    const stats = computeCinephileStats(entries, []);
    expect(stats.levelProgressPct).toBeGreaterThan(0);
    expect(stats.levelProgressPct).toBeLessThan(100);
  });

  it('xpToNextLevel calcula XP faltante correctamente', () => {
    // Nivel 1, 50 XP -> faltan 70 para 120
    const entries = [makeEntry(), makeEntry()]; // 50 XP
    const stats = computeCinephileStats(entries, []);
    expect(stats.xpToNextLevel).toBe(70);
  });
});

describe('LEVELS constants', () => {
  it('tiene 5 niveles definidos', () => {
    expect(LEVELS.length).toBe(5);
  });

  it('niveles están ordenados por minXp ascendente', () => {
    for (let i = 1; i < LEVELS.length; i++) {
      expect(LEVELS[i].minXp).toBeGreaterThan(LEVELS[i - 1].minXp);
    }
  });

  it('último nivel tiene nextXp = null', () => {
    expect(LEVELS[LEVELS.length - 1].nextXp).toBeNull();
  });
});