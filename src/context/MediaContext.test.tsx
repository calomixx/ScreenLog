import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../lib/firebase', () => ({
  auth: {
    currentUser: null,
    authStateReady: vi.fn().mockResolvedValue(undefined),
  },
  db: {},
  doesFirebaseUserMatchAccount: vi.fn().mockReturnValue(false),
  subscribeToCatalogMedia: vi.fn(() => () => {}),
  saveCatalogMediaToFirestore: vi.fn().mockResolvedValue(true),
  deleteCatalogMediaFromFirestore: vi.fn().mockResolvedValue(undefined),
  loadCommunityReviewsFromFirestore: vi.fn().mockResolvedValue([]),
  publishCommunityReviewToFirestore: vi.fn().mockResolvedValue(undefined),
  syncFirebaseUserProfile: vi.fn().mockResolvedValue(undefined),
  googleProvider: {},
  signInWithPopup: vi.fn(),
  signOut: vi.fn().mockResolvedValue(undefined),
  onAuthStateChanged: vi.fn(() => () => {}),
}));

vi.mock('../lib/firestore', () => ({
  getSystemConfig: vi.fn().mockResolvedValue(null),
  subscribeToSystemConfig: vi.fn(() => () => {}),
  FirebaseSessionMissingError: class extends Error {},
  maybeMigrateServerLibrary: vi.fn().mockResolvedValue(undefined),
  migrateLegacyLibraryForUser: vi.fn().mockResolvedValue(undefined),
  removeLibraryEntryFromFirestore: vi.fn().mockResolvedValue(undefined),
  saveLibraryEntryToFirestore: vi.fn().mockResolvedValue(undefined),
  subscribeToUserLibrary: vi.fn(() => () => {}),
}));

vi.mock('../lib/firestore/systemConfig', () => ({
  getSystemConfig: vi.fn().mockResolvedValue(null),
  subscribeToSystemConfig: vi.fn(() => () => {}),
}));

import { AuthProvider } from './AuthContext';
import { MediaProvider, useMedia } from './MediaContext';

function MediaProbe() {
  const media = useMedia();
  const requiredFns = [
    'showToast',
    'addCustomMedia',
    'updateMediaItem',
    'restoreMediaItem',
    'undoLastMediaChange',
    'deleteMediaItem',
    'addCommunityComment',
    'toggleCommentLike',
    'submitDetailedVote',
    'updateUserProfile',
    'updateUserReview',
    'updateMediaStatus',
    'removeFromMyList',
  ] as const;

  const missing = requiredFns.filter((fn) => typeof media[fn] !== 'function');
  return <div data-testid="probe">{missing.length === 0 ? 'ok' : missing.join(',')}</div>;
}

describe('MediaProvider composition', () => {
  it('renders ToastProvider outside UserLibraryProvider and MediaCatalogProvider without throwing', () => {
    render(
      <AuthProvider>
        <MediaProvider>
          <MediaProbe />
        </MediaProvider>
      </AuthProvider>,
    );

    expect(screen.getByTestId('probe').textContent).toBe('ok');
  });
});
