import React, { useContext, useMemo } from 'react';
import { MediaCatalogProvider, useMediaCatalog as useMediaCatalogInternal } from './MediaCatalogContext';
import { UserLibraryProvider, useUserLibrary as useUserLibraryInternal } from './UserLibraryContext';
import { UIStateProvider, useUIState as useUIStateInternal } from './UIStateContext';
import { ToastProvider, useToast as useToastInternal } from './ToastContext';
import { useAuth } from './AuthContext';
import type { MediaItem, UserReview, WatchStatus, AppTab, UserProfile } from '../types';

// Re-export types
export type { AppTab, MediaItem, UserReview, WatchStatus, UserProfile } from '../types';

// Compatibility context that composes all atomic contexts
// This maintains the exact same API as the old MediaContext

interface MediaContextType {
  // From MediaCatalogContext
  mediaList: MediaItem[];
  featuredMedia: MediaItem[];
  topClassifiedMedia: MediaItem[];
  mostAddedMedia: MediaItem[];
  isLoading: boolean;
  error: string | null;
  filters: any;
  setFilters: (filters: Partial<any>) => void;
  resetFilters: () => void;
  filteredMedia: MediaItem[];
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  refreshCatalog: () => Promise<void>;

  // From UserLibraryContext
  userReviews: Record<string, UserReview>;
  myListEntries: { media: MediaItem; review: UserReview }[];
  statusCounts: { all: number; pendiente: number; en_proceso: number; terminada: number };
  isHydrated: boolean;
  isSyncing: boolean;
  lastSyncTime: string | null;
  updateUserReview: (review: UserReview) => void;
  updateMediaStatus: (mediaId: string, status: WatchStatus) => void;
  removeFromMyList: (mediaId: string) => void;
  syncOfflineQueue: () => Promise<{ success: boolean; syncedCount: number }>;
  exportLocalBackup: () => void;
  importLocalBackup: (file: File) => Promise<{ success: boolean; message: string; count: number }>;
  clearLocalData: () => void;
  getReview: (mediaId: string) => UserReview | undefined;

  // From UIStateContext
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  selectedMediaId: string | null;
  setSelectedMediaId: (id: string | null) => void;
  selectedMedia: MediaItem | null;
  isAddModalOpen: boolean;
  setIsAddModalOpen: (open: boolean) => void;
  isTrailerModalOpen: boolean;
  setIsTrailerModalOpen: (open: boolean) => void;
  activeTrailerUrl: string | null;
  openTrailer: (youtubeIdOrUrl?: string) => void;
  closeTrailer: () => void;
  isAssistantOpen: boolean;
  setIsAssistantOpen: (open: boolean) => void;
  openAssistant: (initialPrompt?: string) => void;
  closeAssistant: () => void;
  assistantInitialPrompt: string | null;
  isRouletteOpen: boolean;
  setIsRouletteOpen: (open: boolean) => void;
  openRoulette: () => void;
  closeRoulette: () => void;
  isAuthModalOpen: boolean;
  authModalMode: 'login' | 'register';
  openAuthModal: (mode?: 'login' | 'register') => void;
  closeAuthModal: () => void;
  isEditMediaModalOpen: boolean;
  setIsEditMediaModalOpen: (open: boolean) => void;
  mediaToEdit: MediaItem | null;
  setMediaToEdit: (media: MediaItem | null) => void;
  openEditMediaModal: (media: MediaItem) => boolean;
  isEditProfileModalOpen: boolean;
  setIsEditProfileModalOpen: (open: boolean) => void;
  isBirthdayWallOpen: boolean;
  setIsBirthdayWallOpen: (open: boolean) => void;
  isBirthdayGiftOpen: boolean;
  setIsBirthdayGiftOpen: (open: boolean) => void;
  toastMessage: { text: string; type?: 'success' | 'info' | 'warning' } | null;
  showToast: (text: string, type?: 'success' | 'info' | 'warning') => void;
  dismissToast: () => void;

  // From AuthContext (via useAuth)
  currentUser: UserProfile | null;
  usersList: UserProfile[];
  login: (email: string, password?: string) => Promise<{ success: boolean; message?: string }>;
  register: (userData: {
    name: string;
    username?: string;
    email: string;
    password?: string;
    avatar?: string;
    favoriteGenres?: string[];
    bio?: string;
    role?: UserProfile['role'];
  }) => Promise<{ success: boolean; message?: string }>;
  logout: () => void;
  updateProfile: (data: Partial<UserProfile>) => Promise<{ success: boolean; message?: string }>;
  setUserName: (name: string) => void;
  userName: string;
  userAvatar: string;
  firebaseUid: string | null;
  syncedWithFirebase: boolean;
  justLoggedOut: boolean;
  isGuest: boolean;
  isWorkspaceGuest: boolean;
  enterGuestWorkspace: () => void;
  requestLogin: (mode?: 'login' | 'register') => void;
  clearLogoutNotice: () => void;
  settings: any;
  linkFirebaseSession: (password: string) => Promise<{ success: boolean; message?: string }>;
  loginWithGoogle: () => Promise<{ success: boolean; message?: string }>;
  setupOwner: (data: { name: string; username?: string; email: string; password: string }) => Promise<{ success: boolean; message?: string }>;
  logoutAll: () => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<{ success: boolean; message?: string }>;
  refresh: () => Promise<void>;
  continueAsGuest: () => void;
  exitToPublic: (markLoggedOut?: boolean) => void;
  clearErrorState: () => void;

  // Toast (new system)
  toasts: any[];
}

// Provider that composes all atomic providers
export function MediaProvider({ children }: { children: React.ReactNode }) {
  return (
    <MediaCatalogProvider>
      <UserLibraryProvider>
        <UIStateProvider>
          <ToastProvider>
            <MediaContextComposer>{children}</MediaContextComposer>
          </ToastProvider>
        </UIStateProvider>
      </UserLibraryProvider>
    </MediaCatalogProvider>
  );
}

// Internal component that has access to all contexts
function MediaContextComposer({ children }: { children: React.ReactNode }) {
  const catalog = useMediaCatalogInternal();
  const library = useUserLibraryInternal();
  const ui = useUIStateInternal();
  const auth = useAuth(); // Use existing AuthContext
  const toast = useToastInternal();

  // Build value object directly (dependencies are stable context references)
  const value: MediaContextType = {
    // MediaCatalogContext
    mediaList: catalog.mediaList,
    featuredMedia: catalog.featuredMedia,
    topClassifiedMedia: catalog.topClassifiedMedia,
    mostAddedMedia: catalog.mostAddedMedia,
    isLoading: catalog.isLoading,
    error: catalog.error,
    filters: catalog.filters,
    setFilters: catalog.setFilters,
    resetFilters: catalog.resetFilters,
    filteredMedia: catalog.filteredMedia,
    searchQuery: catalog.searchQuery,
    setSearchQuery: catalog.setSearchQuery,
    refreshCatalog: catalog.refreshCatalog,

    // UserLibraryContext
    userReviews: library.userReviews,
    myListEntries: library.myListEntries,
    statusCounts: library.statusCounts,
    isHydrated: library.isHydrated,
    isSyncing: library.isSyncing,
    lastSyncTime: library.lastSyncTime,
    updateUserReview: library.updateUserReview,
    updateMediaStatus: library.updateMediaStatus,
    removeFromMyList: library.removeFromMyList,
    syncOfflineQueue: library.syncOfflineQueue,
    exportLocalBackup: library.exportLocalBackup,
    importLocalBackup: library.importLocalBackup,
    clearLocalData: library.clearLocalData,
    getReview: library.getReview,

    // UIStateContext
    activeTab: ui.activeTab,
    setActiveTab: ui.setActiveTab,
    selectedMediaId: ui.selectedMediaId,
    setSelectedMediaId: ui.setSelectedMediaId,
    selectedMedia: catalog.mediaList.find(m => m.id === ui.selectedMediaId) || null,
    isAddModalOpen: ui.isAddModalOpen,
    setIsAddModalOpen: ui.setIsAddModalOpen,
    isTrailerModalOpen: ui.isTrailerModalOpen,
    setIsTrailerModalOpen: ui.setIsTrailerModalOpen,
    activeTrailerUrl: ui.activeTrailerUrl,
    openTrailer: ui.openTrailer,
    closeTrailer: ui.closeTrailer,
    isAssistantOpen: ui.isAssistantOpen,
    setIsAssistantOpen: ui.setIsAssistantOpen,
    openAssistant: ui.openAssistant,
    closeAssistant: ui.closeAssistant,
    assistantInitialPrompt: ui.assistantInitialPrompt,
    isRouletteOpen: ui.isRouletteOpen,
    setIsRouletteOpen: ui.setIsRouletteOpen,
    openRoulette: ui.openRoulette,
    closeRoulette: ui.closeRoulette,
    isAuthModalOpen: ui.isAuthModalOpen,
    authModalMode: ui.authModalMode,
    openAuthModal: ui.openAuthModal,
    closeAuthModal: ui.closeAuthModal,
    isEditMediaModalOpen: ui.isEditMediaModalOpen,
    setIsEditMediaModalOpen: ui.setIsEditMediaModalOpen,
    mediaToEdit: ui.mediaToEdit,
    setMediaToEdit: ui.setMediaToEdit,
    openEditMediaModal: ui.openEditMediaModal,
    isEditProfileModalOpen: ui.isEditProfileModalOpen,
    setIsEditProfileModalOpen: ui.setIsEditProfileModalOpen,
    isBirthdayWallOpen: ui.isBirthdayWallOpen,
    setIsBirthdayWallOpen: ui.setIsBirthdayWallOpen,
    isBirthdayGiftOpen: ui.isBirthdayGiftOpen,
    setIsBirthdayGiftOpen: ui.setIsBirthdayGiftOpen,
    toastMessage: toast.toasts[0] ? { text: toast.toasts[0].text, type: toast.toasts[0].type } : null,
    showToast: toast.showToast,
    dismissToast: () => toast.toasts[0] && toast.dismissToast(toast.toasts[0].id),

    // AuthContext (via useAuth)
    currentUser: auth.currentUser,
    usersList: [],
    login: async (email: string, password?: string) => {
      const result = await auth.login(email, password || '');
      return { success: result.success, message: result.message };
    },
    register: async (userData: any) => {
      const result = await auth.register({
        name: userData.name,
        username: userData.username,
        email: userData.email,
        password: userData.password,
        avatar: userData.avatar,
      });
      return { success: result.success, message: result.message };
    },
    logout: auth.logout,
    updateProfile: async (data: Partial<UserProfile>) => {
      const result = await auth.updateProfile(data);
      return { success: result.success, message: result.message };
    },
    setUserName: (name: string) => auth.currentUser && auth.updateProfile({ name: name.trim() }),
    userName: auth.currentUser?.name || '',
    userAvatar: auth.currentUser?.avatar || '',
    firebaseUid: auth.firebaseUid,
    syncedWithFirebase: auth.currentUser?.syncedWithFirebase ?? false,
    justLoggedOut: auth.justLoggedOut,
    isGuest: auth.isGuest,
    isWorkspaceGuest: auth.isWorkspaceGuest,
    enterGuestWorkspace: auth.enterGuestWorkspace,
    requestLogin: auth.requestLogin,
    clearLogoutNotice: auth.clearLogoutNotice,
    settings: auth.settings,
    linkFirebaseSession: auth.linkFirebaseSession,
    loginWithGoogle: auth.loginWithGoogle,
    setupOwner: auth.setupOwner,
    logoutAll: auth.logoutAll,
    changePassword: auth.changePassword,
    refresh: auth.refresh,
    continueAsGuest: auth.continueAsGuest,
    exitToPublic: auth.exitToPublic,
    clearErrorState: auth.clearErrorState,

    // Toast (new system)
    toasts: toast.toasts,
  };

  return (
    <MediaContext.Provider value={value}>
      {children}
    </MediaContext.Provider>
  );
}

// Create the context (for compatibility)
const MediaContext = React.createContext<MediaContextType | undefined>(undefined);

// Compatibility hook - use this in existing components
export function useMedia() {
  const context = useContext(MediaContext);
  if (!context) {
    throw new Error('useMedia must be used within a MediaProvider');
  }
  return context;
}

// Also export the atomic hooks for new code
export { useMediaCatalog } from './MediaCatalogContext';
export { useUserLibrary, useMyList, useReviews } from './UserLibraryContext';
export { useUIState } from './UIStateContext';
export { useToast } from './ToastContext';
// export { useCineMatch } from '../hooks/useCineMatch';
// export { useOfflineSync } from '../hooks/useOfflineSync';
// export { useFirebase, useFirebaseAuth, useFirestore, useFirebaseFunctions, useFirebaseStorage } from '../hooks/useFirebase';
export { useModalA11y } from '../hooks/useModalA11y';

// For backward compatibility - some components might import these directly
export { canEditCatalog } from './AuthContext';