import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { AppTab, MediaItem } from '../types';

interface UIStateContextType {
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
}

const UIStateContext = createContext<UIStateContextType | undefined>(undefined);

export function UIStateProvider({ children }: { children: React.ReactNode }) {
  const [activeTab, setActiveTab] = useState<AppTab>('inicio');
  const [selectedMediaId, setSelectedMediaId] = useState<string | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isTrailerModalOpen, setIsTrailerModalOpen] = useState(false);
  const [activeTrailerUrl, setActiveTrailerUrl] = useState<string | null>(null);
  const [isAssistantOpen, setIsAssistantOpen] = useState(false);
  const [assistantInitialPrompt, setAssistantInitialPrompt] = useState<string | null>(null);
  const [isRouletteOpen, setIsRouletteOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');
  const [isEditMediaModalOpen, setIsEditMediaModalOpen] = useState(false);
  const [mediaToEdit, setMediaToEdit] = useState<MediaItem | null>(null);
  const [isEditProfileModalOpen, setIsEditProfileModalOpen] = useState(false);
  const [isBirthdayWallOpen, setIsBirthdayWallOpen] = useState(false);
  const [isBirthdayGiftOpen, setIsBirthdayGiftOpen] = useState(false);

  const openTrailer = useCallback((youtubeIdOrUrl?: string) => {
    if (!youtubeIdOrUrl) return;
    setActiveTrailerUrl(youtubeIdOrUrl);
    setIsTrailerModalOpen(true);
  }, []);

  const closeTrailer = useCallback(() => {
    setIsTrailerModalOpen(false);
    setActiveTrailerUrl(null);
  }, []);

  const openAssistant = useCallback((initialPrompt?: string) => {
    setAssistantInitialPrompt(initialPrompt || null);
    setIsAssistantOpen(true);
  }, []);

  const closeAssistant = useCallback(() => {
    setIsAssistantOpen(false);
    setAssistantInitialPrompt(null);
  }, []);

  const openRoulette = useCallback(() => {
    setIsRouletteOpen(true);
  }, []);

  const closeRoulette = useCallback(() => {
    setIsRouletteOpen(false);
  }, []);

  const openAuthModal = useCallback((mode: 'login' | 'register' = 'login') => {
    setAuthModalMode(mode);
    setIsAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setIsAuthModalOpen(false);
  }, []);

  const openEditMediaModal = useCallback((media: MediaItem) => {
    setMediaToEdit(media);
    setIsEditMediaModalOpen(true);
    return true;
  }, []);

  const value = useMemo<UIStateContextType>(() => ({
    activeTab,
    setActiveTab,
    selectedMediaId,
    setSelectedMediaId,
    selectedMedia: null, // Set by MediaContextComposer
    isAddModalOpen,
    setIsAddModalOpen,
    isTrailerModalOpen,
    setIsTrailerModalOpen,
    activeTrailerUrl,
    openTrailer,
    closeTrailer,
    isAssistantOpen,
    setIsAssistantOpen,
    openAssistant,
    closeAssistant,
    assistantInitialPrompt,
    isRouletteOpen,
    setIsRouletteOpen,
    openRoulette,
    closeRoulette,
    isAuthModalOpen,
    authModalMode,
    openAuthModal,
    closeAuthModal,
    isEditMediaModalOpen,
    setIsEditMediaModalOpen,
    mediaToEdit,
    setMediaToEdit,
    openEditMediaModal,
    isEditProfileModalOpen,
    setIsEditProfileModalOpen,
    isBirthdayWallOpen,
    setIsBirthdayWallOpen,
    isBirthdayGiftOpen,
    setIsBirthdayGiftOpen,
  }), [
    activeTab,
    setActiveTab,
    selectedMediaId,
    setSelectedMediaId,
    isAddModalOpen,
    setIsAddModalOpen,
    isTrailerModalOpen,
    setIsTrailerModalOpen,
    activeTrailerUrl,
    openTrailer,
    closeTrailer,
    isAssistantOpen,
    setIsAssistantOpen,
    openAssistant,
    closeAssistant,
    assistantInitialPrompt,
    isRouletteOpen,
    setIsRouletteOpen,
    openRoulette,
    closeRoulette,
    isAuthModalOpen,
    authModalMode,
    openAuthModal,
    closeAuthModal,
    isEditMediaModalOpen,
    setIsEditMediaModalOpen,
    mediaToEdit,
    setMediaToEdit,
    openEditMediaModal,
    isEditProfileModalOpen,
    setIsEditProfileModalOpen,
    isBirthdayWallOpen,
    setIsBirthdayWallOpen,
    isBirthdayGiftOpen,
    setIsBirthdayGiftOpen,
  ]);

  return (
    <UIStateContext.Provider value={value}>
      {children}
    </UIStateContext.Provider>
  );
}

export function useUIState() {
  const context = useContext(UIStateContext);
  if (!context) {
    throw new Error('useUIState must be used within a UIStateProvider');
  }
  return context;
}