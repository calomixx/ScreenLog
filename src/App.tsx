import React, { Suspense, lazy } from 'react';
import { MediaProvider, useMedia } from './context/MediaContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { BirthdayOverlay } from './components/BirthdayOverlay';
import { BirthdayWallModal } from './components/BirthdayWallModal';
import { LandingPublicView } from './components/LandingPublicView';
import { LogoLockup, LogoMark } from './components/Logo';
import { Toast } from './components/ui/Toast';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { Loader2, ShieldAlert } from 'lucide-react';
import { isSystemMonitorUser } from './types';

// Lazy-loaded Views (Code Splitting for instant initial page load)
const SystemDashboardView = lazy(() =>
  import('./components/SystemDashboardView').then((m) => ({ default: m.SystemDashboardView })),
);
const CatalogView = lazy(() =>
  import('./components/CatalogView').then((m) => ({ default: m.CatalogView })),
);
const CineMatchView = lazy(() =>
  import('./components/CineMatchView').then((m) => ({ default: m.CineMatchView })),
);
const MyListView = lazy(() =>
  import('./components/MyListView').then((m) => ({ default: m.MyListView })),
);
const UserStatsPanel = lazy(() =>
  import('./components/UserStatsPanel').then((m) => ({ default: m.UserStatsPanel })),
);
const AdminPanelView = lazy(() =>
  import('./components/AdminPanelView').then((m) => ({ default: m.AdminPanelView })),
);
const AccountView = lazy(() =>
  import('./components/AccountView').then((m) => ({ default: m.AccountView })),
);
const AuthScreen = lazy(() =>
  import('./components/AuthScreen').then((m) => ({ default: m.AuthScreen })),
);
const SetupScreen = lazy(() =>
  import('./components/SetupScreen').then((m) => ({ default: m.SetupScreen })),
);
const ForcedPasswordChange = lazy(() =>
  import('./components/ForcedPasswordChange').then((m) => ({ default: m.ForcedPasswordChange })),
);
const ForbiddenView = lazy(() =>
  import('./components/ForbiddenView').then((m) => ({ default: m.ForbiddenView })),
);

// Lazy-loaded Modals (Downloaded only when opened)
const DetailModal = lazy(() =>
  import('./components/DetailModal').then((m) => ({ default: m.DetailModal })),
);
const AddMediaModal = lazy(() =>
  import('./components/AddMediaModal').then((m) => ({ default: m.AddMediaModal })),
);
const TrailerModal = lazy(() =>
  import('./components/TrailerModal').then((m) => ({ default: m.TrailerModal })),
);
const EditProfileModal = lazy(() =>
  import('./components/EditProfileModal').then((m) => ({ default: m.EditProfileModal })),
);
const EditMediaModal = lazy(() =>
  import('./components/EditMediaModal').then((m) => ({ default: m.EditMediaModal })),
);
const AIAssistantModal = lazy(() =>
  import('./components/AIAssistantModal').then((m) => ({ default: m.AIAssistantModal })),
);
const CineRouletteModal = lazy(() =>
  import('./components/CineRouletteModal').then((m) => ({ default: m.CineRouletteModal })),
);

const Splash: React.FC = () => (
  <div className="min-h-dvh bg-ink flex flex-col items-center justify-center gap-5" role="status" aria-live="polite">
    <LogoMark size={64} />
    <div className="flex items-center gap-2 text-sm text-slate-400">
      <Loader2 className="w-4 h-4 animate-spin text-rose-400" aria-hidden="true" />
      Cargando TakeVault Pro...
    </div>
  </div>
);

const ViewLoader: React.FC = () => (
  <div className="min-h-[55vh] flex flex-col items-center justify-center gap-3 text-slate-400" role="status" aria-live="polite">
    <Loader2 className="w-6 h-6 animate-spin text-rose-500" aria-hidden="true" />
    <span className="text-xs font-medium tracking-wide">Preparando vista...</span>
  </div>
);

/**
 * Portal Público ("AFUERA"):
 * Diseño editorial independiente con su propia barra de portada, mural cinemático y footer amplio.
 * No comparte el Navbar operativo ni el aspecto interno del sistema.
 */
const PublicPortalShell: React.FC = () => {
  const { selectedMediaId, isTrailerModalOpen, isAssistantOpen, isRouletteOpen } = useMedia();
  return (
    <>
      <LandingPublicView />
      <Suspense fallback={null}>
        {selectedMediaId && <DetailModal />}
        {isTrailerModalOpen && <TrailerModal />}
        {isAssistantOpen && <AIAssistantModal />}
        {isRouletteOpen && <CineRouletteModal />}
      </Suspense>
    </>
  );
};

/**
 * Espacio de Trabajo Privado ("ADENTRO"):
 * Entorno de aplicación operativo con Navbar de herramientas, buscador, IA, estadísticas y dashboard privado.
 */
const MainAppContent: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    mediaList,
    toastMessage,
    dismissToast,
    selectedMediaId,
    isAddModalOpen,
    isTrailerModalOpen,
    isEditProfileModalOpen,
    isEditMediaModalOpen,
    isAssistantOpen,
    isRouletteOpen,
    isBirthdayWallOpen,
    setIsBirthdayWallOpen,
    isBirthdayGiftOpen,
    setIsBirthdayGiftOpen,
  } = useMedia();
  const { currentUser, isWorkspaceGuest, exitToPublic, settings, firebaseLinkError } = useAuth();
  const isStaffUser = currentUser?.role === 'owner' || currentUser?.role === 'admin';
  const isMonitor = isSystemMonitorUser(currentUser);
  const modules = settings.modules;

  const renderTab = () => {
    if (isMonitor) {
      if (activeTab === 'explorar') return <CatalogView />;
      if (activeTab === 'cuenta') return currentUser ? <AccountView /> : <AdminPanelView />;
      return <AdminPanelView />;
    }
    if (activeTab === 'explorar' && modules?.explorar !== false) return <CatalogView />;
    if (activeTab === 'recomendados' && modules?.match !== false) return <CineMatchView />;
    if (activeTab === 'mi_lista' && modules?.miLista !== false) return <MyListView />;
    if (activeTab === 'estadisticas' && modules?.estadisticas !== false) return <UserStatsPanel standalone />;
    if (activeTab === 'admin') {
      return isStaffUser ? (
        <AdminPanelView />
      ) : (
        <ForbiddenView
          section="Panel de administración"
          onBack={() => setActiveTab('sistema')}
          onHome={() => setActiveTab('sistema')}
        />
      );
    }
    if (activeTab === 'cuenta') {
      return currentUser ? <AccountView /> : <SystemDashboardView />;
    }
    return <SystemDashboardView />;
  };

  return (
    <div className="min-h-dvh bg-ink text-slate-100 flex flex-col overflow-x-clip selection:bg-rose-500 selection:text-white">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-[60] focus:px-4 focus:py-2 focus:rounded-xl focus:bg-rose-600 focus:text-white focus:text-sm focus:font-bold"
      >
        Saltar al contenido
      </a>
      <Navbar />

      {currentUser && firebaseLinkError && (
        <div className="bg-amber-500/10 border-b border-amber-500/25 px-4 py-2 text-[11px] sm:text-xs text-amber-200 flex items-center justify-center gap-2 text-center">
          <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>
            <strong>Aviso de sincronización Firebase:</strong> {firebaseLinkError}
          </span>
        </div>
      )}

      {/* Subtle indicator when browsing workspace as guest */}
      {!currentUser && isWorkspaceGuest && (
        <div className="bg-amber-500/10 border-b border-amber-500/20 px-4 py-2 text-[11px] sm:text-xs text-amber-200 flex items-center justify-center gap-3 flex-wrap">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
            Estás en vista de <strong>Invitado</strong> dentro del sistema. Crea una cuenta para guardar tu lista de forma permanente.
          </span>
          <button
            type="button"
            onClick={() => exitToPublic(true)}
            className="underline font-bold text-amber-300 hover:text-white"
          >
            Salir a la portada
          </button>
        </div>
      )}

      <main id="main-content" className="flex-1 max-w-7xl w-full min-w-0 mx-auto px-3 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-28 md:pb-10">
        <ErrorBoundary section="esta vista">
          <Suspense fallback={<ViewLoader />}>{renderTab()}</Suspense>
        </ErrorBoundary>
      </main>

      <Toast message={toastMessage} onDismiss={dismissToast} />

      <Suspense fallback={null}>
        {selectedMediaId && <DetailModal />}
        {isAddModalOpen && <AddMediaModal />}
        {isTrailerModalOpen && <TrailerModal />}
        {isEditProfileModalOpen && <EditProfileModal />}
        {isEditMediaModalOpen && <EditMediaModal />}
        {isAssistantOpen && <AIAssistantModal />}
        {isRouletteOpen && <CineRouletteModal />}
        <BirthdayOverlay
          forceOpen={isBirthdayGiftOpen}
          onForceClose={() => setIsBirthdayGiftOpen(false)}
          onOpenWall={() => setIsBirthdayWallOpen(true)}
        />
        <BirthdayWallModal
          isOpen={isBirthdayWallOpen}
          onClose={() => setIsBirthdayWallOpen(false)}
        />
      </Suspense>

      <footer className="border-t border-white/5 bg-surface text-slate-400 pt-6 pb-24 md:py-6 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-4">
          <LogoLockup size={34} showTagline={false} />

          <nav className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 sm:gap-5 text-xs font-semibold" aria-label="Navegación interna">
            {isMonitor ? (
              <>
                <button type="button" onClick={() => setActiveTab('admin')} className="hover:text-white transition-colors">
                  Monitoreo y Soporte
                </button>
                <button type="button" onClick={() => setActiveTab('explorar')} className="hover:text-white transition-colors">
                  Explorar Catálogo
                </button>
                <button type="button" onClick={() => setActiveTab('cuenta')} className="hover:text-white transition-colors">
                  Cuenta Monitor
                </button>
              </>
            ) : (
              <>
                <button type="button" onClick={() => setActiveTab('sistema')} className="hover:text-white transition-colors">
                  Mi Sala
                </button>
                {modules?.explorar !== false && (
                  <button type="button" onClick={() => setActiveTab('explorar')} className="hover:text-white transition-colors">
                    Explorar
                  </button>
                )}
                {modules?.match !== false && (
                  <button type="button" onClick={() => setActiveTab('recomendados')} className="hover:text-white transition-colors">
                    CineMatch
                  </button>
                )}
                {modules?.miLista !== false && (
                  <button type="button" onClick={() => setActiveTab('mi_lista')} className="hover:text-white transition-colors">
                    Mi Lista
                  </button>
                )}
                {modules?.estadisticas !== false && (
                  <button type="button" onClick={() => setActiveTab('estadisticas')} className="hover:text-white transition-colors">
                    Estadísticas
                  </button>
                )}
              </>
            )}
          </nav>

          <div className="text-[11px] text-slate-500 text-center md:text-right">
            <span>{mediaList.length} títulos catalogados</span>
            <span className="mx-2 text-slate-700">•</span>
            <span>Espacio de Trabajo · TakeVault Pro</span>
          </div>
        </div>
      </footer>
    </div>
  );
};

const AppGate: React.FC = () => {
  const { loading, needsSetup, currentUser, isGuest, isWorkspaceGuest, pendingLoginMode } = useAuth();

  if (loading) return <Splash />;
  if (needsSetup) {
    return (
      <Suspense fallback={<Splash />}>
        <SetupScreen />
      </Suspense>
    );
  }
  if (currentUser?.mustChangePassword) {
    return (
      <Suspense fallback={<Splash />}>
        <ForcedPasswordChange />
      </Suspense>
    );
  }
  if (!currentUser && !isGuest) {
    return (
      <Suspense fallback={<Splash />}>
        <AuthScreen key={pendingLoginMode} initialMode={pendingLoginMode} />
      </Suspense>
    );
  }
  if (!currentUser && !isWorkspaceGuest) return <PublicPortalShell />;
  return <MainAppContent />;
};

export default function App() {
  return (
    <AuthProvider>
      <MediaProvider>
        <AppGate />
      </MediaProvider>
    </AuthProvider>
  );
}
