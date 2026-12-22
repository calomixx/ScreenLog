import { z } from 'zod';
import { extendZodWithOpenApi } from '@asteasolutions/zod-to-openapi';

// Extend Zod with OpenAPI metadata BEFORE creating schemas
extendZodWithOpenApi(z);

/**
 * Shared Zod schemas for validation - Single source of truth
 * Used by both frontend (React Hook Form / Zod validation) and backend (Express route validation)
 */

// ============================================================
// Auth Schemas
// ============================================================

export const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Usuario o correo es requerido'),
  password: z.string().min(1, 'Contraseña es requerida'),
  remember: z.boolean().optional(),
});

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'El nombre debe tener al menos 2 caracteres').max(80, 'El nombre no puede exceder 80 caracteres'),
  username: z.string().trim().toLowerCase().min(3, 'El usuario debe tener al menos 3 caracteres').max(30, 'El usuario no puede exceder 30 caracteres').regex(/^[a-z0-9._-]+$/, 'Solo letras, números, puntos, guiones y guiones bajos').optional(),
  email: z.string().trim().toLowerCase().email('Correo electrónico inválido').max(160),
  password: z.string()
    .min(8, 'La contraseña debe tener al menos 8 caracteres')
    .max(128, 'La contraseña es demasiado larga')
    .regex(/[A-Z]/, 'Debe incluir al menos una letra mayúscula')
    .regex(/[a-z]/, 'Debe incluir al menos una letra minúscula')
    .regex(/[0-9]/, 'Debe incluir al menos un número'),
  avatar: z.string().url('URL de avatar inválida').optional(),
  favoriteGenres: z.array(z.string().trim().max(40)).max(20).optional(),
  bio: z.string().trim().max(500).optional(),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email('Correo electrónico inválido'),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Contraseña actual requerida'),
  newPassword: z.string()
    .min(8, 'La contraseña debe tener al menos 8 caracteres')
    .max(128, 'La contraseña es demasiado larga')
    .regex(/[A-Z]/, 'Debe incluir al menos una letra mayúscula')
    .regex(/[a-z]/, 'Debe incluir al menos una letra minúscula')
    .regex(/[0-9]/, 'Debe incluir al menos un número'),
}).refine((data) => data.currentPassword !== data.newPassword, {
  message: 'La nueva contraseña debe ser diferente a la actual',
  path: ['newPassword'],
});

export const linkFirebaseSchema = z.object({
  idToken: z.string().min(1, 'idToken de Firebase requerido'),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, 'El nombre debe tener al menos 2 caracteres').max(80).optional(),
  username: z.string().trim().toLowerCase().min(3, 'El usuario debe tener al menos 3 caracteres').max(30).regex(/^[a-z0-9._-]+$/).optional(),
  email: z.string().trim().toLowerCase().email().optional(),
  avatar: z.string().url().optional(),
  bio: z.string().trim().max(500).optional(),
  city: z.string().trim().max(120).optional(),
  favoriteGenres: z.array(z.string().trim().max(40)).max(20).optional(),
  platforms: z.array(z.string().trim().max(40)).max(20).optional(),
  socialLinks: z.object({
    letterboxd: z.string().url().optional().nullable(),
    instagram: z.string().url().optional().nullable(),
    twitter: z.string().url().optional().nullable(),
  }).optional(),
});

// ============================================================
// Media Schemas
// ============================================================

export const mediaTypeSchema = z.enum(['pelicula', 'serie', 'anime', 'documental', 'novela']);

export const watchProviderTypeSchema = z.enum(['suscripcion', 'alquiler', 'compra', 'gratis', 'cines']);

export const watchProviderQualitySchema = z.enum(['SD', 'HD', '4K']);

export const watchProviderSchema = z.object({
  name: z.string().trim().min(1).max(80),
  logoUrl: z.string().url().optional().nullable(),
  type: watchProviderTypeSchema,
  quality: watchProviderQualitySchema.optional().nullable(),
  price: z.string().max(50).optional().nullable(),
  url: z.string().url(),
  region: z.string().length(2).optional().nullable(),
  seasons: z.string().max(80).optional().nullable(),
});

export const watchProvidersSchema = z.array(watchProviderSchema).max(100).optional();

export const watchProviderStringSchema = z.string().trim().min(1).max(80);

export const mediaFormSchema = z.object({
  title: z.string().trim().min(2, 'El título debe tener al menos 2 caracteres').max(200, 'El título no puede exceder 200 caracteres'),
  originalTitle: z.string().trim().max(200).optional(),
  type: mediaTypeSchema,
  year: z.number().int('El año debe ser un número entero').min(1888, 'El año debe ser 1888 o posterior (nacimiento del cine)').max(new Date().getFullYear() + 2, `El año no puede ser superior a ${new Date().getFullYear() + 2}.`),
  director: z.string().trim().min(2, 'El nombre del director debe tener al menos 2 caracteres').max(160, 'El director no puede exceder 160 caracteres'),
  genres: z.array(z.string().trim().min(1).max(40)).min(1, 'Debes seleccionar al menos un género cinematográfico').max(12, 'Máximo 12 géneros permitidos'),
  synopsis: z.string().trim().max(4000, 'La sinopsis no puede exceder 4000 caracteres').optional(),
  duration: z.string().trim().max(60).optional(),
  posterUrl: z.string().url('La URL del póster debe ser una dirección web válida (ej. https://...)').max(1000, 'La URL del póster es demasiado larga').or(z.literal('')),
  backdropUrl: z.string().url('La URL del fondo debe ser una dirección web válida.').max(1000).optional().or(z.literal('')),
  trailerUrl: z.string().trim().max(300).optional(),
  trailerYoutubeId: z.string().trim().max(120).optional(),
  defaultPlatform: z.string().trim().min(1, 'Selecciona una plataforma principal.').max(80),
  watchProviders: watchProvidersSchema,
  seasonsCount: z.number().int().min(0).max(200).optional(),
  episodesCount: z.number().int().min(0).max(10000).optional(),
  releaseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato de fecha inválido (YYYY-MM-DD)').optional(),
  country: z.string().trim().max(80).optional(),
  language: z.string().trim().max(80).optional(),
  ageRating: z.string().trim().max(20).optional(),
  status: z.enum(['En emisión', 'Finalizada', 'Película']).optional(),
  tags: z.array(z.string().trim().max(50)).max(12).optional(),
});

export const mediaLookupSchema = z.object({
  title: z.string().trim().min(2, 'El título debe tener al menos 2 caracteres para buscar.').max(200),
  type: z.enum(['pelicula', 'serie', 'anime', 'documental', 'novela']).optional(),
  year: z.number().int().min(1888).max(new Date().getFullYear() + 2).optional(),
  tmdbId: z.number().int().positive().optional(),
  mediaType: z.enum(['movie', 'tv']).optional(),
});

export const autofillSchema = z.object({
  title: z.string().trim().min(2, 'El título debe tener al menos 2 caracteres para autocompletar.').max(200),
});

// ============================================================
// Library / Review Schemas
// ============================================================

export const watchStatusSchema = z.enum(['pendiente', 'en_proceso', 'terminada']);

export const rewatchChoiceSchema = z.enum(['si_totalmente', 'quizas', 'no_suficiente', 'jamas']);

export const evaluationTagSchema = z.enum([
  'Obra Maestra (10/10)',
  'Excelente (9/10)',
  'Muy Buena (8/10)',
  'Buena (7/10)',
  'Entretenida (6/10)',
  'Pasable / Regular (5/10)',
  'Mediocre (4/10)',
  'Mala (2-3/10)',
  'Pérdida de tiempo (1/10)',
]);

export const recommendationSchema = z.enum(['si', 'quizas', 'no']);

export const userReviewSchema = z.object({
  mediaId: z.string().trim().min(1, 'ID de título requerido.'),
  status: watchStatusSchema,
  stars: z.number().min(0).max(5).default(0),
  watchedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato de fecha inválido (YYYY-MM-DD)').optional(),
  platform: watchProviderStringSchema.optional(),
  evaluation: z.string().trim().max(80).optional(),
  critique: z.string().trim().max(4000).optional(),
  director: z.string().trim().max(120).optional(),
  wouldRewatch: rewatchChoiceSchema.optional(),
  favoriteMoment: z.string().trim().max(500).optional(),
  scriptRating: z.number().min(1).max(10).optional(),
  actingRating: z.number().min(1).max(10).optional(),
  directionRating: z.number().min(1).max(10).optional(),
  soundtrackRating: z.number().min(1).max(10).optional(),
  cinematographyRating: z.number().min(1).max(10).optional(),
  pacingRating: z.number().min(1).max(10).optional(),
  emotionalImpact: z.number().min(1).max(10).optional(),
  shortVerdict: z.string().trim().max(300).optional(),
  favoriteCharacter: z.string().trim().max(120).optional(),
  quote: z.string().trim().max(500).optional(),
  recommendation: recommendationSchema.optional(),
  moodRecommendation: z.string().trim().max(200).optional(),
  tags: z.array(z.string().trim().max(50)).max(15).optional(),
});

export const updateStatusSchema = z.object({
  status: watchStatusSchema,
});

// ============================================================
// Community Schemas
// ============================================================

export const communityReviewSchema = z.object({
  mediaId: z.string().trim().min(1),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(1, 'El comentario no puede estar vacío.').max(2000),
});

export const toggleLikeSchema = z.object({
  reviewId: z.string().trim().min(1),
});

export const detailedVoteSchema = z.object({
  mediaId: z.string().trim().min(1),
  script: z.number().int().min(1).max(10).optional(),
  acting: z.number().int().min(1).max(10).optional(),
  soundtrack: z.number().int().min(1).max(10).optional(),
  visuals: z.number().int().min(1).max(10).optional(),
  direction: z.number().int().min(1).max(10).optional(),
  pacing: z.number().int().min(1).max(10).optional(),
  emotionalImpact: z.number().int().min(1).max(10).optional(),
});

// ============================================================
// Testimonial Schemas
// ============================================================

export const testimonialSchema = z.object({
  name: z.string().trim().min(1).max(80),
  role: z.string().trim().max(80).optional(),
  avatar: z.string().url().optional(),
  text: z.string().trim().min(1).max(2000),
  rating: z.number().int().min(1).max(5),
});

// ============================================================
// Contact / Support Schemas
// ============================================================

export const supportTicketSchema = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.string().email(),
  category: z.string().trim().min(1).max(60),
  subject: z.string().trim().min(1).max(160),
  message: z.string().trim().min(1).max(4000),
  priority: z.enum(['baja', 'media', 'alta']).optional(),
});

// ============================================================
// AI / CineMatch Schemas
// ============================================================

export const aiAssistantSchema = z.object({
  message: z.string().trim().min(1).max(2000),
  history: z.array(z.object({
    role: z.enum(['user', 'assistant']),
    text: z.string().trim(),
  })).max(12).optional(),
  context: z.object({
    userName: z.string().optional(),
    activeTab: z.string().optional(),
    listCount: z.number().int().nonnegative().optional(),
  }).optional(),
});

export const cineMatchRequestSchema = z.object({
  image: z.string().optional(), // base64 data URL
  visualPreset: z.string().optional(),
  vibe: z.string().optional(),
  mediaType: z.enum(['all', 'pelicula', 'serie', 'anime', 'documental', 'novela']).default('all'),
  platform: z.string().default('all'),
  userFavorites: z.array(z.string()).max(20).default([]),
  queryText: z.string().max(500).optional(),
});

// ============================================================
// Admin / Owner Schemas
// ============================================================

export const adminUserCreateSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().email(),
  username: z.string().trim().toLowerCase().min(3).max(30).regex(/^[a-z0-9._-]+$/).optional(),
  password: z.string().min(8).max(128),
  role: z.enum(['user', 'admin']).default('user'),
  avatar: z.string().url().optional(),
});

export const adminUserUpdateSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  email: z.string().email().optional(),
  username: z.string().trim().toLowerCase().min(3).max(30).regex(/^[a-z0-9._-]+$/).optional(),
  role: z.enum(['user', 'admin']).optional(),
  blocked: z.boolean().optional(),
  mustChangePassword: z.boolean().optional(),
});

export const settingsUpdateSchema = z.object({
  portalName: z.string().trim().min(1).max(80).optional(),
  tagline: z.string().trim().max(160).optional(),
  logoUrl: z.string().url().optional().nullable(),
  allowPublicRegistration: z.boolean().optional(),
  communityCommentsEnabled: z.boolean().optional(),
  catalogPerPage: z.number().int().min(6).max(100).optional(),
  modules: z.record(z.string(), z.boolean()).optional(),
  ratingBoxes: z.record(z.string(), z.boolean()).optional(),
  monitorModeEnforced: z.boolean().optional(),
});

export const supportTicketUpdateSchema = z.object({
  status: z.enum(['abierto', 'en_revision', 'resuelto', 'cerrado']).optional(),
  priority: z.enum(['baja', 'media', 'alta']).optional(),
  adminNote: z.string().trim().max(2000).optional().nullable(),
  resolvedBy: z.string().max(128).optional().nullable(),
});

// ============================================================
// Type exports (inferred from schemas)
// ============================================================

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type LinkFirebaseInput = z.infer<typeof linkFirebaseSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export type MediaFormInput = z.infer<typeof mediaFormSchema>;
export type MediaLookupInput = z.infer<typeof mediaLookupSchema>;
export type AutofillInput = z.infer<typeof autofillSchema>;

export type UserReviewInput = z.infer<typeof userReviewSchema>;
export type UpdateStatusInput = z.infer<typeof updateStatusSchema>;

export type CommunityReviewInput = z.infer<typeof communityReviewSchema>;
export type ToggleLikeInput = z.infer<typeof toggleLikeSchema>;
export type DetailedVoteInput = z.infer<typeof detailedVoteSchema>;

export type TestimonialInput = z.infer<typeof testimonialSchema>;

export type SupportTicketInput = z.infer<typeof supportTicketSchema>;
export type SupportTicketUpdateInput = z.infer<typeof supportTicketUpdateSchema>;

export type AIAssistantInput = z.infer<typeof aiAssistantSchema>;
export type CineMatchRequestInput = z.infer<typeof cineMatchRequestSchema>;

export type AdminUserCreateInput = z.infer<typeof adminUserCreateSchema>;
export type AdminUserUpdateInput = z.infer<typeof adminUserUpdateSchema>;
export type SettingsUpdateInput = z.infer<typeof settingsUpdateSchema>;