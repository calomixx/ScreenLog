import { describe, it, expect } from 'vitest';
import {
  toDbStatus,
  toUiStatus,
  userReviewToClassificationInput,
  classificationToUserReview,
  buildClassificationPayload,
  isMovieStatus,
} from './schema';
import type { UserReview, WatchStatus } from '../../types';
import type { MovieClassification } from './schema';

describe('Firestore Schema — Serialización', () => {
  const baseReview: UserReview = {
    mediaId: 'm1',
    status: 'pendiente',
    stars: 4,
    year: 2024,
    genres: ['Drama', 'Ciencia Ficción'],
    evaluation: 'Excelente (9/10)',
    critique: 'Una obra maestra.',
    director: 'Christopher Nolan',
    watchedDate: '2024-01-15',
    platform: 'Netflix',
    wouldRewatch: 'si_totalmente',
    favoriteMoment: 'El final',
    scriptRating: 9,
    actingRating: 10,
    directionRating: 10,
    soundtrackRating: 9,
    cinematographyRating: 10,
    pacingRating: 8,
    emotionalImpact: 9,
    shortVerdict: 'Imperdible',
    favoriteCharacter: 'Cooper',
    quote: 'No voy a dejarte.',
    recommendation: 'si',
    moodRecommendation: 'Noche de reflexión',
    tags: ['giro inesperado', 'visualmente hipnótica'],
    updatedAt: new Date().toISOString(),
  };

  describe('toDbStatus / toUiStatus', () => {
    it('convierte estados UI -> DB correctamente', () => {
      expect(toDbStatus('pendiente')).toBe('pending');
      expect(toDbStatus('en_proceso')).toBe('watching');
      expect(toDbStatus('terminada')).toBe('watched');
    });

    it('convierte estados DB -> UI correctamente', () => {
      expect(toUiStatus('pending')).toBe('pendiente');
      expect(toUiStatus('watching')).toBe('en_proceso');
      expect(toUiStatus('watched')).toBe('terminada');
      // 'discarded' se mapea a 'pendiente' por compatibilidad
      expect(toUiStatus('discarded')).toBe('pendiente');
    });

    it('estado desconocido -> fallback pendiente', () => {
      expect(toDbStatus('desconocido' as WatchStatus)).toBe('pending');
      expect(toUiStatus('unknown' as any)).toBe('pendiente');
    });
  });

  describe('isMovieStatus', () => {
    it('valida estados válidos de Firestore', () => {
      expect(isMovieStatus('pending')).toBe(true);
      expect(isMovieStatus('watching')).toBe(true);
      expect(isMovieStatus('watched')).toBe(true);
      expect(isMovieStatus('discarded')).toBe(true);
    });

    it('rechaza estados inválidos', () => {
      expect(isMovieStatus('pendiente')).toBe(false);
      expect(isMovieStatus('en_proceso')).toBe(false);
      expect(isMovieStatus('terminada')).toBe(false);
      expect(isMovieStatus('foo')).toBe(false);
    });
  });

  describe('userReviewToClassificationInput', () => {
    it('mapea status de UI a DB', () => {
      const input = userReviewToClassificationInput({ ...baseReview, status: 'en_proceso' });
      expect(input.status).toBe('watching');
    });

    it('usa classificationStatus "discarded" solo si status UI es pendiente y classificationStatus es discarded', () => {
      const reviewWithDiscarded: UserReview = {
        ...baseReview,
        status: 'pendiente',
        classificationStatus: 'discarded',
      };
      const input = userReviewToClassificationInput(reviewWithDiscarded);
      expect(input.status).toBe('discarded');
    });

    it('ignora classificationStatus si status UI no es pendiente', () => {
      const review: UserReview = {
        ...baseReview,
        status: 'terminada',
        classificationStatus: 'discarded',
      };
      const input = userReviewToClassificationInput(review);
      expect(input.status).toBe('watched');
    });

    it('mapea wouldRewatch correctamente', () => {
      expect(userReviewToClassificationInput({ ...baseReview, wouldRewatch: 'si_totalmente' }).wouldRewatch).toBe('yes');
      expect(userReviewToClassificationInput({ ...baseReview, wouldRewatch: 'quizas' }).wouldRewatch).toBe('maybe');
      expect(userReviewToClassificationInput({ ...baseReview, wouldRewatch: 'no_suficiente' }).wouldRewatch).toBe('no');
      expect(userReviewToClassificationInput({ ...baseReview, wouldRewatch: 'jamas' }).wouldRewatch).toBe('no');
    });

    it('clampa ratings 0-10', () => {
      const input = userReviewToClassificationInput({
        ...baseReview,
        scriptRating: 15,
        actingRating: -2,
      });
      expect(input.scriptRating).toBe(10);
      expect(input.actingRating).toBe(0);
    });

    it('clampa stars 0-5', () => {
      const input = userReviewToClassificationInput({ ...baseReview, stars: 6 });
      expect(input.rating).toBe(5);
    });
  });

  describe('classificationToUserReview (round-trip)', () => {
    it('convierte clasificación de Firestore a UserReview UI', () => {
      const classification: MovieClassification = {
        movieId: 'm1',
        uid: 'u1',
        status: 'watching',
        isFavorite: false,
        rating: 4,
        categories: [],
        tags: [],
        notes: '',
        evaluation: '',
        watchedDate: '',
        platform: 'Netflix',
        wouldRewatch: 'maybe',
        favoriteMoment: '',
        shortVerdict: '',
        quote: '',
        recommendation: '',
        moodRecommendation: '',
        favoriteCharacter: '',
        scriptRating: 0,
        actingRating: 0,
        directionRating: 0,
        soundtrackRating: 0,
        cinematographyRating: 0,
        pacingRating: 0,
        emotionalImpact: 0,
        createdAt: null,
        updatedAt: null,
        schemaVersion: 1,
      };

      const review = classificationToUserReview(classification, undefined);
      expect(review.status).toBe('en_proceso');
      expect(review.classificationStatus).toBe('watching');
      expect(review.stars).toBe(4);
      expect(review.wouldRewatch).toBe('quizas');
    });

    it('discarded se muestra como pendiente en UI', () => {
      const classification: MovieClassification = {
        movieId: 'm1',
        uid: 'u1',
        status: 'discarded',
        isFavorite: false,
        rating: 0,
        categories: [],
        tags: [],
        notes: '',
        evaluation: '',
        watchedDate: '',
        platform: '',
        wouldRewatch: 'unset',
        favoriteMoment: '',
        shortVerdict: '',
        quote: '',
        recommendation: '',
        moodRecommendation: '',
        favoriteCharacter: '',
        scriptRating: 0,
        actingRating: 0,
        directionRating: 0,
        soundtrackRating: 0,
        cinematographyRating: 0,
        pacingRating: 0,
        emotionalImpact: 0,
        createdAt: null,
        updatedAt: null,
        schemaVersion: 1,
      };

      const review = classificationToUserReview(classification, undefined);
      expect(review.status).toBe('pendiente');
      expect(review.classificationStatus).toBe('discarded');
    });
  });

  describe('buildClassificationPayload', () => {
    it('genera payload con timestamps y campos requeridos', () => {
      const payload = buildClassificationPayload('m1', 'u1', {
        status: 'watched',
        isFavorite: true,
        rating: 5,
        categories: ['Drama'],
        tags: ['epica'],
        notes: 'Nota',
        evaluation: 'Eval',
        watchedDate: '2024-01-01',
        platform: 'Netflix',
        wouldRewatch: 'yes',
        favoriteMoment: 'Momento',
        shortVerdict: 'Veredicto',
        quote: 'Quote',
        recommendation: 'yes',
        moodRecommendation: 'Mood',
        favoriteCharacter: 'Char',
        scriptRating: 10,
        actingRating: 10,
        directionRating: 10,
        soundtrackRating: 10,
        cinematographyRating: 10,
        pacingRating: 10,
        emotionalImpact: 10,
      });

      expect(payload.movieId).toBe('m1');
      expect(payload.uid).toBe('u1');
      expect(payload.status).toBe('watched');
      expect(payload.isFavorite).toBe(true);
      expect(payload.rating).toBe(5);
      expect(payload.createdAt).toBeDefined();
      expect(payload.updatedAt).toBeDefined();
    });
  });
});