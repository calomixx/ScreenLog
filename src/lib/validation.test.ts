import { describe, it, expect } from 'vitest';
import { isRealEmail, evaluatePasswordStrength, mediaFormSchema, userReviewSchema } from './validation';

describe('Validation — Email y Password', () => {
  describe('isRealEmail', () => {
    it('acepta emails válidos reales', () => {
      expect(isRealEmail('usuario@gmail.com').isValid).toBe(true);
      expect(isRealEmail('juan.perez@empresa.es').isValid).toBe(true);
      expect(isRealEmail('test+tag@dominio.org').isValid).toBe(true);
      expect(isRealEmail('nombre.apellido@sub.dominio.co.uk').isValid).toBe(true);
    });

    it('rechaza dominios desechables', () => {
      expect(isRealEmail('test@mailinator.com').isValid).toBe(false);
      expect(isRealEmail('user@tempmail.com').isValid).toBe(false);
      expect(isRealEmail('foo@yopmail.com').isValid).toBe(false);
      expect(isRealEmail('bar@guerrillamail.com').isValid).toBe(false);
      expect(isRealEmail('x@10minutemail.com').isValid).toBe(false);
    });

    it('rechaza partes locales obviamente falsas', () => {
      expect(isRealEmail('test@gmail.com').isValid).toBe(false);
      expect(isRealEmail('testing@yahoo.com').isValid).toBe(false);
      expect(isRealEmail('fake@outlook.com').isValid).toBe(false);
      expect(isRealEmail('nobody@domain.com').isValid).toBe(false);
      expect(isRealEmail('asdf@domain.com').isValid).toBe(false);
      expect(isRealEmail('qwerty@domain.com').isValid).toBe(false);
      expect(isRealEmail('123456@domain.com').isValid).toBe(false);
      expect(isRealEmail('ejemplo@domain.com').isValid).toBe(false);
      expect(isRealEmail('prueba@domain.com').isValid).toBe(false);
    });

    it('rechaza formatos inválidos', () => {
      expect(isRealEmail('').isValid).toBe(false);
      expect(isRealEmail('no-es-email').isValid).toBe(false);
      expect(isRealEmail('@dominio.com').isValid).toBe(false);
      expect(isRealEmail('usuario@').isValid).toBe(false);
      expect(isRealEmail('usuario@dominio').isValid).toBe(false);
      expect(isRealEmail('usuario@@dominio.com').isValid).toBe(false);
    });

    it('rechaza dominios reservados/ejemplo', () => {
      expect(isRealEmail('test@example.com').isValid).toBe(false);
      expect(isRealEmail('test@test.com').isValid).toBe(false);
      expect(isRealEmail('test@sample.com').isValid).toBe(false);
    });
  });

  describe('evaluatePasswordStrength', () => {
    it('puntúa contraseñas débiles', () => {
      const r = evaluatePasswordStrength('123');
      expect(r.score).toBe(1); // hasNumber = true
      expect(r.label).toBe('Débil');
    });

    it('puntúa solo longitud', () => {
      const r = evaluatePasswordStrength('abcdefgh');
      expect(r.score).toBe(1);
      expect(r.label).toBe('Débil');
    });

    it('puntúa longitud + números', () => {
      const r = evaluatePasswordStrength('123456789');
      expect(r.score).toBe(2);
      expect(r.label).toBe('Aceptable');
    });

    it('puntúa longitud + mayúsculas', () => {
      const r = evaluatePasswordStrength('ABCDEFGHI');
      expect(r.score).toBe(1);
      expect(r.label).toBe('Débil');
    });

    it('puntúa longitud + minúsculas', () => {
      const r = evaluatePasswordStrength('abcdefghi');
      expect(r.score).toBe(1);
      expect(r.label).toBe('Débil');
    });

    it('puntúa longitud + mayúsculas + minúsculas', () => {
      const r = evaluatePasswordStrength('Abcdefghi');
      expect(r.score).toBe(2);
      expect(r.label).toBe('Aceptable');
    });

    it('puntúa longitud + mayúsculas + minúsculas + números', () => {
      const r = evaluatePasswordStrength('Abcdefgh1');
      expect(r.score).toBe(3);
      expect(r.label).toBe('Fuerte');
    });

    it('puntúa longitud + mayúsculas + minúsculas + números + símbolos', () => {
      const r = evaluatePasswordStrength('Abcdefgh1!');
      expect(r.score).toBe(4);
      expect(r.label).toBe('Excelente');
    });
  });
});

describe('Validation — Zod Schemas', () => {
  describe('mediaFormSchema', () => {
    it('acepta datos válidos de película', () => {
      const result = mediaFormSchema.safeParse({
        title: 'Interestelar',
        originalTitle: 'Interstellar',
        type: 'pelicula',
        year: 2014,
        director: 'Christopher Nolan',
        genres: ['Ciencia Ficción', 'Drama'],
        synopsis: 'Un grupo de exploradores viaja por un agujero de gusano.',
        duration: '2h 49m',
        posterUrl: 'https://example.com/poster.jpg',
        backdropUrl: 'https://example.com/backdrop.jpg',
        defaultPlatform: 'Netflix',
      });
      expect(result.success).toBe(true);
    });

    it('rechaza título vacío', () => {
      const result = mediaFormSchema.safeParse({
        title: '',
        type: 'pelicula',
        year: 2014,
        director: 'Nolan',
        genres: ['Drama'],
      });
      expect(result.success).toBe(false);
    });

    it('rechaza año fuera de rango', () => {
      const result = mediaFormSchema.safeParse({
        title: 'Test',
        type: 'pelicula',
        year: 1800,
        director: 'Nolan',
        genres: ['Drama'],
      });
      expect(result.success).toBe(false);
    });

    it('rechaza tipo inválido', () => {
      const result = mediaFormSchema.safeParse({
        title: 'Test',
        type: 'invalido',
        year: 2014,
        director: 'Nolan',
        genres: ['Drama'],
      });
      expect(result.success).toBe(false);
    });

    it('limpia y normaliza géneros (trim + dedup en app, schema solo valida)', () => {
      const result = mediaFormSchema.safeParse({
        title: 'Test',
        type: 'pelicula',
        year: 2014,
        director: 'Nolan',
        genres: ['  Drama  ', 'Ciencia Ficción', 'Drama'],
        posterUrl: '',
        defaultPlatform: 'Netflix',
      });
      expect(result.success).toBe(true);
      if (result.success) {
        // Schema valida cada string (trim + min 1), no deduplica
        // La deduplicación se hace en el componente (DetailModal.tsx)
        expect(result.data.genres).toEqual(['Drama', 'Ciencia Ficción', 'Drama']);
      }
    });
  });

  describe('userReviewSchema', () => {
    const validReview = {
      mediaId: 'm1',
      status: 'terminada' as const,
      stars: 4.5,
      year: 2024,
      genres: ['Drama'],
      evaluation: 'Excelente (9/10)',
      critique: 'Muy buena película.',
      director: 'Nolan',
      watchedDate: '2024-01-15',
      platform: 'Netflix',
      wouldRewatch: 'si_totalmente' as const,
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
      recommendation: 'si' as const,
      moodRecommendation: 'Noche de reflexión',
      tags: ['giro inesperado'],
    };

    it('acepta reseña válida completa', () => {
      const result = userReviewSchema.safeParse(validReview);
      expect(result.success).toBe(true);
    });

    it('rechaza stars fuera de rango', () => {
      const result = userReviewSchema.safeParse({ ...validReview, stars: 6 });
      expect(result.success).toBe(false);
    });

    it('rechaza status inválido', () => {
      const result = userReviewSchema.safeParse({ ...validReview, status: 'visto' });
      expect(result.success).toBe(false);
    });

    it('rechaza wouldRewatch inválido', () => {
      const result = userReviewSchema.safeParse({ ...validReview, wouldRewatch: 'talvez' });
      expect(result.success).toBe(false);
    });

    it('rechaza ratings detallados fuera de rango 1-10', () => {
      const result = userReviewSchema.safeParse({ ...validReview, scriptRating: 11 });
      expect(result.success).toBe(false);
    });

    it('acepta campos opcionales vacíos', () => {
      const minimal = {
        mediaId: 'm1',
        status: 'pendiente' as const,
        stars: 3,
        year: 2024,
        genres: [],
        evaluation: 'Buena (7/10)',
        critique: '',
        director: '',
        watchedDate: '',
        platform: 'Netflix',
        wouldRewatch: 'quizas' as const,
      };
      const result = userReviewSchema.safeParse(minimal);
      expect(result.success).toBe(true);
    });
  });
});