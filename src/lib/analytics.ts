const PLAUSIBLE_DOMAIN = import.meta.env.VITE_PLAUSIBLE_DOMAIN;
const PLAUSIBLE_API_HOST = import.meta.env.VITE_PLAUSIBLE_API_HOST || 'https://plausible.io';
const ENVIRONMENT = import.meta.env.VITE_ENVIRONMENT || 'development';

let isInitialized = false;

export function initAnalytics() {
  if (isInitialized || ENVIRONMENT === 'development') {
    if (ENVIRONMENT === 'development') {
      console.log('[Analytics] Development mode - using mock tracker');
    }
    return;
  }

  if (!PLAUSIBLE_DOMAIN) {
    console.warn('[Analytics] Domain not configured, skipping initialization');
    return;
  }

  // Inject Plausible script
  const script = document.createElement('script');
  script.defer = true;
  script.dataset.domain = PLAUSIBLE_DOMAIN;
  script.dataset.api = `${PLAUSIBLE_API_HOST}/api/event`;
  script.src = `${PLAUSIBLE_API_HOST}/js/script.js`;
  document.head.appendChild(script);

  isInitialized = true;
  console.log('[Analytics] Plausible initialized for', PLAUSIBLE_DOMAIN);
}

export function trackEvent(eventName: string, props?: Record<string, string | number | boolean>) {
  if (ENVIRONMENT === 'development') {
    console.log('[Analytics:Dev]', eventName, props);
    return;
  }

  if (typeof window !== 'undefined' && (window as any).plausible) {
    (window as any).plausible(eventName, { props });
  }
}

export function trackPageview(url?: string) {
  if (ENVIRONMENT === 'development') {
    console.log('[Analytics:Dev] Pageview', url || window.location.pathname);
    return;
  }

  if (typeof window !== 'undefined' && (window as any).plausible) {
    (window as any).plausible('pageview', { u: url });
  }
}

// Predefined events for ScreenLog
export const AnalyticsEvents = {
  // Auth
  SIGN_UP: 'sign_up',
  SIGN_IN: 'sign_in',
  SIGN_OUT: 'sign_out',
  PASSWORD_RESET: 'password_reset',

  // Media
  MEDIA_CREATE: 'media_create',
  MEDIA_UPDATE: 'media_update',
  MEDIA_DELETE: 'media_delete',
  MEDIA_LOOKUP: 'media_lookup',
  AUTO_FILL: 'auto_fill',

  // Library
  LIBRARY_ADD: 'library_add',
  LIBRARY_UPDATE: 'library_update',
  LIBRARY_REMOVE: 'library_remove',
  LIBRARY_FILTER: 'library_filter',

  // Community
  REVIEW_CREATE: 'review_create',
  REVIEW_LIKE: 'review_like',
  COMMUNITY_STATS_VIEW: 'community_stats_view',

  // Testimonials
  TESTIMONIAL_CREATE: 'testimonial_create',
  TESTIMONIAL_LIKE: 'testimonial_like',

  // Contact
  TICKET_CREATE: 'ticket_create',

  // AI
  AI_ASSISTANT_QUERY: 'ai_assistant_query',
  CINEMATCH_REQUEST: 'cinematch_request',
  CINEMATCH_IMAGE_UPLOAD: 'cinematch_image_upload',

  // Admin
  ADMIN_USER_CREATE: 'admin_user_create',
  ADMIN_SETTINGS_UPDATE: 'admin_settings_update',
  ADMIN_TICKET_UPDATE: 'admin_ticket_update',

  // Owner
  OWNER_BILLING_UPDATE: 'owner_billing_update',
  OWNER_CREDENTIALS_TEST: 'owner_credentials_test',

  // Settings
  SETTINGS_UPDATE: 'settings_update',

  // Navigation
  TAB_CHANGE: 'tab_change',
  MODAL_OPEN: 'modal_open',
  MODAL_CLOSE: 'modal_close',

  // Errors
  ERROR_BOUNDARY: 'error_boundary',
  API_ERROR: 'api_error',
} as const;

export type AnalyticsEvent = typeof AnalyticsEvents[keyof typeof AnalyticsEvents];