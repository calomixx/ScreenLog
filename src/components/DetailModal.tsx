import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Star,
  Play,
  Calendar,
  User,
  Tv,
  Clock,
  Bookmark,
  Check,
  MessageSquare,
  ThumbsUp,
  ThumbsDown,
  Send,
  Sliders,
  Share2,
  Edit3,
  Sparkles,
  RotateCcw,
  Film,
  Award,
  Layers,
  Heart,
  Trash2,
  AlertTriangle,
  ShieldCheck,
  ExternalLink,
  Quote,
  Tag,
  Smile,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import {
  MediaItem,
  UserReview,
  WatchStatus,
  RewatchChoice,
  EvaluationTag,
  isSystemMonitorUser,
} from '../types';
import { useMedia } from '../context/MediaContext';
import { useAuth } from '../context/AuthContext';
import { RatingStars } from './RatingStars';
import { WatchProvidersTab } from './WatchProvidersTab';
import { getMediaTypeLabel } from '../lib/mediaLabels';
import { useModalA11y } from '../hooks/useModalA11y';
import { FALLBACK_BACKDROP, FALLBACK_POSTER, handleImageError } from '../lib/imageFallback';
import { extractYouTubeId } from '../lib/validation';
import { apiRequest } from '../lib/api';
import { PLATFORM_OPTIONS } from '../constants/platforms';

const EVALUATION_PRESETS: EvaluationTag[] = [
  'Obra Maestra (10/10)',
  'Excelente (9/10)',
  'Muy Buena (8/10)',
  'Buena (7/10)',
  'Entretenida (6/10)',
  'Pasable / Regular (5/10)',
  'Mediocre (4/10)',
  'Mala (2-3/10)',
  'Pérdida de tiempo (1/10)',
];

const CINEPHILE_TAG_OPTIONS = [
  'Giro inesperado 🤯',
  'Visualmente hipnótica ✨',
  'Banda sonora épica 🎶',
  'Actuación de Óscar 🏆',
  'Tensión constante ⏱️',
  'Final polémico ⚡',
  'Lloré a mares 😭',
  'Para ver repetidas veces 🔁',
  'Clásico de culto 👑',
  'Guión brillante 📜',
  'Risas garantizadas 😂',
  'Atmósfera oscura 🌑',
];

const MOOD_OPTIONS = [
  '🍿 Noche de palomitas',
  '🧠 Para reflexionar y debatir',
  '😭 Para llorar a gusto',
  '⚡ Adrenalina pura y acción',
  '❤️ En pareja',
  '👥 Con amigos',
  '😴 Para desconectar la mente',
  '🕯️ A oscuras en silencio',
];

const REWATCH_OPTIONS: { value: RewatchChoice; label: string; icon: string }[] = [
  { value: 'si_totalmente', label: '¡Sí, totalmente!', icon: '🤩' },
  { value: 'quizas', label: 'Quizás en el futuro', icon: '🤔' },
  { value: 'no_suficiente', label: 'No, una vez fue suficiente', icon: '👌' },
  { value: 'jamas', label: 'Jamás', icon: '🙅‍♂️' },
];

const STATUS_OPTIONS: {
  id: WatchStatus;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  activeClass: string;
  activeBorder: string;
  hoverColor: string;
}[] = [
  {
    id: 'pendiente',
    label: 'Pendiente',
    icon: Bookmark,
    activeClass: 'bg-sky-500 text-slate-950 shadow-md shadow-sky-500/25 font-bold',
    activeBorder: 'border-sky-400',
    hoverColor: 'hover:text-sky-300 hover:border-sky-500/40 hover:bg-sky-500/10',
  },
  {
    id: 'en_proceso',
    label: 'En proceso',
    icon: Clock,
    activeClass: 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/25 font-bold',
    activeBorder: 'border-amber-400',
    hoverColor: 'hover:text-amber-300 hover:border-amber-500/40 hover:bg-amber-500/10',
  },
  {
    id: 'terminada',
    label: 'Terminada',
    icon: Check,
    activeClass: 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/25 font-bold',
    activeBorder: 'border-emerald-400',
    hoverColor: 'hover:text-emerald-300 hover:border-emerald-500/40 hover:bg-emerald-500/10',
  },
];

export const DetailModal: React.FC = () => {
  const {
    selectedMedia,
    setSelectedMediaId,
    userReviews,
    updateUserReview,
    updateMediaStatus,
    removeFromMyList,
    addCommunityComment,
    toggleCommentLike,
    submitDetailedVote,
    openTrailer,
    currentUser,
    openEditMediaModal,
    deleteMediaItem,
    showToast,
  } = useMedia();

  const [activeTab, setActiveTab] = useState<
    'info' | 'trailer' | 'resena' | 'votaciones' | 'comentarios' | 'donde_ver'
  >('info');
  // Tráiler resuelto bajo demanda cuando la ficha no trae trailerYoutubeId.
  const [resolvedTrailerId, setResolvedTrailerId] = useState('');
  const [isResolvingTrailer, setIsResolvingTrailer] = useState(false);
  const [trailerLookupFailed, setTrailerLookupFailed] = useState(false);
  const trailerRequestRef = useRef(0);
  const [commentText, setCommentText] = useState('');
  const [commentRating, setCommentRating] = useState(5);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const { settings } = useAuth();
  const isCatalogAdmin = currentUser?.role === 'admin' || currentUser?.role === 'owner';
  const isMonitor = isSystemMonitorUser(currentUser);
  const ratingBoxes = settings.ratingBoxes;
  const commentsEnabled =
    settings.modules?.comentarios !== false && settings.communityCommentsEnabled !== false;

  // Tab scroll position preservation & body scroll-lock
  const contentContainerRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLDivElement>(null);
  const tabScrollsRef = useRef<Record<string, number>>({});

  useEffect(() => {
    if (selectedMedia) {
      const originalOverflow = document.body.style.overflow;
      const originalPaddingRight = document.body.style.paddingRight;
      const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;

      document.body.style.overflow = 'hidden';
      if (scrollbarWidth > 0) {
        document.body.style.paddingRight = `${scrollbarWidth}px`;
      }

      // Reset scroll for the new media modal
      tabScrollsRef.current = {};
      if (contentContainerRef.current) {
        contentContainerRef.current.scrollTop = 0;
      }

      return () => {
        document.body.style.overflow = originalOverflow;
        document.body.style.paddingRight = originalPaddingRight;
      };
    }
  }, [selectedMedia?.id]);

  const handleTabChange = (
    newTab: 'info' | 'trailer' | 'resena' | 'votaciones' | 'comentarios' | 'donde_ver'
  ) => {
    if (contentContainerRef.current) {
      tabScrollsRef.current[activeTab] = contentContainerRef.current.scrollTop;
    }
    setActiveTab(newTab);

    // Restore saved scroll position smoothly without page jumping
    setTimeout(() => {
      if (contentContainerRef.current) {
        const heroHeight = heroRef.current?.offsetHeight || 220;
        const currentScroll = contentContainerRef.current.scrollTop;
        let targetScroll = tabScrollsRef.current[newTab];

        // If tab hasn't been visited yet, but user already scrolled past the hero,
        // keep the sticky tabs neatly pinned at top
        if (targetScroll === undefined) {
          targetScroll = currentScroll > heroHeight ? heroHeight : 0;
        }

        contentContainerRef.current.scrollTop = targetScroll;
      }
    }, 0);
  };

  // Community detailed vote state
  const [userDetailedVote, setUserDetailedVote] = useState({
    script: 9,
    acting: 9,
    soundtrack: 9,
    visuals: 9,
    direction: 9,
    pacing: 9,
    emotionalImpact: 9,
  });
  const [hasVotedDetailed, setHasVotedDetailed] = useState(false);

  // Personal Review Form State
  const currentReview = selectedMedia ? userReviews[selectedMedia.id] : undefined;
  const [isCustomPlatform, setIsCustomPlatform] = useState(false);
  const [customPlatformValue, setCustomPlatformValue] = useState('');

  const [reviewForm, setReviewForm] = useState<UserReview>({
    mediaId: '',
    status: 'pendiente',
    stars: 4.5,
    year: new Date().getFullYear(),
    genres: [],
    evaluation: 'Excelente (9/10)',
    critique: '',
    director: '',
    watchedDate: new Date().toISOString().split('T')[0],
    platform: 'Netflix',
    wouldRewatch: 'si_totalmente',
    favoriteMoment: '',
    scriptRating: 9,
    actingRating: 9,
    directionRating: 9,
    soundtrackRating: 9,
    cinematographyRating: 9,
    pacingRating: 9,
    emotionalImpact: 9,
    shortVerdict: '',
    favoriteCharacter: '',
    quote: '',
    recommendation: 'si',
    moodRecommendation: '',
    tags: [],
    updatedAt: new Date().toISOString(),
  });

  const [saveSuccessMsg, setSaveSuccessMsg] = useState(false);
  const [saveErrorMsg, setSaveErrorMsg] = useState('');
  const [isSavingReview, setIsSavingReview] = useState(false);
  const saveFeedbackTimerRef = useRef<number | null>(null);
  const saveFeedbackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return () => {
      if (saveFeedbackTimerRef.current !== null) {
        window.clearTimeout(saveFeedbackTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (saveSuccessMsg || saveErrorMsg) {
      saveFeedbackRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [saveSuccessMsg, saveErrorMsg]);

  // Synchronize reviewForm when a new media is selected (ONLY on selectedMedia?.id change)
  useEffect(() => {
    if (selectedMedia) {
      const existing = userReviews[selectedMedia.id];
      const initialPlatform = existing?.platform || selectedMedia.defaultPlatform || 'Netflix';
      const isPredefined = PLATFORM_OPTIONS.slice(0, -1).includes(initialPlatform);

      if (!isPredefined && initialPlatform) {
        setIsCustomPlatform(true);
        setCustomPlatformValue(initialPlatform === 'Otra' ? '' : initialPlatform);
      } else {
        setIsCustomPlatform(false);
        setCustomPlatformValue('');
      }

      if (existing) {
        setReviewForm({
          ...existing,
          genres: existing.genres || selectedMedia.genres || [],
          year: existing.year || selectedMedia.year || new Date().getFullYear(),
          director: existing.director || selectedMedia.director || '',
          platform: existing.platform || selectedMedia.defaultPlatform || 'Netflix',
          scriptRating: existing.scriptRating ?? 9,
          actingRating: existing.actingRating ?? 9,
          directionRating: existing.directionRating ?? 9,
          soundtrackRating: existing.soundtrackRating ?? 9,
          cinematographyRating: existing.cinematographyRating ?? 9,
          pacingRating: existing.pacingRating ?? 9,
          emotionalImpact: existing.emotionalImpact ?? 9,
          shortVerdict: existing.shortVerdict || '',
          favoriteCharacter: existing.favoriteCharacter || '',
          quote: existing.quote || '',
          recommendation: existing.recommendation || 'si',
          moodRecommendation: existing.moodRecommendation || '',
          tags: existing.tags || [],
        });
      } else {
        setReviewForm({
          mediaId: selectedMedia.id,
          status: 'pendiente',
          stars: 4.5,
          year: selectedMedia.year || new Date().getFullYear(),
          genres: selectedMedia.genres || [],
          evaluation: 'Excelente (9/10)',
          critique: '',
          director: selectedMedia.director || '',
          watchedDate: new Date().toISOString().split('T')[0],
          platform: selectedMedia.defaultPlatform || 'Netflix',
          wouldRewatch: 'si_totalmente',
          favoriteMoment: '',
          scriptRating: 9,
          actingRating: 9,
          directionRating: 9,
          soundtrackRating: 9,
          cinematographyRating: 9,
          pacingRating: 9,
          emotionalImpact: 9,
          shortVerdict: '',
          favoriteCharacter: '',
          quote: '',
          recommendation: 'si',
          moodRecommendation: '',
          tags: [],
          updatedAt: new Date().toISOString(),
        });
      }
      setActiveTab('info');
      setHasVotedDetailed(false);
      setResolvedTrailerId('');
      setIsResolvingTrailer(false);
      setTrailerLookupFailed(false);
      trailerRequestRef.current += 1;
      if (contentContainerRef.current) {
        contentContainerRef.current.scrollTop = 0;
      }
    }
  }, [selectedMedia?.id]);

  // Si el título no tiene tráiler guardado, intentamos resolverlo con TMDB
  // para poder reproducirlo aquí mismo en lugar de mandar al usuario a YouTube.
  useEffect(() => {
    if (activeTab !== 'trailer' || !selectedMedia) return;
    if (
      selectedMedia.trailerYoutubeId ||
      resolvedTrailerId ||
      isResolvingTrailer ||
      trailerLookupFailed
    )
      return;

    const requestId = trailerRequestRef.current + 1;
    trailerRequestRef.current = requestId;
    setIsResolvingTrailer(true);
    setTrailerLookupFailed(false);

    const params = new URLSearchParams({ title: selectedMedia.title });
    if (selectedMedia.type) params.set('type', selectedMedia.type);
    if (selectedMedia.year) params.set('year', String(selectedMedia.year));

    apiRequest<{ trailerYoutubeId?: string }>(`/api/media/trailer?${params.toString()}`)
      .then(data => {
        if (trailerRequestRef.current !== requestId) return;
        if (data?.trailerYoutubeId) setResolvedTrailerId(data.trailerYoutubeId);
        else setTrailerLookupFailed(true);
      })
      .catch(() => {
        if (trailerRequestRef.current === requestId) setTrailerLookupFailed(true);
      })
      .finally(() => {
        if (trailerRequestRef.current === requestId) setIsResolvingTrailer(false);
      });
  }, [activeTab, selectedMedia, resolvedTrailerId, isResolvingTrailer, trailerLookupFailed]);

  const dialogRef = useModalA11y<HTMLDivElement>(() => setSelectedMediaId(null));

  if (!selectedMedia) return null;

  const handleStatusClick = (status: WatchStatus) => {
    if (currentReview?.status === status) {
      removeFromMyList(selectedMedia.id);
      setReviewForm(prev => ({ ...prev, status: 'pendiente' }));
      return;
    }
    updateMediaStatus(selectedMedia.id, status);
    setReviewForm(prev => ({ ...prev, status }));
    if (status === 'terminada') {
      setActiveTab('resena');
    }
  };

  const handleSaveReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingReview) return;
    if (isMonitor) {
      showToast('Daemon es Superusuario de Monitoreo y Soporte; no administra lista personal.', 'info');
      return;
    }

    setSaveSuccessMsg(false);
    setSaveErrorMsg('');
    if (saveFeedbackTimerRef.current !== null) {
      window.clearTimeout(saveFeedbackTimerRef.current);
      saveFeedbackTimerRef.current = null;
    }

    const finalPlatform =
      isCustomPlatform && customPlatformValue.trim()
        ? customPlatformValue.trim()
        : reviewForm.platform || 'Otra';

    setIsSavingReview(true);
    try {
      const result = await updateUserReview({
        ...reviewForm,
        platform: finalPlatform,
        mediaId: selectedMedia.id,
      });
      if (!result.success) {
        setSaveErrorMsg(result.message || 'No se pudo guardar tu reseña. Inténtalo de nuevo.');
        return;
      }
      setSaveSuccessMsg(true);
      saveFeedbackTimerRef.current = window.setTimeout(() => {
        setSaveSuccessMsg(false);
        saveFeedbackTimerRef.current = null;
      }, 5000);
    } catch (err) {
      setSaveErrorMsg(
        err instanceof Error
          ? err.message
          : 'No se pudo guardar tu reseña. Inténtalo de nuevo.',
      );
    } finally {
      setIsSavingReview(false);
    }
  };

  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (commentText.trim()) {
      addCommunityComment(selectedMedia.id, commentText, commentRating);
      setCommentText('');
      setCommentRating(5);
    }
  };

  const handleSendDetailedVote = () => {
    submitDetailedVote(selectedMedia.id, userDetailedVote);
    setHasVotedDetailed(true);
  };

  const handleShare = () => {
    navigator.clipboard?.writeText(window.location.href);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-black/90 flex items-end sm:items-center justify-center p-0 sm:p-4 md:p-6"
      onClick={e => {
        if (e.target === e.currentTarget) {
          setSelectedMediaId(null);
        }
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={selectedMedia ? `Ficha de ${selectedMedia.title}` : 'Ficha del título'}
        tabIndex={-1}
        className="relative w-full max-w-5xl outline-none"
      >
        {/* DYNAMIC AMBILIGHT AURA PARA LA FICHA: Difusión suave y sin límites duros */}
        <div
          className="pointer-events-none absolute -inset-10 sm:-inset-24 lg:-inset-36 z-0 opacity-70 transition-opacity duration-500"
          aria-hidden="true"
        >
          <img
            src={selectedMedia.backdropUrl || selectedMedia.posterUrl}
            alt=""
            loading="lazy"
            decoding="async"
            onError={event => handleImageError(event, FALLBACK_BACKDROP)}
            className="w-full h-full object-cover scale-125 blur-[100px] sm:blur-[140px] md:blur-[180px] saturate-200 brightness-125 opacity-75"
            referrerPolicy="no-referrer"
          />
        </div>

        <div
          id="detail-modal-container"
          className="relative z-10 w-full bg-[#141416]/90 backdrop-blur-xl border border-white/10 ring-1 ring-white/5 rounded-t-3xl rounded-b-none sm:rounded-3xl overflow-hidden shadow-2xl shadow-black/95 text-slate-100 flex flex-col h-[94dvh] sm:h-[90vh] md:h-[92vh] pb-[env(safe-area-inset-bottom)] sm:pb-0"
        >
          {/* Floating Top-Right Action Controls (Close, Share, Admin Edit) - Always accessible */}
          <div className="absolute top-3 right-3 sm:top-4 sm:right-4 flex items-center gap-1.5 sm:gap-2 z-40 pointer-events-auto">
            {isCatalogAdmin && (
              <div className="flex items-center gap-1 bg-black/80 p-1 rounded-full border border-white/20 backdrop-blur-md shadow-lg">
                <button
                  type="button"
                  onClick={() => openEditMediaModal(selectedMedia)}
                  className="px-2.5 py-1 rounded-full bg-amber-500/15 hover:bg-amber-500/30 border border-amber-500/30 text-amber-300 text-xs font-semibold flex items-center gap-1 transition-all"
                  title="Editar ficha en el catálogo"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Editar</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowDeleteConfirm(true)}
                  className="p-1.5 rounded-full bg-rose-500/15 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/30 hover:border-rose-500 transition-all"
                  title="Quitar / Eliminar del catálogo"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <button
              onClick={handleShare}
              className="p-2 sm:p-2.5 rounded-full bg-black/70 hover:bg-white/10 text-slate-200 border border-white/15 backdrop-blur-md shadow-lg transition-colors"
              title="Copiar enlace"
            >
              <Share2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
            {copiedLink && (
              <span className="absolute top-10 sm:top-12 right-0 bg-rose-600 text-white text-xs font-bold px-2 py-1 rounded shadow">
                ¡Copiado!
              </span>
            )}
            <button
              id="detail-modal-close-btn"
              onClick={() => setSelectedMediaId(null)}
              className="p-2 sm:p-2.5 rounded-full bg-black/70 hover:bg-rose-600 hover:text-white text-slate-200 border border-white/15 backdrop-blur-md shadow-lg transition-colors"
              title="Cerrar ventana"
            >
              <X className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>

          {/* Main Unified Smooth Scroll Container */}
          <div
            ref={contentContainerRef}
            id="detail-modal-body-content"
            className="w-full flex-1 overflow-y-auto overscroll-contain bg-[#141416] relative text-slate-100"
          >
            {/* Subtle ambient backdrop wash across modal body so colors flow completely */}
            <div className="pointer-events-none absolute inset-0 z-0 opacity-15 overflow-hidden">
              <img
                src={selectedMedia.backdropUrl || selectedMedia.posterUrl}
                alt=""
                loading="lazy"
                decoding="async"
                onError={event => handleImageError(event, FALLBACK_BACKDROP)}
                className="w-full h-full object-cover blur-3xl scale-110 saturate-150"
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#141416]/75 to-[#141416]" />
            </div>

            {/* Collapsible Hero Header (Naturally scrolls up and minimizes as user scrolls down) */}
            <div
              ref={heroRef}
              id="detail-modal-header"
              className="relative w-full overflow-hidden bg-[#0A0A0B] min-h-[220px] sm:min-h-[270px] p-4 sm:p-6 pb-6 flex flex-col justify-end"
            >
              {/* Backdrop Image - Colores vivos y completos */}
              <img
                src={selectedMedia.backdropUrl || selectedMedia.posterUrl}
                alt={selectedMedia.title}
                decoding="async"
                onError={event => handleImageError(event, FALLBACK_BACKDROP)}
                className="absolute inset-0 w-full h-full object-cover filter brightness-85 saturate-135 contrast-105 pointer-events-none"
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#141416] via-[#141416]/60 to-transparent/30 pointer-events-none" />
              <div className="absolute inset-0 bg-gradient-to-r from-[#141416]/90 via-[#141416]/40 to-transparent/10 pointer-events-none" />

              {/* Banner Details (Poster + Title + Status Selector) */}
              <div className="relative z-10 flex items-start sm:items-end gap-3.5 sm:gap-5 pt-8 sm:pt-6 pr-24 sm:pr-40">
                <img
                  src={selectedMedia.posterUrl}
                  alt={selectedMedia.title}
                  decoding="async"
                  onError={event => handleImageError(event, FALLBACK_POSTER)}
                  className="aspect-[2/3] object-cover rounded-xl border-2 border-white/20 shadow-2xl flex-shrink-0 bg-black/50 w-20 sm:w-28 md:w-32"
                  referrerPolicy="no-referrer"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    <span className="px-2 py-0.5 rounded-md bg-rose-600 text-white font-bold text-xs uppercase tracking-wider shadow-sm">
                      {getMediaTypeLabel(selectedMedia.type)}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-white/10 text-slate-300 text-xs font-medium border border-white/10">
                      {selectedMedia.defaultPlatform}
                    </span>
                    <span className="text-xs text-slate-300 font-semibold">
                      {selectedMedia.year}
                    </span>
                    {selectedMedia.duration && (
                      <span className="text-xs text-slate-400">• {selectedMedia.duration}</span>
                    )}
                  </div>

                  <h2 className="font-display font-extrabold text-white text-lg sm:text-2xl md:text-3xl leading-snug break-words drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)]">
                    {selectedMedia.title}
                  </h2>

                  <div className="flex items-center gap-3 mt-1 text-xs text-slate-300 flex-wrap">
                    <span className="whitespace-nowrap overflow-hidden">
                      Dir: <strong className="text-white">{selectedMedia.director}</strong>
                    </span>
                    {selectedMedia.communityVotesCount > 0 ? (
                      <div className="flex items-center gap-1 text-amber-400 font-bold">
                        <Star className="w-3.5 h-3.5 fill-amber-400" />
                        <span>{selectedMedia.communityRating.toFixed(1)}</span>
                        <span className="text-slate-400 text-[11px] overflow-hidden whitespace-nowrap hidden sm:inline">
                          ({selectedMedia.communityVotesCount.toLocaleString()} votos)
                        </span>
                      </div>
                    ) : (
                      <span className="text-slate-400 text-[11px] font-medium">
                        Sin valoraciones
                      </span>
                    )}
                  </div>

                  {/* Status Action Selector integrated into movie header */}
                  {isMonitor ? (
                    <div className="mt-2.5 sm:mt-3 flex items-center gap-2 flex-wrap">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-200 text-xs font-bold">
                        <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                        Modo Superusuario Monitor (sin lista personal)
                      </span>
                      <button
                        type="button"
                        onClick={() => handleTabChange('trailer')}
                        className="px-3 py-1.5 text-xs font-bold rounded-lg bg-gradient-to-r from-rose-600 to-rose-500 hover:from-rose-500 hover:to-rose-400 text-white flex items-center gap-1.5 shadow-md shadow-rose-950/60 hover:scale-105 active:scale-95 transition-all ml-auto sm:ml-1"
                        title="Ver Tráiler Oficial"
                      >
                        <Play className="w-3.5 h-3.5 fill-white flex-shrink-0" />
                        <span>Ver Tráiler</span>
                      </button>
                    </div>
                  ) : (
                    <div
                      id="detail-modal-status-selector"
                      className="mt-2.5 sm:mt-3 flex items-center gap-1.5 flex-wrap group/status"
                    >
                      <span className="text-xs font-semibold text-slate-300 mr-1 hidden sm:inline select-none drop-shadow">
                        Tu estado:
                      </span>
                      {STATUS_OPTIONS.map(item => {
                        const isSelected = currentReview?.status === item.id;
                        const hasSelected = Boolean(currentReview?.status);
                        const isShrunk = hasSelected && !isSelected;
                        const Icon = item.icon;
                        const displayLabel =
                          isSelected && item.id === 'terminada' ? 'Terminada' : item.label;

                        return (
                          <button
                            key={item.id}
                            onClick={() => handleStatusClick(item.id)}
                            title={
                              isSelected
                                ? `${item.label} (activo • clic para desmarcar)`
                                : `Marcar como ${item.label}`
                            }
                            className={`relative text-xs font-semibold rounded-lg flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/50 ${
                              isSelected
                                ? `${item.activeClass} px-3 py-1.5 z-10 border ${item.activeBorder}`
                                : isShrunk
                                  ? `h-7 sm:h-8 px-2 py-1.5 text-slate-300 bg-black/60 border border-white/10 ${item.hoverColor} hover:px-3 hover:bg-black/80`
                                  : `px-3 py-1.5 text-slate-200 bg-black/60 border border-white/15 ${item.hoverColor} hover:bg-black/80`
                            }`}
                          >
                            <Icon
                              className={`w-3.5 h-3.5 flex-shrink-0 ${isSelected ? 'scale-110' : ''}`}
                            />
                            <span
                              className={`whitespace-nowrap overflow-hidden ${
                                isSelected
                                  ? 'max-w-[140px] opacity-100 ml-1.5'
                                  : isShrunk
                                    ? 'max-w-0 opacity-0 hover:max-w-[120px] hover:opacity-100 hover:ml-1.5'
                                    : 'max-w-[120px] opacity-100 ml-1.5'
                              }`}
                            >
                              {displayLabel}
                            </span>
                            {isSelected && (
                              <span
                                className="ml-1.5 text-[10px] opacity-70 hover:opacity-100 hover:text-black font-bold hidden sm:inline"
                                title="Desmarcar"
                              >
                                ×
                              </span>
                            )}
                          </button>
                        );
                      })}

                      {/* Quick Trailer Button directly in header banner */}
                      <button
                        type="button"
                        onClick={() => handleTabChange('trailer')}
                        className="px-3 py-1.5 text-xs font-bold rounded-lg bg-gradient-to-r from-rose-600 to-rose-500 hover:from-rose-500 hover:to-rose-400 text-white flex items-center gap-1.5 shadow-md shadow-rose-950/60 hover:scale-105 active:scale-95 transition-all ml-auto sm:ml-1"
                        title="Ver Tráiler Oficial"
                      >
                        <Play className="w-3.5 h-3.5 fill-white flex-shrink-0" />
                        <span>Ver Tráiler</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Sticky Navigation Tabs Menu - Sticks firmly to top-0 when user scrolls down */}
            <div
              id="detail-modal-tabs-menu"
              className="sticky top-0 z-30 bg-[#0E0E10]/80 backdrop-blur-xl border-y border-white/10 px-4 sm:px-6 py-2 sm:py-2.5 flex items-center gap-2 overflow-x-auto no-scrollbar select-none pr-28 sm:pr-40 shadow-lg shadow-black/60"
            >
              <button
                onClick={() => handleTabChange('info')}
                className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all whitespace-nowrap ${
                  activeTab === 'info'
                    ? 'bg-rose-600/20 text-rose-300 border border-rose-500/40 font-bold shadow-sm shadow-rose-950/40'
                    : 'text-slate-300 hover:text-white hover:bg-white/5 border border-transparent'
                }`}
              >
                <Film className="w-4 h-4 text-rose-400 flex-shrink-0" />
                <span>Sinopsis</span>
              </button>

              <button
                id="detail-modal-tab-trailer"
                onClick={() => handleTabChange('trailer')}
                className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all whitespace-nowrap ${
                  activeTab === 'trailer'
                    ? 'bg-rose-600/20 text-rose-300 border border-rose-500/40 font-bold shadow-sm shadow-rose-950/40'
                    : 'text-slate-300 hover:text-white hover:bg-white/5 border border-transparent'
                }`}
              >
                <Play className="w-4 h-4 text-rose-400 flex-shrink-0 fill-current" />
                <span>Tráiler</span>
              </button>

              {!isMonitor && (
                <button
                  onClick={() => handleTabChange('resena')}
                  className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all whitespace-nowrap ${
                    activeTab === 'resena'
                      ? 'bg-rose-600/20 text-rose-300 border border-rose-500/40 font-bold shadow-sm shadow-rose-950/40'
                      : 'text-slate-300 hover:text-white hover:bg-white/5 border border-transparent'
                  }`}
                >
                  <Edit3 className="w-4 h-4 text-amber-400 flex-shrink-0" />
                  <span>Mi Reseña</span>
                  {currentReview?.status === 'terminada' && (
                    <span className="text-amber-400 text-xs">⭐</span>
                  )}
                </button>
              )}

              <button
                onClick={() => handleTabChange('votaciones')}
                className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all whitespace-nowrap ${
                  activeTab === 'votaciones'
                    ? 'bg-rose-600/20 text-rose-300 border border-rose-500/40 font-bold shadow-sm shadow-rose-950/40'
                    : 'text-slate-300 hover:text-white hover:bg-white/5 border border-transparent'
                }`}
              >
                <Sliders className="w-4 h-4 text-sky-400 flex-shrink-0" />
                <span>Votación Detallada</span>
              </button>

              <button
                id="watch-tab-btn"
                onClick={() => handleTabChange('donde_ver')}
                className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all whitespace-nowrap ${
                  activeTab === 'donde_ver'
                    ? 'bg-rose-600/20 text-rose-300 border border-rose-500/40 font-bold shadow-sm shadow-rose-950/40'
                    : 'text-slate-300 hover:text-white hover:bg-white/5 border border-transparent'
                }`}
              >
                <Tv className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                <span>Dónde Ver</span>
                {selectedMedia.watchProviders && selectedMedia.watchProviders.length > 0 && (
                  <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-sm shadow-emerald-400/50" />
                )}
              </button>

              {commentsEnabled && (
                <button
                  onClick={() => handleTabChange('comentarios')}
                  className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all whitespace-nowrap ${
                    activeTab === 'comentarios'
                      ? 'bg-rose-600/20 text-rose-300 border border-rose-500/40 font-bold shadow-sm shadow-rose-950/40'
                      : 'text-slate-300 hover:text-white hover:bg-white/5 border border-transparent'
                  }`}
                >
                  <MessageSquare className="w-4 h-4 text-purple-400 flex-shrink-0" />
                  <span>Comentarios</span>
                  <span className="px-1.5 py-0.5 rounded-full text-[11px] bg-white/10 text-slate-300 font-bold">
                    {selectedMedia.comments.length}
                  </span>
                </button>
              )}
            </div>

            {/* Tab Body Content Area */}
            <div
              id="detail-modal-tab-content-wrapper"
              className="p-5 sm:p-7 relative text-slate-100"
            >
              {/* TAB 1: SINOPSIS & FICHA TÉCNICA */}
              {activeTab === 'info' && (
                <div className="space-y-6">
                  {/* Trailer button banner in Info tab */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-gradient-to-r from-rose-600/20 via-white/5 to-[#161618] border border-rose-500/30">
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 rounded-xl bg-rose-600 text-white font-bold shadow-md shadow-rose-950/50">
                        <Play className="w-5 h-5 fill-white" />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-white">
                          Ver Tráiler Cinemático Oficial
                        </h4>
                        <p className="text-xs text-slate-400">
                          {selectedMedia.trailerYoutubeId
                            ? 'Reproduce el adelanto en alta definición integrado en la ficha'
                            : 'Buscamos el tráiler oficial y lo reproducimos aquí mismo, sin salir de la app'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleTabChange('trailer')}
                      className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs shadow-md shadow-rose-900/30 transition-colors flex items-center justify-center gap-2 self-start sm:self-auto"
                    >
                      <Play className="w-3.5 h-3.5 fill-white" />
                      <span>
                        {selectedMedia.trailerYoutubeId
                          ? 'Reproducir Tráiler'
                          : 'Ver Opciones de Tráiler'}
                      </span>
                    </button>
                  </div>

                  {/* Synopsis */}
                  <div>
                    <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                      Sinopsis
                    </h4>
                    <p className="text-sm sm:text-base text-slate-200 leading-relaxed font-light">
                      {selectedMedia.synopsis}
                    </p>
                  </div>

                  {/* Genres */}
                  <div>
                    <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                      Géneros
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {selectedMedia.genres.map(g => (
                        <span
                          key={g}
                          className="px-3 py-1 rounded-lg bg-white/5 text-xs font-medium text-slate-200 border border-white/10"
                        >
                          {g}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Technical Details Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 bg-[#0A0A0B] p-4 rounded-2xl border border-white/10">
                    <div>
                      <span className="text-[11px] text-slate-400 uppercase font-semibold">
                        Director
                      </span>
                      <p className="text-sm font-semibold text-white mt-0.5">
                        {selectedMedia.director}
                      </p>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-400 uppercase font-semibold">
                        Año de Estreno
                      </span>
                      <p className="text-sm font-semibold text-white mt-0.5">
                        {selectedMedia.year}
                      </p>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-400 uppercase font-semibold">
                        Plataforma
                      </span>
                      <p className="text-sm font-semibold text-white mt-0.5">
                        {selectedMedia.defaultPlatform}
                      </p>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-400 uppercase font-semibold">
                        En listas
                      </span>
                      <p className="text-sm font-semibold text-rose-400 mt-0.5">
                        {selectedMedia.addedToListCount.toLocaleString()} cinéfilos
                      </p>
                    </div>
                  </div>

                  {/* Cast */}
                  {selectedMedia.cast && selectedMedia.cast.length > 0 && (
                    <div>
                      <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                        Reparto Principal
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {selectedMedia.cast.map(actor => (
                          <span
                            key={actor}
                            className="px-3 py-1 rounded-full bg-white/5 text-xs text-slate-300 border border-white/10"
                          >
                            {actor}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB: TRÁILER CINEMÁTICO INTEGRADO */}
              {activeTab === 'trailer' && (
                <div className="space-y-5 animate-in fade-in duration-300">
                  {(() => {
                    const ytid = extractYouTubeId(
                      selectedMedia.trailerYoutubeId || resolvedTrailerId
                    );
                    if (ytid) {
                      return (
                        <div className="space-y-4">
                          {/* Cinema Video Player Container */}
                          <div className="relative aspect-video w-full rounded-2xl overflow-hidden bg-black border border-white/15 shadow-2xl shadow-black/95">
                            <iframe
                              src={`https://www.youtube-nocookie.com/embed/${ytid}?autoplay=1&rel=0&modestbranding=1`}
                              title={`Tráiler de ${selectedMedia.title}`}
                              className="w-full h-full"
                              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                              allowFullScreen
                            />
                          </div>

                          {/* Video Player Meta & Controls */}
                          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-white/[0.03] border border-white/10 text-xs">
                            <div className="flex items-center gap-2 text-slate-300">
                              <Film className="w-4 h-4 text-rose-400" />
                              <span className="font-semibold text-white">Tráiler Oficial:</span>
                              <span className="text-slate-400">
                                {selectedMedia.title} ({selectedMedia.year})
                              </span>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openTrailer(ytid)}
                                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 hover:text-white font-semibold transition-colors flex items-center gap-1.5"
                                title="Abrir en reproductor flotante amplio"
                              >
                                <Sliders className="w-3.5 h-3.5" />
                                <span>Modo Teatro Flotante</span>
                              </button>

                              <a
                                href={`https://www.youtube.com/watch?v=${ytid}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white font-semibold transition-colors flex items-center gap-1.5"
                                title="Abrir en YouTube (opcional)"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                                <span>YouTube</span>
                              </a>
                            </div>
                          </div>
                        </div>
                      );
                    }

                    if (isResolvingTrailer) {
                      return (
                        <div
                          role="status"
                          aria-live="polite"
                          className="rounded-3xl border border-white/10 bg-[#0A0A0B]/80 p-10 sm:p-14 text-center space-y-3"
                        >
                          <Loader2
                            className="w-8 h-8 mx-auto text-rose-500 animate-spin"
                            aria-hidden="true"
                          />
                          <p className="text-sm font-bold text-white">
                            Buscando el tráiler oficial…
                          </p>
                          <p className="text-xs text-slate-400">
                            Lo cargaremos aquí mismo, sin salir de la ficha.
                          </p>
                        </div>
                      );
                    }

                    return (
                      <div className="rounded-3xl border border-dashed border-white/15 bg-[#0A0A0B]/80 p-8 sm:p-12 text-center space-y-4">
                        <div className="w-14 h-14 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center justify-center mx-auto">
                          <Play className="w-7 h-7 fill-rose-500/40 ml-0.5" />
                        </div>
                        <div className="space-y-1">
                          <h4 className="text-base sm:text-lg font-bold text-white">
                            No encontramos un tráiler automático para "{selectedMedia.title}"
                          </h4>
                          <p className="text-xs text-slate-400 max-w-md mx-auto">
                            Puedes intentar la búsqueda otra vez o abrir YouTube en una pestaña
                            aparte como último recurso.
                          </p>
                        </div>

                        <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              setTrailerLookupFailed(false);
                              setResolvedTrailerId('');
                              setIsResolvingTrailer(false);
                            }}
                            className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs shadow-lg shadow-rose-950/40 transition-colors flex items-center gap-2"
                          >
                            <RefreshCw className="w-4 h-4" />
                            <span>Reintentar búsqueda</span>
                          </button>

                          <a
                            href={`https://www.youtube.com/results?search_query=${encodeURIComponent(selectedMedia.title + ' ' + selectedMedia.year + ' trailer oficial')}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 text-xs font-semibold transition-colors flex items-center gap-2"
                          >
                            <ExternalLink className="w-4 h-4" />
                            <span>Buscar en YouTube</span>
                          </a>

                          {isCatalogAdmin && (
                            <button
                              type="button"
                              onClick={() => openEditMediaModal(selectedMedia)}
                              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 text-xs font-semibold border border-white/10 transition-colors flex items-center gap-1.5"
                            >
                              <Edit3 className="w-3.5 h-3.5 text-amber-400" />
                              <span>Asignar Tráiler (Admin)</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* TAB 2: MI RESEÑA PERSONAL (All requested fields controlled by Daemon ratingBoxes) */}
              {activeTab === 'resena' && !isMonitor && (
                <div className="space-y-6">
                  <div className="p-4 rounded-2xl bg-gradient-to-r from-rose-600/10 via-[#161618] to-[#161618] border border-rose-500/20 flex items-start gap-3">
                    <Sparkles className="w-5 h-5 text-rose-400 flex-shrink-0 mt-0.5" />
                    <div className="text-xs text-slate-300">
                      <p className="font-bold text-white mb-0.5">
                        Ficha de Evaluación y Clasificación Personal
                      </p>
                      <p className="text-slate-400">
                        Registra tu crítica, calificación con estrellas, plataforma, fecha y si la
                        volverías a ver cuando completes este título.
                      </p>
                    </div>
                  </div>

                  <form onSubmit={handleSaveReview} className="space-y-5">
                    {/* State selector */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-300 uppercase mb-1.5">
                          Estado en tu lista
                        </label>
                        <select
                          value={reviewForm.status}
                          onChange={e =>
                            setReviewForm({ ...reviewForm, status: e.target.value as WatchStatus })
                          }
                          className="w-full bg-[#0A0A0B] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white focus:border-rose-500 focus:outline-none"
                        >
                          <option value="pendiente">📌 Pendiente</option>
                          <option value="en_proceso">⏳ En proceso</option>
                          <option value="terminada">⭐ Terminada</option>
                        </select>
                      </div>

                      {/* Rating Stars */}
                      {ratingBoxes?.stars !== false && (
                        <div>
                          <label className="block text-xs font-bold text-slate-300 uppercase mb-1.5">
                            Calificación (Estrellas 1 - 5)
                          </label>
                          <div className="flex items-center gap-3 bg-[#0A0A0B] border border-white/10 rounded-xl px-3.5 py-2">
                            <RatingStars
                              rating={reviewForm.stars}
                              interactive={true}
                              size="lg"
                              precision={0.5}
                              onChange={stars => setReviewForm({ ...reviewForm, stars })}
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Evaluación Tag Preset */}
                    {ratingBoxes?.evaluation !== false && (
                      <div>
                        <label className="block text-xs font-bold text-slate-300 uppercase mb-1.5">
                          Evaluación General
                        </label>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          {EVALUATION_PRESETS.map(evalPreset => (
                            <button
                              type="button"
                              key={evalPreset}
                              onClick={() =>
                                setReviewForm({ ...reviewForm, evaluation: evalPreset })
                              }
                              className={`px-3 py-2 rounded-xl text-xs font-medium border text-left transition-all ${
                                reviewForm.evaluation === evalPreset
                                  ? 'bg-rose-600/20 text-rose-300 border-rose-500/50 font-bold'
                                  : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                              }`}
                            >
                              {evalPreset}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Crítica / Opinión */}
                    {ratingBoxes?.critique !== false && (
                      <div>
                        <label className="block text-xs font-bold text-slate-300 uppercase mb-1.5">
                          Crítica / Opinión Personal
                        </label>
                        <textarea
                          rows={4}
                          value={reviewForm.critique}
                          onChange={e => setReviewForm({ ...reviewForm, critique: e.target.value })}
                          placeholder="Escribe tu análisis, qué te pareció el guión, actuaciones, fotografía o sensaciones que te dejó..."
                          className="w-full bg-[#0A0A0B] border border-white/10 rounded-xl p-3.5 text-sm text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none focus:ring-1 focus:ring-rose-500/30 leading-relaxed"
                        />
                      </div>
                    )}

                    {/* Submit user breakdown vote (Moved from Votaciones to Reseña) */}
                    {ratingBoxes?.detailedAxes !== false && (
                      <div className="p-5 rounded-2xl bg-[#0A0A0B] border border-white/10 space-y-4">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-bold text-slate-300 uppercase">
                            Desglose Técnico y Calificación Detallada
                          </h4>
                          {hasVotedDetailed && (
                            <div className="flex items-center gap-3">
                              <span className="text-xs text-emerald-400 font-bold flex items-center gap-1">
                                <Check className="w-3.5 h-3.5" /> ¡Voto registrado!
                              </span>
                              <button
                                type="button"
                                onClick={() => setHasVotedDetailed(false)}
                                className="text-[10px] text-amber-400 hover:text-amber-300 font-bold underline"
                              >
                                Editar
                              </button>
                            </div>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                          {[
                            { key: 'script', label: 'Guión & Narrativa (1-10)' },
                            { key: 'acting', label: 'Actuaciones & Elenco (1-10)' },
                            { key: 'direction', label: 'Dirección & Estilo (1-10)' },
                            { key: 'soundtrack', label: 'Banda Sonora & Sonido (1-10)' },
                            { key: 'visuals', label: 'Fotografía & Visuales (1-10)' },
                            { key: 'pacing', label: 'Ritmo & Montaje (1-10)' },
                            { key: 'emotionalImpact', label: 'Impacto Emocional (1-10)' },
                          ].map(field => (
                            <div
                              key={field.key}
                              className="flex items-center justify-between gap-2"
                            >
                              <span className="text-slate-300">{field.label}</span>
                              <input
                                type="range"
                                min="1"
                                max="10"
                                step="0.5"
                                disabled={hasVotedDetailed}
                                value={userDetailedVote[field.key as keyof typeof userDetailedVote]}
                                onChange={e =>
                                  setUserDetailedVote({
                                    ...userDetailedVote,
                                    [field.key]: parseFloat(e.target.value),
                                  })
                                }
                                className="w-32 accent-rose-500"
                              />
                              <span className="w-6 text-right font-bold text-rose-400">
                                {userDetailedVote[field.key as keyof typeof userDetailedVote]}
                              </span>
                            </div>
                          ))}
                        </div>

                        <button
                          type="button"
                          disabled={hasVotedDetailed}
                          onClick={handleSendDetailedVote}
                          className={`w-full py-2.5 rounded-xl font-bold text-xs transition-all ${
                            hasVotedDetailed
                              ? 'bg-white/10 text-slate-500 cursor-not-allowed'
                              : 'bg-rose-600 hover:bg-rose-500 text-white shadow-md shadow-rose-900/30'
                          }`}
                        >
                          {hasVotedDetailed
                            ? 'Voto Detallado Enviado'
                            : 'Enviar Calificación Detallada'}
                        </button>
                      </div>
                    )}

                    {/* Metadata Row: Año, Director, Fecha en que la vi */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-300 uppercase mb-1.5">
                          Año
                        </label>
                        <input
                          type="number"
                          value={reviewForm.year}
                          onChange={e =>
                            setReviewForm({ ...reviewForm, year: parseInt(e.target.value) || 2024 })
                          }
                          className="w-full bg-[#0A0A0B] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white focus:border-rose-500 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-300 uppercase mb-1.5">
                          Director
                        </label>
                        <input
                          type="text"
                          value={reviewForm.director}
                          onChange={e => setReviewForm({ ...reviewForm, director: e.target.value })}
                          className="w-full bg-[#0A0A0B] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white focus:border-rose-500 focus:outline-none"
                        />
                      </div>

                      {ratingBoxes?.watchedDate !== false && (
                        <div>
                          <label className="block text-xs font-bold text-slate-300 uppercase mb-1.5">
                            Fecha en que la vi
                          </label>
                          <input
                            type="date"
                            value={reviewForm.watchedDate}
                            onChange={e =>
                              setReviewForm({ ...reviewForm, watchedDate: e.target.value })
                            }
                            className="w-full bg-[#0A0A0B] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white focus:border-rose-500 focus:outline-none"
                          />
                        </div>
                      )}
                    </div>

                    {/* Dónde la vi (Plataforma) & ¿La volvería a ver? */}
                    {(ratingBoxes?.watchPlatform !== false ||
                      ratingBoxes?.wouldRewatch !== false) && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {ratingBoxes?.watchPlatform !== false && (
                          <div>
                            <label className="block text-xs font-bold text-slate-300 uppercase mb-1.5 flex items-center justify-between">
                              <span>Dónde la vi (Plataforma)</span>
                              {isCustomPlatform && (
                                <span className="text-[10px] text-rose-400 font-semibold lowercase">
                                  Sitio personalizado
                                </span>
                              )}
                            </label>
                            <select
                              value={isCustomPlatform ? 'Otra' : reviewForm.platform}
                              onChange={e => {
                                const val = e.target.value;
                                if (val === 'Otra') {
                                  setIsCustomPlatform(true);
                                  setReviewForm(prev => ({
                                    ...prev,
                                    platform: customPlatformValue.trim() || 'Otra',
                                  }));
                                } else {
                                  setIsCustomPlatform(false);
                                  setReviewForm(prev => ({ ...prev, platform: val }));
                                }
                              }}
                              className="w-full bg-[#0A0A0B] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white focus:border-rose-500 focus:outline-none transition-colors"
                            >
                              {PLATFORM_OPTIONS.map(plat => (
                                <option key={plat} value={plat}>
                                  {plat}
                                </option>
                              ))}
                            </select>

                            {/* Casilla para especificar el sitio cuando la respuesta es "Otra" */}
                            {isCustomPlatform && (
                              <div className="mt-2.5 space-y-1 animate-in fade-in slide-in-from-top-1 duration-200">
                                <label className="block text-[11px] font-semibold text-rose-300">
                                  Especifica el sitio o plataforma donde la viste:
                                </label>
                                <input
                                  type="text"
                                  autoFocus
                                  value={customPlatformValue}
                                  onChange={e => {
                                    const val = e.target.value;
                                    setCustomPlatformValue(val);
                                    setReviewForm(prev => ({
                                      ...prev,
                                      platform: val.trim() || 'Otra',
                                    }));
                                  }}
                                  placeholder="Ej. Cine Renoir, Filmin, MUBI, Blu-ray prestado, etc."
                                  className="w-full bg-[#0A0A0B] border border-rose-500/60 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-rose-400 focus:ring-2 focus:ring-rose-500/20 focus:outline-none transition-all shadow-inner"
                                />
                                <p className="text-[11px] text-slate-400 leading-tight">
                                  Este sitio quedará registrado en tu reseña y en los filtros de tu
                                  lista personal.
                                </p>
                              </div>
                            )}
                          </div>
                        )}

                        {ratingBoxes?.wouldRewatch !== false && (
                          <div>
                            <label className="block text-xs font-bold text-slate-300 uppercase mb-1.5">
                              ¿La volvería a ver?
                            </label>
                            <div className="grid grid-cols-2 gap-2">
                              {REWATCH_OPTIONS.map(opt => (
                                <button
                                  type="button"
                                  key={opt.value}
                                  onClick={() =>
                                    setReviewForm({ ...reviewForm, wouldRewatch: opt.value })
                                  }
                                  className={`px-2.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-all ${
                                    reviewForm.wouldRewatch === opt.value
                                      ? 'bg-rose-600/20 text-rose-300 border-rose-500/50'
                                      : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                                  }`}
                                >
                                  <span>{opt.icon}</span>
                                  <span className="truncate">{opt.label}</span>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* ¿La recomiendas a otros cinéfilos? */}
                    {ratingBoxes?.recommendation !== false && (
                      <div>
                        <label className="block text-xs font-bold text-slate-300 uppercase mb-1.5 flex items-center gap-1.5">
                          <ThumbsUp className="w-3.5 h-3.5 text-rose-400" />
                          <span>¿La recomiendas a otros cinéfilos?</span>
                        </label>
                        <div className="grid grid-cols-3 gap-2">
                          {[
                            {
                              id: 'si',
                              label: '¡Sí, totalmente!',
                              icon: '👍',
                              color: 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300',
                            },
                            {
                              id: 'quizas',
                              label: 'Con reservas',
                              icon: '🤔',
                              color: 'border-amber-500/50 bg-amber-500/15 text-amber-300',
                            },
                            {
                              id: 'no',
                              label: 'No la recomiendo',
                              icon: '👎',
                              color: 'border-rose-500/50 bg-rose-500/15 text-rose-300',
                            },
                          ].map(rec => (
                            <button
                              key={rec.id}
                              type="button"
                              onClick={() =>
                                setReviewForm({ ...reviewForm, recommendation: rec.id as any })
                              }
                              className={`p-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition-all ${
                                (reviewForm.recommendation || 'si') === rec.id
                                  ? `${rec.color} ring-1 ring-white/20 shadow-sm font-extrabold`
                                  : 'bg-white/5 text-slate-400 border-white/10 hover:bg-white/10'
                              }`}
                            >
                              <span>{rec.icon}</span>
                              <span className="truncate">{rec.label}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Momento o Mood Ideal */}
                    {ratingBoxes?.moodRecommendation !== false && (
                      <div>
                        <label className="block text-xs font-bold text-slate-300 uppercase mb-1.5 flex items-center justify-between">
                          <span className="flex items-center gap-1.5">
                            <Smile className="w-3.5 h-3.5 text-amber-400" />
                            <span>Momento o Estado de Ánimo Ideal para Verla</span>
                          </span>
                          {reviewForm.moodRecommendation && (
                            <button
                              type="button"
                              onClick={() =>
                                setReviewForm({ ...reviewForm, moodRecommendation: '' })
                              }
                              className="text-[10px] text-slate-400 hover:text-rose-400 underline"
                            >
                              Limpiar
                            </button>
                          )}
                        </label>
                        <div className="flex flex-wrap gap-1.5 mb-2">
                          {MOOD_OPTIONS.map(mood => {
                            const isSelected = reviewForm.moodRecommendation === mood;
                            return (
                              <button
                                key={mood}
                                type="button"
                                onClick={() =>
                                  setReviewForm({
                                    ...reviewForm,
                                    moodRecommendation: isSelected ? '' : mood,
                                  })
                                }
                                className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-all ${
                                  isSelected
                                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/50 font-bold shadow-sm'
                                    : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                                }`}
                              >
                                {mood}
                              </button>
                            );
                          })}
                        </div>
                        <input
                          type="text"
                          value={reviewForm.moodRecommendation || ''}
                          onChange={e =>
                            setReviewForm({ ...reviewForm, moodRecommendation: e.target.value })
                          }
                          placeholder="O escribe tu propio momento: Ej. 'Tarde lluviosa con chocolate', 'Para ver a oscuras'..."
                          className="w-full bg-[#0A0A0B] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
                        />
                      </div>
                    )}

                    {/* Veredicto en pocas palabras / Frase resumen */}
                    {ratingBoxes?.shortVerdict !== false && (
                      <div>
                        <label className="block text-xs font-bold text-slate-300 uppercase mb-1.5 flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-rose-400" />
                          <span>Veredicto en Pocas Palabras (Titular de tu Reseña)</span>
                        </label>
                        <input
                          type="text"
                          value={reviewForm.shortVerdict || ''}
                          onChange={e =>
                            setReviewForm({ ...reviewForm, shortVerdict: e.target.value })
                          }
                          placeholder="Ej. 'Un triunfo audiovisual con un final conmovedor', 'Entretenida aunque predecible'..."
                          className="w-full bg-[#0A0A0B] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
                        />
                      </div>
                    )}

                    {/* Personaje Favorito & Frase Memorable */}
                    {(ratingBoxes?.favoriteCharacter !== false || ratingBoxes?.quote !== false) && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {ratingBoxes?.favoriteCharacter !== false && (
                          <div>
                            <label className="block text-xs font-bold text-slate-300 uppercase mb-1.5 flex items-center gap-1.5">
                              <User className="w-3.5 h-3.5 text-sky-400" />
                              <span>Personaje o Interpretación Favorita</span>
                            </label>
                            <input
                              type="text"
                              value={reviewForm.favoriteCharacter || ''}
                              onChange={e =>
                                setReviewForm({ ...reviewForm, favoriteCharacter: e.target.value })
                              }
                              placeholder="Ej. Paul Atreides, El Guasón, Miles Morales..."
                              className="w-full bg-[#0A0A0B] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
                            />
                          </div>
                        )}

                        {ratingBoxes?.quote !== false && (
                          <div>
                            <label className="block text-xs font-bold text-slate-300 uppercase mb-1.5 flex items-center gap-1.5">
                              <Quote className="w-3.5 h-3.5 text-purple-400" />
                              <span>Frase o Diálogo Memorable</span>
                            </label>
                            <input
                              type="text"
                              value={reviewForm.quote || ''}
                              onChange={e =>
                                setReviewForm({ ...reviewForm, quote: e.target.value })
                              }
                              placeholder="Ej. 'El miedo es el asesino de la mente', 'Hasta el infinito...'..."
                              className="w-full bg-[#0A0A0B] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
                            />
                          </div>
                        )}
                      </div>
                    )}

                    {/* Etiquetas de Sensaciones Cinéfilas */}
                    {ratingBoxes?.tags !== false && (
                      <div>
                        <label className="block text-xs font-bold text-slate-300 uppercase mb-1.5 flex items-center gap-1.5">
                          <Tag className="w-3.5 h-3.5 text-rose-400" />
                          <span>Etiquetas y Sensaciones Cinéfilas</span>
                        </label>
                        <div className="flex flex-wrap gap-2">
                          {CINEPHILE_TAG_OPTIONS.map(tag => {
                            const currentTags = reviewForm.tags || [];
                            const isSelected = currentTags.includes(tag);
                            return (
                              <button
                                key={tag}
                                type="button"
                                onClick={() => {
                                  const nextTags = isSelected
                                    ? currentTags.filter(t => t !== tag)
                                    : [...currentTags, tag];
                                  setReviewForm({ ...reviewForm, tags: nextTags });
                                }}
                                className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-all ${
                                  isSelected
                                    ? 'bg-rose-600 text-white border-rose-500 shadow-sm shadow-rose-950/40 font-bold scale-105'
                                    : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                                }`}
                              >
                                {tag}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Feedback visible junto al botón de guardado */}
                    {(saveSuccessMsg || saveErrorMsg) && (
                      <div
                        ref={saveFeedbackRef}
                        role={saveErrorMsg ? 'alert' : 'status'}
                        aria-live="polite"
                        className={`p-3 rounded-xl border text-xs font-bold flex items-start gap-2 ${
                          saveErrorMsg
                            ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                            : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        }`}
                      >
                        {saveErrorMsg ? (
                          <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                        ) : (
                          <Check className="w-4 h-4 flex-shrink-0 mt-0.5" />
                        )}
                        <span>
                          {saveErrorMsg ||
                            '¡Tu reseña y clasificación se han guardado con éxito en Mi Lista!'}
                        </span>
                      </div>
                    )}

                    {/* Save review button */}
                    <div className="pt-2 flex items-center justify-end gap-3">
                      {currentReview && (
                        <button
                          type="button"
                          disabled={isSavingReview}
                          onClick={() => removeFromMyList(selectedMedia.id)}
                          className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-rose-500/20 text-rose-400 text-xs font-bold border border-white/10 transition-colors disabled:opacity-50"
                        >
                          Quitar de mi lista
                        </button>
                      )}
                      <button
                        type="submit"
                        disabled={isSavingReview}
                        aria-busy={isSavingReview}
                        className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-rose-600 to-rose-500 hover:from-rose-500 hover:to-rose-400 text-white font-bold text-sm shadow-lg shadow-rose-900/30 active:scale-95 transition-all disabled:opacity-60 disabled:cursor-wait disabled:active:scale-100 flex items-center gap-2"
                      >
                        {isSavingReview && <Loader2 className="w-4 h-4 animate-spin" />}
                        {isSavingReview ? 'Guardando...' : 'Guardar Clasificación y Reseña'}
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* TAB 3: VOTACIONES DETALLADAS DE LA COMUNIDAD */}
              {activeTab === 'votaciones' && (
                <div className="space-y-6">
                  {selectedMedia.communityVotesCount > 0 ? (
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-5 rounded-2xl bg-[#0A0A0B] border border-white/10">
                      <div className="text-center sm:text-left">
                        <span className="text-xs text-slate-400 uppercase font-semibold">
                          Promedio Global
                        </span>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-4xl font-display font-black text-rose-500">
                            {selectedMedia.communityRating.toFixed(1)}
                          </span>
                          <RatingStars
                            rating={selectedMedia.communityRating}
                            size="lg"
                            showNumber={false}
                          />
                        </div>
                        <p className="text-xs text-slate-400 mt-1">
                          Basado en {selectedMedia.communityVotesCount.toLocaleString()} votos de la
                          comunidad
                        </p>
                      </div>

                      {/* Rating bars */}
                      <div className="w-full sm:w-64 space-y-1.5">
                        {[5, 4, 3, 2, 1].map(starVal => {
                          const count =
                            selectedMedia.detailedVotes.ratingDistribution[starVal] || 0;
                          const percent = Math.min(
                            100,
                            Math.round((count / selectedMedia.communityVotesCount) * 100)
                          );
                          return (
                            <div
                              key={starVal}
                              className="flex items-center gap-2 text-xs text-slate-400"
                            >
                              <span className="w-3 text-right">{starVal}</span>
                              <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                              <div className="flex-1 h-2 bg-white/10 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-gradient-to-r from-rose-500 to-amber-400 rounded-full"
                                  style={{ width: `${percent}%` }}
                                />
                              </div>
                              <span className="w-8 text-right text-[11px]">{percent}%</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-dashed border-white/10 bg-[#0A0A0B] p-8 text-center space-y-2">
                      <Star className="w-8 h-8 mx-auto text-slate-600" />
                      <h4 className="text-sm font-bold text-white">Sin valoraciones todavía</h4>
                      <p className="text-xs text-slate-400">
                        Sé la primera persona en puntuar este título y compartir tu análisis.
                      </p>
                    </div>
                  )}

                  {/* Detailed Breakdown Dimensions */}
                  {selectedMedia.communityVotesCount > 0 && (
                    <div>
                      <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">
                        Desglose Técnico de la Comunidad (Escala 1 - 10)
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {[
                          {
                            label: 'Guión & Narrativa',
                            score: selectedMedia.detailedVotes.script,
                            icon: '📜',
                          },
                          {
                            label: 'Actuaciones & Elenco',
                            score: selectedMedia.detailedVotes.acting,
                            icon: '🎭',
                          },
                          {
                            label: 'Dirección & Estilo',
                            score: selectedMedia.detailedVotes.direction,
                            icon: '🎬',
                          },
                          {
                            label: 'Banda Sonora & Audio',
                            score: selectedMedia.detailedVotes.soundtrack,
                            icon: '🎵',
                          },
                          {
                            label: 'Fotografía & Visuales',
                            score: selectedMedia.detailedVotes.visuals,
                            icon: '🎨',
                          },
                          {
                            label: 'Ritmo & Montaje',
                            score: selectedMedia.detailedVotes.pacing || 8.8,
                            icon: '⏱️',
                          },
                          {
                            label: 'Impacto Emocional & Clímax',
                            score: selectedMedia.detailedVotes.emotionalImpact || 9.1,
                            icon: '❤️',
                          },
                        ].map(dim => (
                          <div
                            key={dim.label}
                            className="p-3.5 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between"
                          >
                            <div className="flex items-center gap-2.5">
                              <span className="text-lg">{dim.icon}</span>
                              <div>
                                <p className="text-xs font-bold text-white">{dim.label}</p>
                                <div className="w-28 sm:w-36 h-1.5 bg-white/10 rounded-full mt-1.5 overflow-hidden">
                                  <div
                                    className="h-full bg-gradient-to-r from-rose-500 to-amber-400 rounded-full"
                                    style={{ width: `${(dim.score / 10) * 100}%` }}
                                  />
                                </div>
                              </div>
                            </div>
                            <span className="text-base font-extrabold text-rose-400 font-display">
                              {dim.score.toFixed(1)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 4: COMENTARIOS DE LA COMUNIDAD */}
              {activeTab === 'comentarios' && commentsEnabled && (
                <div className="space-y-6">
                  {/* Add comment form */}
                  {!isMonitor && (
                    <form
                      onSubmit={handleAddComment}
                      className="p-4 rounded-2xl bg-[#0A0A0B] border border-white/10 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold text-slate-300 uppercase">
                          Deja tu comentario sobre este título
                        </h4>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-slate-400">Tu calificación:</span>
                          <RatingStars
                            rating={commentRating}
                            interactive={true}
                            size="sm"
                            precision={1}
                            onChange={r => setCommentRating(r)}
                          />
                        </div>
                      </div>

                      <textarea
                        rows={3}
                        value={commentText}
                        onChange={e => setCommentText(e.target.value)}
                        placeholder="Comparte tu opinión, teorías, qué te sorprendió..."
                        className="w-full bg-[#161618] border border-white/10 rounded-xl p-3 text-xs text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
                      />

                      <div className="flex justify-end">
                        <button
                          type="submit"
                          disabled={!commentText.trim()}
                          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white font-bold text-xs shadow-md shadow-rose-900/30 transition-colors"
                        >
                          <Send className="w-3.5 h-3.5" />
                          Publicar Comentario
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Comment list */}
                  <div className="space-y-3">
                    {selectedMedia.comments.map(com => (
                      <div
                        key={com.id}
                        className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <img
                              src={com.avatar}
                              alt={com.author}
                              className="w-8 h-8 rounded-full object-cover border border-white/10"
                              referrerPolicy="no-referrer"
                            />
                            <div>
                              <h5 className="text-xs font-bold text-white">{com.author}</h5>
                              <span className="text-[10px] text-slate-400">{com.date}</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 text-amber-400 text-xs font-bold">
                            <Star className="w-3.5 h-3.5 fill-amber-400" />
                            <span>{com.rating}★</span>
                          </div>
                        </div>

                        <p className="text-xs text-slate-200 leading-relaxed font-light pl-10">
                          {com.comment}
                        </p>

                        <div className="flex justify-end pl-10 pt-1">
                          <button
                            onClick={() => toggleCommentLike(selectedMedia.id, com.id)}
                            className={`flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded-full border transition-colors ${
                              com.isUserLiked
                                ? 'bg-rose-600/20 text-rose-400 border-rose-500/40'
                                : 'bg-white/5 text-slate-400 border-white/10 hover:text-white'
                            }`}
                          >
                            <ThumbsUp
                              className={`w-3 h-3 ${com.isUserLiked ? 'fill-rose-400 text-rose-400' : ''}`}
                            />
                            <span>{com.likes}</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 5: DÓNDE VER (PLATAFORMAS LEGALES & OFICIALES) */}
              {activeTab === 'donde_ver' && <WatchProvidersTab media={selectedMedia} />}
            </div>
          </div>

          {/* DIÁLOGO DE CONFIRMACIÓN PARA ELIMINAR DEL CATÁLOGO */}
          {showDeleteConfirm && (
            <div
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="delete-media-confirm-title"
              className="absolute inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-150"
            >
              <div className="w-full max-w-md rounded-3xl bg-[#141416] border border-rose-500/40 p-6 space-y-4 shadow-2xl text-left">
                <div className="flex items-center gap-3 text-rose-400">
                  <div className="w-10 h-10 rounded-2xl bg-rose-600/20 border border-rose-500/30 flex items-center justify-center flex-shrink-0">
                    <Trash2 className="w-5 h-5 text-rose-400" aria-hidden="true" />
                  </div>
                  <div>
                    <h3
                      id="delete-media-confirm-title"
                      className="font-display text-base font-black text-white"
                    >
                      ¿Quitar "{selectedMedia.title}" del catálogo?
                    </h3>
                    <span className="text-[11px] text-slate-400 font-semibold">
                      Acción de administrador
                    </span>
                  </div>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">
                  Esta película/serie se eliminará permanentemente del catálogo general de TakeVault
                  Pro en el servidor.
                </p>

                <div className="pt-2 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={() => setShowDeleteConfirm(false)}
                    className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 text-xs font-semibold transition-colors disabled:opacity-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={async () => {
                      setIsDeleting(true);
                      await deleteMediaItem(selectedMedia.id);
                      setIsDeleting(false);
                      setShowDeleteConfirm(false);
                    }}
                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-colors flex items-center gap-2 shadow-lg shadow-rose-900/30 disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{isDeleting ? 'Eliminando...' : 'Sí, eliminar del catálogo'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
