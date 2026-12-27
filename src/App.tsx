import { RotateCcw, X } from 'lucide-react';
import { lazy, Suspense, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Header } from './components/Header';
import { MidiStatusBar } from './components/MidiStatusBar';
import { ModuleErrorBoundary } from './components/ModuleErrorBoundary';
import { readPatchFromCurrentUrl } from './core/viral/patchCard';
import { PlayView } from './features/play/PlayView';
import { ACCENT_THEMES, useProfileStore } from './store/useProfileStore';
import { useStudioStore } from './store/useStudioStore';

// Lazy-load secondary views so initial PLAY / PWA load stays ultra-fast
const FrankensoundView = lazy(() =>
  import('./features/frankensound/FrankensoundView').then((m) => ({ default: m.FrankensoundView }))
);
const LearnView = lazy(() =>
  import('./features/learn/LearnView').then((m) => ({ default: m.LearnView }))
);
const StudioView = lazy(() =>
  import('./features/studio/StudioView').then((m) => ({ default: m.StudioView }))
);
const SoundHubView = lazy(() =>
  import('./features/soundhub/SoundHubView').then((m) => ({ default: m.SoundHubView }))
);
const ProfileView = lazy(() =>
  import('./features/profile/ProfileView').then((m) => ({ default: m.ProfileView }))
);

function ModuleLoadingFallback() {
  return (
    <div className="flex min-h-[360px] items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-zinc-700 border-t-cyan-400" />
    </div>
  );
}

export function App() {
  const { t } = useTranslation();
  const activeSection = useStudioStore((s) => s.activeSection);
  const autosaveAvailable = useStudioStore((s) => s.snapshot.autosaveAvailable);
  const initRuntime = useStudioStore((s) => s.initRuntime);
  const loadFrankenPatch = useStudioStore((s) => s.loadFrankenPatch);
  const setActiveSection = useStudioStore((s) => s.setActiveSection);
  const restoreAutosaveDraft = useStudioStore((s) => s.restoreAutosaveDraft);
  const dismissAutosaveDraft = useStudioStore((s) => s.dismissAutosaveDraft);
  const activeProfile = useProfileStore(
    (s) => s.profiles.find((p) => p.id === s.activeProfileId) ?? s.profiles[0]!
  );

  useEffect(() => {
    const theme = ACCENT_THEMES[activeProfile.accent];
    document.documentElement.style.setProperty('--bbs-accent', theme.hex);
  }, [activeProfile.accent]);

  useEffect(() => {
    void initRuntime().then(() => {
      const sharedPatch = readPatchFromCurrentUrl();
      if (sharedPatch) {
        loadFrankenPatch(sharedPatch, true);
        setActiveSection('frankensound');
        return;
      }
      const params = new URLSearchParams(window.location.search);
      const challengeSong = params.get('song');
      if (challengeSong) {
        const beat = Math.max(0, Math.min(100, Number(params.get('beat') ?? '80') || 80));
        try {
          window.sessionStorage.setItem(
            'bbs-learn-challenge',
            JSON.stringify({ songId: challengeSong, beat })
          );
        } catch {
          // ignore storage errors
        }
        setActiveSection('learn');
      }
    });
  }, [initRuntime, loadFrankenPatch, setActiveSection]);

  return (
    <div className="flex min-h-screen flex-col text-zinc-100">
      <Header />
      <MidiStatusBar />
      {autosaveAvailable && (
        <div className="border-b border-cyan-500/30 bg-cyan-500/10">
          <div className="mx-auto flex max-w-[1920px] flex-wrap items-center justify-between gap-2 px-3 py-1.5 text-xs text-cyan-200">
            <span>{t('recovery.autosaveBanner')}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void restoreAutosaveDraft()}
                className="inline-flex items-center gap-1 rounded-md bg-cyan-400 px-2.5 py-0.5 text-[11px] font-black text-zinc-950 hover:bg-cyan-300"
              >
                <RotateCcw className="h-3 w-3" />
                <span>{t('recovery.restoreDraft')}</span>
              </button>
              <button
                type="button"
                onClick={() => void dismissAutosaveDraft()}
                className="rounded-md p-0.5 text-cyan-300 hover:bg-cyan-500/20"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
      <main className="flex-1">
        <Suspense fallback={<ModuleLoadingFallback />}>
          {activeSection === 'play' && (
            <ModuleErrorBoundary moduleName={t('nav.play')}>
              <PlayView />
            </ModuleErrorBoundary>
          )}
          {activeSection === 'frankensound' && (
            <ModuleErrorBoundary moduleName={t('nav.frankensound')}>
              <FrankensoundView />
            </ModuleErrorBoundary>
          )}
          {activeSection === 'learn' && (
            <ModuleErrorBoundary moduleName={t('nav.learn')}>
              <LearnView />
            </ModuleErrorBoundary>
          )}
          {activeSection === 'studio' && (
            <ModuleErrorBoundary moduleName={t('nav.studio')}>
              <StudioView />
            </ModuleErrorBoundary>
          )}
          {activeSection === 'soundhub' && (
            <ModuleErrorBoundary moduleName={t('nav.soundhub')}>
              <SoundHubView />
            </ModuleErrorBoundary>
          )}
          {activeSection === 'profile' && (
            <ModuleErrorBoundary moduleName={t('nav.profile')}>
              <ProfileView />
            </ModuleErrorBoundary>
          )}
        </Suspense>
      </main>
    </div>
  );
}

export default App;
