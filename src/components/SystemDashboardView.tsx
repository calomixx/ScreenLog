import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  Sparkles,
  Trophy,
  Plus,
  Bookmark,
  Compass,
  LogOut,
  CheckCircle2,
  Dices,
  Film,
} from 'lucide-react';
import { useMedia } from '../context/MediaContext';
import { useAuth } from '../context/AuthContext';
import { ForcedPasswordChange } from './ForcedPasswordChange';
import { MediaCard } from './MediaCard';
import { computeCinephileStats } from '../lib/cinephileRanks';
import { CinephileBadgesSection } from './CinephileBadgesSection';
import { MEDIA_TYPE_FILTERS } from '../lib/mediaLabels';
import { FilterPills } from './ui/FilterPills';
import { DeferredMount } from './ui/DeferredMount';
import { Skeleton } from './ui/Skeleton';
const UserStatsPanel = lazy(() =>
  import('./UserStatsPanel').then(m => ({ default: m.UserStatsPanel }))
);
import { MediaType } from '../types';

export const SystemDashboardView: React.FC = () => {
  const {
    featuredMedia,
    topClassifiedMedia,
    mostAddedMedia,
    mediaList,
    setActiveTab,
    setIsAddModalOpen,
    currentUser,
    userAvatar,
    myListEntries,
    statusCounts,
    openRoulette,
    logout,
  } = useMedia();
  const { exitToPublic } = useAuth();

  const [topTypeFilter, setTopTypeFilter] = useState<'todos' | MediaType>('todos');
  const [addedTypeFilter, setAddedTypeFilter] = useState<'todos' | MediaType>('todos');
  const [achievementsOpen, setAchievementsOpen] = useState(false);
  const achievementsTriggerRef = useRef<HTMLButtonElement>(null);
  const achievementsMenuRef = useRef<HTMLDivElement>(null);

  const cinephileStats = useMemo(
    () => computeCinephileStats(myListEntries, mediaList),
    [myListEntries, mediaList]
  );

  useEffect(() => {
    if (!achievementsOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        achievementsTriggerRef.current?.contains(target) ||
        achievementsMenuRef.current?.contains(target)
      ) {
        return;
      }
      setAchievementsOpen(false);
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setAchievementsOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [achievementsOpen]);

  const filteredTopClassified = topClassifiedMedia
    .filter(m => (topTypeFilter === 'todos' ? true : m.type === topTypeFilter))
    .slice(0, 10);

  const filteredMostAdded = mostAddedMedia
    .filter(m => (addedTypeFilter === 'todos' ? true : m.type === addedTypeFilter))
    .slice(0, 10);

  const customUserCreated = mediaList.filter(m => m.isCustomUserCreated);

  return (
    <div
      id="system-dashboard-view"
      className="space-y-8 sm:space-y-12 pb-12 sm:pb-16 min-w-0 scroll-mt-20"
    >
      {/* WORKSPACE ACTIVE STATUS BAR (Claramente dentro del sistema) */}
      <div className="relative z-10 isolate flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-[#202028] via-[#17171E] to-[#261A1F] border border-white/15 ring-1 ring-white/5 backdrop-blur-xl shadow-[0_18px_45px_-12px_rgba(0,0,0,0.9),0_10px_30px_-14px_rgba(225,29,72,0.45),inset_0_1px_0_rgba(255,255,255,0.09)]">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="relative shrink-0">
            <img
              src={userAvatar}
              alt={currentUser?.name || 'Invitado'}
              className="w-11 h-11 rounded-xl object-cover ring-2 ring-rose-500/40"
              referrerPolicy="no-referrer"
            />
            <span
              className={`absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full border-2 border-[#16161B] ${
                currentUser ? 'bg-emerald-500' : 'bg-amber-400'
              }`}
              title={currentUser ? 'Sesión activa' : 'Modo invitado'}
            />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border ${
                  currentUser
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                }`}
              >
                {currentUser ? 'Sala Privada Activa' : 'Modo Invitado (Demo)'}
              </span>
              <button
                type="button"
                onClick={() => setActiveTab('estadisticas')}
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gradient-to-r ${cinephileStats.level.gradient} border ${cinephileStats.level.border} text-[10px] font-bold ${cinephileStats.level.textColor} hover:brightness-125 transition-all`}
                title="Ver tus insignias y progreso cinéfilo"
              >
                <span>{cinephileStats.level.icon}</span>
                <span>
                  Nv.{cinephileStats.level.level} {cinephileStats.level.title}
                </span>
                <span className="opacity-75">· {cinephileStats.xp} XP</span>
              </button>
            </div>
            <h2 className="text-base sm:text-lg font-display font-extrabold text-white truncate mt-0.5">
              {currentUser
                ? `Bienvenido a tu sala, ${currentUser.name}`
                : 'Explorando el Sistema Cinéfilo'}
            </h2>

            {/* Compact Badge Icons + Dropdown for Achievements */}
            <div className="mt-1.5 flex items-center">
              <button
                ref={achievementsTriggerRef}
                type="button"
                onClick={() => setAchievementsOpen((open) => !open)}
                aria-expanded={achievementsOpen}
                aria-haspopup="true"
                aria-controls="dashboard-achievements-menu"
                title="Ver mis logros e insignias"
                className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-black/30 hover:bg-white/[0.08] px-2 py-1 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
              >
                <span className="flex items-center -space-x-1">
                  {cinephileStats.badges.map((badge) => (
                    <span
                      key={badge.id}
                      title={`${badge.title}${badge.unlocked ? ' · Logrado' : ` · ${badge.progress}/${badge.target}`}`}
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-lg border text-sm ${
                        badge.unlocked
                          ? 'bg-[#18181C] border-amber-400/40'
                          : 'bg-white/[0.03] border-white/10 opacity-45 grayscale'
                      }`}
                    >
                      {badge.icon}
                    </span>
                  ))}
                </span>
                <span className="text-[11px] font-semibold text-slate-300 whitespace-nowrap">
                  {cinephileStats.unlockedCount}/{cinephileStats.badges.length}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                    achievementsOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <div className="flex items-center gap-2 text-xs bg-black/30 px-3 py-1.5 rounded-xl border border-white/5">
            <Bookmark className="w-3.5 h-3.5 text-rose-400" />
            <span className="text-slate-400">Mi Lista:</span>
            <strong className="text-white">{myListEntries.length}</strong>
          </div>
          <div className="flex items-center gap-2 text-xs bg-black/30 px-3 py-1.5 rounded-xl border border-white/5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            <span className="text-slate-400">Terminadas:</span>
            <strong className="text-white">{statusCounts.terminada}</strong>
          </div>
          <div className="hidden sm:flex items-center gap-2 text-xs bg-black/30 px-3 py-1.5 rounded-xl border border-white/5">
            <Film className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-slate-400">Catálogo:</span>
            <strong className="text-white">{mediaList.length}</strong>
          </div>

          <button
            type="button"
            onClick={() => openRoulette()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-amber-500/20 via-rose-500/20 to-purple-500/20 hover:from-amber-500/30 hover:to-rose-500/30 text-amber-300 hover:text-white border border-amber-500/40 text-xs font-bold transition-all shadow-md active:scale-95"
            title="Girar la ruleta: ¿Qué veo hoy?"
          >
            <Dices className="w-3.5 h-3.5 text-amber-400 animate-spin-slow" />
            <span>¿Qué Veo Hoy? 🎲</span>
          </button>

          <button
            type="button"
            onClick={() => (currentUser ? logout() : exitToPublic(true))}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-950/50 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/35 text-xs font-bold transition-all"
            title="Salir del sistema y regresar a la portada pública"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Salir Afuera</span>
          </button>
        </div>

        {/* Dropdown with full rank & badges details */}
        {achievementsOpen && (
          <div
            ref={achievementsMenuRef}
            id="dashboard-achievements-menu"
            role="region"
            aria-label="Logros e insignias cinematográficas"
            className="absolute left-0 top-full mt-3 z-50 w-full max-w-5xl max-h-[75vh] overflow-y-auto rounded-3xl shadow-2xl"
          >
            <CinephileBadgesSection />
          </div>
        )}
      </div>

      {/* USER GENRE STATISTICS PANEL (RECHARTS) */}
      <DeferredMount fallback={<Skeleton className="h-64 w-full" label="Cargando estadísticas" />}>
        <Suspense fallback={<Skeleton className="h-64 w-full" />}>
          <UserStatsPanel />
        </Suspense>
      </DeferredMount>

      {/* SECTION 1: MÁS CLASIFICADAS (Top Rated) */}
      <section id="section-top-clasificadas" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/5 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-2xl bg-rose-600/10 text-rose-500 border border-rose-500/20 shadow-sm">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-display font-extrabold text-white tracking-tight">
                Más Clasificadas por la Comunidad
              </h2>
              <p className="text-xs text-slate-400">
                Títulos con la mayor puntuación de estrellas y evaluaciones críticas
              </p>
            </div>
          </div>

          {/* Type filters */}
          <FilterPills
            options={MEDIA_TYPE_FILTERS}
            value={topTypeFilter}
            onChange={setTopTypeFilter}
            label="Filtrar más clasificadas por tipo"
            size="sm"
          />
        </div>

        {/* Media Grid with 3D Parallax Perspective */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-6 [perspective:1000px]">
          {filteredTopClassified.map(media => (
            <MediaCard key={media.id} media={media} parallax={true} />
          ))}
        </div>
      </section>

      {/* SECTION 2: MÁS AÑADIDAS A SU LISTA */}
      <section id="section-mas-anadidas" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/5 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-2xl bg-amber-500/10 text-amber-400 border border-amber-500/20 shadow-sm">
              <Bookmark className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-display font-extrabold text-white tracking-tight">
                Más Añadidas a las Listas de Usuarios
              </h2>
              <p className="text-xs text-slate-400">
                Las obras en seguimiento constante y con más listas de pendientes
              </p>
            </div>
          </div>

          {/* Type filters */}
          <FilterPills
            options={MEDIA_TYPE_FILTERS}
            value={addedTypeFilter}
            onChange={setAddedTypeFilter}
            label="Filtrar más añadidas por tipo"
            size="sm"
            activeClass="bg-amber-500 text-slate-950 shadow-md font-bold"
          />
        </div>

        {/* Media Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-6">
          {filteredMostAdded.map(media => (
            <MediaCard key={media.id} media={media} />
          ))}
        </div>
      </section>

      {/* SECTION 3: TÍTULOS REGISTRADOS POR TI O LA COMUNIDAD */}
      {customUserCreated.length > 0 && (
        <section id="section-titulos-propios" className="space-y-4">
          <div className="flex items-center justify-between border-b border-white/5 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2.5 rounded-2xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 shadow-sm">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl sm:text-2xl font-display font-extrabold text-white tracking-tight">
                  Títulos Creados por Usuarios & Admin
                </h2>
                <p className="text-xs text-slate-400">
                  Películas y series subidas con carátulas personalizadas y votaciones activas
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-6">
            {customUserCreated.map(media => (
              <MediaCard key={media.id} media={media} />
            ))}
          </div>
        </section>
      )}

      {/* Banner CTA: Añade tus películas y califica */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-rose-950/60 via-[#161618] to-[#161618] border border-rose-500/30 p-5 sm:p-12 shadow-2xl">
        <div className="relative z-10 max-w-2xl space-y-4">
          <span className="px-3 py-1 rounded-full bg-rose-600 text-white font-extrabold text-xs uppercase tracking-wider shadow-md shadow-rose-900/30">
            ¡Tu Criterio Cuenta!
          </span>
          <h3 className="text-2xl sm:text-4xl font-display font-black text-white leading-tight">
            ¿Viste una película que no está en el catálogo?
          </h3>
          <p className="text-sm text-slate-300 font-light leading-relaxed">
            Puedes añadir cualquier película o serie, subir su carátula, registrar el año, director,
            plataforma donde la viste y tu crítica completa con estrellas y evaluación.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              onClick={() => setIsAddModalOpen(true)}
              className="flex items-center gap-2 px-6 py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-sm shadow-xl shadow-rose-600/25 active:scale-95 transition-all"
            >
              <Plus className="w-4 h-4" />
              Añadir Nueva Película
            </button>

            <button
              onClick={() => setActiveTab('mi_lista')}
              className="flex items-center gap-2 px-5 py-3 rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold text-sm border border-white/10 transition-colors"
            >
              <Bookmark className="w-4 h-4 text-rose-400" />
              Ir a Mi Lista
            </button>

            <button
              onClick={() => setActiveTab('explorar')}
              className="flex items-center gap-2 px-5 py-3 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 font-semibold text-sm border border-white/10 transition-colors"
            >
              <Compass className="w-4 h-4 text-slate-400" />
              Explorar Todo
            </button>
          </div>
        </div>

        <div className="absolute right-0 top-0 bottom-0 w-1/3 opacity-20 pointer-events-none bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-rose-500 to-transparent" />
      </section>
    </div>
  );
};
