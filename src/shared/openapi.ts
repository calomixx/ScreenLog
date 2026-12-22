import { OpenAPIRegistry, OpenApiGeneratorV3 } from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';
import {
  loginSchema,
  registerSchema,
  forgotPasswordSchema,
  changePasswordSchema,
  linkFirebaseSchema,
  updateProfileSchema,
  mediaFormSchema,
  mediaLookupSchema,
  autofillSchema,
  userReviewSchema,
  updateStatusSchema,
  communityReviewSchema,
  toggleLikeSchema,
  detailedVoteSchema,
  testimonialSchema,
  supportTicketSchema,
  supportTicketUpdateSchema,
  aiAssistantSchema,
  cineMatchRequestSchema,
  adminUserCreateSchema,
  adminUserUpdateSchema,
  settingsUpdateSchema,
} from './schemas';

export const registry = new OpenAPIRegistry();

// ============================================================
// Components - Schemas
// ============================================================

registry.register('LoginInput', loginSchema);
registry.register('RegisterInput', registerSchema);
registry.register('ForgotPasswordInput', forgotPasswordSchema);
registry.register('ChangePasswordInput', changePasswordSchema);
registry.register('LinkFirebaseInput', linkFirebaseSchema);
registry.register('UpdateProfileInput', updateProfileSchema);

registry.register('MediaFormInput', mediaFormSchema);
registry.register('MediaLookupInput', mediaLookupSchema);
registry.register('AutofillInput', autofillSchema);

registry.register('UserReviewInput', userReviewSchema);
registry.register('UpdateStatusInput', updateStatusSchema);

registry.register('CommunityReviewInput', communityReviewSchema);
registry.register('ToggleLikeInput', toggleLikeSchema);
registry.register('DetailedVoteInput', detailedVoteSchema);

registry.register('TestimonialInput', testimonialSchema);

registry.register('SupportTicketInput', supportTicketSchema);
registry.register('SupportTicketUpdateInput', supportTicketUpdateSchema);

registry.register('AIAssistantInput', aiAssistantSchema);
registry.register('CineMatchRequestInput', cineMatchRequestSchema);

registry.register('AdminUserCreateInput', adminUserCreateSchema);
registry.register('AdminUserUpdateInput', adminUserUpdateSchema);
registry.register('SettingsUpdateInput', settingsUpdateSchema);
registry.register('SupportTicketUpdateInput', supportTicketUpdateSchema);

// ============================================================
// Common response schemas
// ============================================================

const SuccessResponseSchema = z.object({
  success: z.literal(true),
  data: z.unknown().optional(),
  message: z.string().optional(),
});

const ErrorResponseSchema = z.object({
  success: z.literal(false),
  error: z.string(),
  code: z.string().optional(),
});

const PaginatedResponseSchema = z.object({
  success: z.literal(true),
  data: z.array(z.unknown()),
  pagination: z.object({
    page: z.number().int().positive(),
    limit: z.number().int().positive(),
    total: z.number().int().nonnegative(),
    totalPages: z.number().int().nonnegative(),
  }).optional(),
});

// Register common responses
registry.register('SuccessResponse', SuccessResponseSchema);
registry.register('ErrorResponse', ErrorResponseSchema);
registry.register('PaginatedResponse', PaginatedResponseSchema);

// ============================================================
// Auth paths
// ============================================================

registry.registerPath({
  method: 'get',
  path: '/api/auth/status',
  summary: 'Get authentication status',
  tags: ['Auth'],
  responses: {
    200: {
      description: 'Auth status retrieved successfully',
      content: {
        'application/json': {
          schema: {
            $ref: '#/components/schemas/SuccessResponse',
          },
        },
      },
    },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/auth/setup',
  summary: 'Initial owner setup',
  tags: ['Auth'],
  request: {
    body: {
      content: {
        'application/json': {
          schema: {
            $ref: '#/components/schemas/RegisterInput',
          },
        },
      },
    },
  },
  responses: {
    200: {
      description: 'Owner created successfully',
      content: {
        'application/json': {
          schema: {
            $ref: '#/components/schemas/SuccessResponse',
          },
        },
      },
    },
    409: {
      description: 'Owner already exists',
      content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
    },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/auth/register',
  summary: 'Register new user',
  tags: ['Auth'],
  request: {
    body: {
      content: {
        'application/json': {
          schema: {
            $ref: '#/components/schemas/RegisterInput',
          },
        },
      },
    },
  },
  responses: {
    200: { description: 'User registered successfully', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } },
    400: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
    403: { description: 'Registration disabled', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
    409: { description: 'Email already in use', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/auth/login',
  summary: 'User login',
  tags: ['Auth'],
  request: {
    body: {
      content: {
        'application/json': {
          schema: {
            $ref: '#/components/schemas/LoginInput',
          },
        },
      },
    },
  },
  responses: {
    200: { description: 'Login successful', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } },
    401: { description: 'Invalid credentials', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
    429: { description: 'Rate limited', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/auth/google',
  summary: 'Google OAuth login',
  tags: ['Auth'],
  request: {
    body: {
      content: {
        'application/json': {
          schema: z.object({ idToken: z.string().min(1) }),
        },
      },
    },
  },
  responses: {
    200: { description: 'Google login successful', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } },
    401: { description: 'Invalid Google token', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/auth/logout',
  summary: 'Logout current session',
  tags: ['Auth'],
  security: [{ cookieAuth: [] }],
  responses: { 200: { description: 'Logged out successfully', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } } },
});

registry.registerPath({
  method: 'post',
  path: '/api/auth/logout-all',
  summary: 'Logout all sessions',
  tags: ['Auth'],
  security: [{ cookieAuth: [] }],
  responses: { 200: { description: 'All sessions logged out', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } } },
});

registry.registerPath({
  method: 'get',
  path: '/api/auth/me',
  summary: 'Get current user',
  tags: ['Auth'],
  security: [{ cookieAuth: [] }],
  responses: { 200: { description: 'Current user', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } } },
});

registry.registerPath({
  method: 'get',
  path: '/api/auth/session',
  summary: 'Get current session',
  tags: ['Auth'],
  security: [{ cookieAuth: [] }],
  responses: { 200: { description: 'Current session', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } } },
});

registry.registerPath({
  method: 'post',
  path: '/api/auth/firebase-token',
  summary: 'Get Firebase custom token',
  tags: ['Auth'],
  security: [{ cookieAuth: [] }],
  responses: { 200: { description: 'Firebase custom token', content: { 'application/json': { schema: z.object({ success: z.literal(true), data: z.object({ token: z.string().nullable(), available: z.boolean(), code: z.string().optional(), message: z.string().optional() }), message: z.string().optional() }) } } } },
});

registry.registerPath({
  method: 'post',
  path: '/api/auth/link-firebase',
  summary: 'Link Firebase account',
  tags: ['Auth'],
  security: [{ cookieAuth: [] }],
  request: { body: { content: { 'application/json': { schema: z.object({ idToken: z.string().min(1) }) } } } },
  responses: {
    200: { description: 'Firebase linked successfully', content: { 'application/json': { schema: z.object({ success: z.literal(true), data: z.object({ user: z.unknown() }), message: z.string().optional() }) } } },
    400: { description: 'Missing idToken', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
    401: { description: 'Invalid Firebase token', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
    403: { description: 'Email mismatch', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/auth/change-password',
  summary: 'Change password',
  tags: ['Auth'],
  security: [{ cookieAuth: [] }],
  request: { body: { content: { 'application/json': { schema: { $ref: '#/components/schemas/ChangePasswordInput' } } } } },
  responses: { 200: { description: 'Password changed', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } }, 400: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } }, 401: { description: 'Invalid current password', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } } },
});

registry.registerPath({
  method: 'post',
  path: '/api/auth/forgot-password',
  summary: 'Request password reset',
  tags: ['Auth'],
  request: { body: { content: { 'application/json': { schema: { $ref: '#/components/schemas/ForgotPasswordInput' } } } } },
  responses: { 200: { description: 'Reset email sent (if account exists)', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } } },
});

// ============================================================
// Media paths
// ============================================================

registry.registerPath({
  method: 'get',
  path: '/api/media',
  summary: 'Get all media',
  tags: ['Media'],
  responses: { 200: { description: 'List of media items', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } } },
});

registry.registerPath({
  method: 'get',
  path: '/api/media/similar',
  summary: 'Search similar media',
  tags: ['Media'],
  request: { query: z.object({ q: z.string().min(2).optional(), type: z.string().optional() }) },
  responses: { 200: { description: 'Similar media', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } } },
});

registry.registerPath({
  method: 'get',
  path: '/api/media/trailer',
  summary: 'Get trailer for media',
  tags: ['Media'],
  request: { query: z.object({ title: z.string().min(1).max(160), type: z.string().optional(), year: z.number().int().optional() }) },
  responses: { 200: { description: 'Trailer YouTube ID', content: { 'application/json': { schema: z.object({ success: z.literal(true), data: z.object({ trailerYoutubeId: z.string() }) }) } } } },
});

registry.registerPath({
  method: 'get',
  path: '/api/media/{id}',
  summary: 'Get media by ID',
  tags: ['Media'],
  request: { params: z.object({ id: z.string() }) },
  responses: { 200: { description: 'Media item', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } }, 404: { description: 'Not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } } },
});

registry.registerPath({
  method: 'post',
  path: '/api/media/lookup',
  summary: 'Lookup media by title',
  tags: ['Media'],
  request: { body: { content: { 'application/json': { schema: { $ref: '#/components/schemas/MediaLookupInput' } } } } },
  responses: { 200: { description: 'Media lookup result', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } }, 400: { description: 'Invalid title', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } } },
});

registry.registerPath({
  method: 'post',
  path: '/api/autofill',
  summary: 'Autofill media from title',
  tags: ['Media'],
  request: { body: { content: { 'application/json': { schema: { $ref: '#/components/schemas/AutofillInput' } } } } },
  responses: { 200: { description: 'Autofill result', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } } },
});

registry.registerPath({
  method: 'post',
  path: '/api/media',
  summary: 'Create media item',
  tags: ['Media'],
  security: [{ cookieAuth: [] }],
  request: { body: { content: { 'application/json': { schema: { $ref: '#/components/schemas/MediaFormInput' } } } } },
  responses: { 200: { description: 'Media created', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } }, 400: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } } },
});

registry.registerPath({
  method: 'patch',
  path: '/api/media/{id}',
  summary: 'Update media item',
  tags: ['Media'],
  security: [{ cookieAuth: [] }],
  request: { params: z.object({ id: z.string() }), body: { content: { 'application/json': { schema: { $ref: '#/components/schemas/MediaFormInput' } } } } },
  responses: { 200: { description: 'Media updated', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } }, 403: { description: 'Forbidden', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } }, 404: { description: 'Not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } } },
});

registry.registerPath({
  method: 'delete',
  path: '/api/media/{id}',
  summary: 'Delete media item',
  tags: ['Media'],
  security: [{ cookieAuth: [] }],
  request: { params: z.object({ id: z.string() }) },
  responses: { 200: { description: 'Media deleted', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } }, 403: { description: 'Forbidden', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } }, 404: { description: 'Not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } } },
});

// ============================================================
// Library paths
// ============================================================

registry.registerPath({
  method: 'get',
  path: '/api/me/library',
  summary: 'Get user library',
  tags: ['Library'],
  security: [{ cookieAuth: [] }],
  responses: { 200: { description: 'User library', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } } },
});

registry.registerPath({
  method: 'put',
  path: '/api/me/library/{mediaId}',
  summary: 'Update library entry',
  tags: ['Library'],
  security: [{ cookieAuth: [] }],
  request: { params: z.object({ mediaId: z.string() }), body: { content: { 'application/json': { schema: { $ref: '#/components/schemas/UserReviewInput' } } } } },
  responses: { 200: { description: 'Library entry updated', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } }, 400: { description: 'Invalid input', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } }, 403: { description: 'Forbidden', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } } },
});

registry.registerPath({
  method: 'delete',
  path: '/api/me/library/{mediaId}',
  summary: 'Remove from library',
  tags: ['Library'],
  security: [{ cookieAuth: [] }],
  request: { params: z.object({ mediaId: z.string() }) },
  responses: { 200: { description: 'Removed from library', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } }, 404: { description: 'Not in library', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } } },
});

// ============================================================
// Community paths
// ============================================================

registry.registerPath({
  method: 'get',
  path: '/api/community/reviews',
  summary: 'Get community reviews',
  tags: ['Community'],
  request: { query: z.object({ mediaId: z.string().optional() }) },
  responses: { 200: { description: 'Community reviews', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } } },
});

registry.registerPath({
  method: 'post',
  path: '/api/community/reviews',
  summary: 'Create community review',
  tags: ['Community'],
  security: [{ cookieAuth: [] }],
  request: { body: { content: { 'application/json': { schema: { $ref: '#/components/schemas/CommunityReviewInput' } } } } },
  responses: { 200: { description: 'Review created', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } }, 400: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } }, 403: { description: 'Comments disabled', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } } },
});

registry.registerPath({
  method: 'post',
  path: '/api/community/reviews/{id}/like',
  summary: 'Toggle like on review',
  tags: ['Community'],
  security: [{ cookieAuth: [] }],
  request: { params: z.object({ id: z.string() }) },
  responses: { 200: { description: 'Like toggled', content: { 'application/json': { schema: z.object({ success: z.literal(true), data: z.object({ liked: z.boolean(), likes: z.number() }) }) } } }, 404: { description: 'Not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } } },
});

registry.registerPath({
  method: 'get',
  path: '/api/community/stats',
  summary: 'Get community stats',
  tags: ['Community'],
  responses: { 200: { description: 'Community stats', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } } },
});

// ============================================================
// Testimonial paths
// ============================================================

registry.registerPath({
  method: 'get',
  path: '/api/testimonials',
  summary: 'Get testimonials',
  tags: ['Testimonials'],
  responses: { 200: { description: 'Testimonials list', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } } },
});

registry.registerPath({
  method: 'post',
  path: '/api/testimonials',
  summary: 'Create testimonial',
  tags: ['Testimonials'],
  security: [{ cookieAuth: [] }],
  request: { body: { content: { 'application/json': { schema: { $ref: '#/components/schemas/TestimonialInput' } } } } },
  responses: { 200: { description: 'Testimonial created', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } }, 400: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } } },
});

registry.registerPath({
  method: 'post',
  path: '/api/testimonials/{id}/like',
  summary: 'Toggle like on testimonial',
  tags: ['Testimonials'],
  security: [{ cookieAuth: [] }],
  request: { params: z.object({ id: z.string() }) },
  responses: { 200: { description: 'Like toggled', content: { 'application/json': { schema: z.object({ success: z.literal(true), data: z.object({ liked: z.boolean(), likes: z.number() }) }) } } }, 404: { description: 'Not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } } },
});

// ============================================================
// Contact paths
// ============================================================

registry.registerPath({
  method: 'post',
  path: '/api/contact',
  summary: 'Create support ticket',
  tags: ['Contact'],
  request: { body: { content: { 'application/json': { schema: { $ref: '#/components/schemas/SupportTicketInput' } } } } },
  responses: { 200: { description: 'Ticket created', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } }, 400: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } } },
});

registry.registerPath({
  method: 'get',
  path: '/api/contact',
  summary: 'Get user tickets',
  tags: ['Contact'],
  security: [{ cookieAuth: [] }],
  responses: { 200: { description: 'User tickets', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } } },
});

registry.registerPath({
  method: 'get',
  path: '/api/contact/{id}',
  summary: 'Get ticket by ID',
  tags: ['Contact'],
  security: [{ cookieAuth: [] }],
  request: { params: z.object({ id: z.string() }) },
  responses: { 200: { description: 'Ticket details', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } }, 404: { description: 'Not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } } },
});

registry.registerPath({
  method: 'patch',
  path: '/api/contact/{id}',
  summary: 'Update ticket (admin)',
  tags: ['Contact'],
  security: [{ cookieAuth: [] }],
  request: { params: z.object({ id: z.string() }), body: { content: { 'application/json': { schema: { $ref: '#/components/schemas/SupportTicketUpdateInput' } } } } },
  responses: { 200: { description: 'Ticket updated', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } }, 403: { description: 'Forbidden', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } }, 404: { description: 'Not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } } },
});

// ============================================================
// Settings paths
// ============================================================

registry.registerPath({
  method: 'get',
  path: '/api/settings/public',
  summary: 'Get public settings',
  tags: ['Settings'],
  responses: { 200: { description: 'Public settings', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } } },
});

// ============================================================
// Admin paths
// ============================================================

registry.registerPath({
  method: 'get',
  path: '/api/admin/users',
  summary: 'List users (admin)',
  tags: ['Admin'],
  security: [{ cookieAuth: [] }],
  request: { query: z.object({ search: z.string().optional(), role: z.enum(['user', 'admin', 'owner']).optional(), status: z.enum(['blocked', 'active']).optional() }) },
  responses: { 200: { description: 'Users list', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } }, 403: { description: 'Forbidden', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } } },
});

registry.registerPath({
  method: 'post',
  path: '/api/admin/users',
  summary: 'Create user (admin)',
  tags: ['Admin'],
  security: [{ cookieAuth: [] }],
  request: { body: { content: { 'application/json': { schema: { $ref: '#/components/schemas/AdminUserCreateInput' } } } } },
  responses: { 200: { description: 'User created', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } }, 400: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } }, 403: { description: 'Forbidden', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } }, 409: { description: 'Conflict', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } } },
});

registry.registerPath({
  method: 'post',
  path: '/api/admin/sync-users',
  summary: 'Sync users from Firestore',
  tags: ['Admin'],
  security: [{ cookieAuth: [] }],
  request: { body: { content: { 'application/json': { schema: z.object({ users: z.array(z.unknown()) }) } } } },
  responses: { 200: { description: 'Users synced', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } }, 400: { description: 'Empty sync', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } } },
});

registry.registerPath({
  method: 'get',
  path: '/api/admin/settings',
  summary: 'Get admin settings',
  tags: ['Admin'],
  security: [{ cookieAuth: [] }],
  responses: { 200: { description: 'Admin settings', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } } },
});

registry.registerPath({
  method: 'put',
  path: '/api/admin/settings',
  summary: 'Update admin settings',
  tags: ['Admin'],
  security: [{ cookieAuth: [] }],
  request: { body: { content: { 'application/json': { schema: { $ref: '#/components/schemas/SettingsUpdateInput' } } } } },
  responses: { 200: { description: 'Settings updated', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } }, 403: { description: 'Forbidden', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } } },
});

registry.registerPath({
  method: 'get',
  path: '/admin/tickets',
  summary: 'Get support tickets',
  tags: ['Admin'],
  security: [{ cookieAuth: [] }],
  request: { query: z.object({ search: z.string().optional(), status: z.enum(['abierto', 'en_revision', 'resuelto', 'cerrado']).optional() }) },
  responses: { 200: { description: 'Tickets list', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } } },
});

registry.registerPath({
  method: 'patch',
  path: '/admin/tickets/{id}',
  summary: 'Update ticket (admin)',
  tags: ['Admin'],
  security: [{ cookieAuth: [] }],
  request: { params: z.object({ id: z.string() }), body: { content: { 'application/json': { schema: { $ref: '#/components/schemas/SupportTicketUpdateInput' } } } } },
  responses: { 200: { description: 'Ticket updated', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } }, 404: { description: 'Not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } } },
});

registry.registerPath({
  method: 'delete',
  path: '/admin/tickets/{id}',
  summary: 'Delete ticket (admin)',
  tags: ['Admin'],
  security: [{ cookieAuth: [] }],
  request: { params: z.object({ id: z.string() }) },
  responses: { 200: { description: 'Ticket deleted', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } }, 404: { description: 'Not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } } },
});

registry.registerPath({
  method: 'get',
  path: '/admin/logs',
  summary: 'Get system logs',
  tags: ['Admin'],
  security: [{ cookieAuth: [] }],
  request: { query: z.object({ search: z.string().optional(), level: z.enum(['info', 'warning', 'error', 'security']).optional(), category: z.string().optional() }) },
  responses: { 200: { description: 'Logs', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } } },
});

registry.registerPath({
  method: 'get',
  path: '/admin/audit',
  summary: 'Get audit log',
  tags: ['Admin'],
  security: [{ cookieAuth: [] }],
  request: { query: z.object({ search: z.string().optional(), action: z.string().optional() }) },
  responses: { 200: { description: 'Audit log', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } } },
});

// ============================================================
// Owner paths
// ============================================================

registry.registerPath({
  method: 'get',
  path: '/api/owner/billing',
  summary: 'Get billing info',
  tags: ['Owner'],
  security: [{ cookieAuth: [] }],
  responses: { 200: { description: 'Billing info', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } } },
});

registry.registerPath({
  method: 'put',
  path: '/api/owner/billing',
  summary: 'Update billing',
  tags: ['Owner'],
  security: [{ cookieAuth: [] }],
  request: { body: { content: { 'application/json': { schema: z.object({ plan: z.string().optional(), paymentMethod: z.string().optional(), autoRenew: z.boolean().optional() }) } } } },
  responses: { 200: { description: 'Billing updated', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } } },
});

registry.registerPath({
  method: 'get',
  path: '/api/owner/credentials',
  summary: 'Get credentials',
  tags: ['Owner'],
  security: [{ cookieAuth: [] }],
  responses: { 200: { description: 'Credentials (masked)', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } } },
});

registry.registerPath({
  method: 'put',
  path: '/api/owner/credentials',
  summary: 'Update credentials',
  tags: ['Owner'],
  security: [{ cookieAuth: [] }],
  request: { body: { content: { 'application/json': { schema: z.record(z.string(), z.unknown()) } } } },
  responses: { 200: { description: 'Credentials updated', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } } },
});

registry.registerPath({
  method: 'post',
  path: '/api/owner/credentials/test',
  summary: 'Test credentials',
  tags: ['Owner'],
  security: [{ cookieAuth: [] }],
  request: { body: { content: { 'application/json': { schema: z.object({ type: z.string() }) } } } },
  responses: { 200: { description: 'Test result', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } } },
});

// ============================================================
// AI paths
// ============================================================

registry.registerPath({
  method: 'post',
  path: '/api/ai/assistant',
  summary: 'Ask AI assistant',
  tags: ['AI'],
  security: [{ cookieAuth: [] }],
  request: { body: { content: { 'application/json': { schema: { $ref: '#/components/schemas/AIAssistantInput' } } } } },
  responses: { 200: { description: 'AI response', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } } },
});

registry.registerPath({
  method: 'post',
  path: '/api/ai/recommendations',
  summary: 'Get CineMatch recommendations',
  tags: ['AI'],
  security: [{ cookieAuth: [] }],
  request: { body: { content: { 'application/json': { schema: { $ref: '#/components/schemas/CineMatchRequestInput' } } } } },
  responses: { 200: { description: 'CineMatch recommendations', content: { 'application/json': { schema: { $ref: '#/components/schemas/SuccessResponse' } } } } },
});

// ============================================================
// Security schemes
// ============================================================

registry.registerComponent('securitySchemes', 'cookieAuth', {
  type: 'apiKey',
  in: 'cookie',
  name: 'sl_session',
  description: 'Session cookie for authentication',
});

// ============================================================
// Export OpenAPI document
// ============================================================

export function generateOpenAPIDocument() {
  const generator = new OpenApiGeneratorV3(registry.definitions);
  return generator.generateDocument({
    openapi: '3.0.3',
    info: {
      title: 'ScreenLog / TakeVault Pro API',
      version: '1.0.0',
      description: 'API para ScreenLog Pro - Clasificador de Películas, Series y Bitácora Cinéfila',
      contact: { name: 'ScreenLog Team', email: 'soporte@takevault.app' },
      license: { name: 'Proprietary' },
    },
    servers: [
      { url: 'https://screenlogproc.ai.studio', description: 'Production' },
      { url: 'http://localhost:3000', description: 'Development' },
    ],
    security: [{ cookieAuth: [] }],
  });
}