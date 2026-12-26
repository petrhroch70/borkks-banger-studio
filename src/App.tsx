import { RotateCcw, X } from 'lucide-react';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Header } from './components/Header';
import { MidiStatusBar } from './components/MidiStatusBar';
import { ModuleErrorBoundary } from './components/ModuleErrorBoundary';
import { readPatchFromCurrentUrl } from './core/viral/patchCard';
import { FrankensoundView } from './features/frankensound/FrankensoundView';
import { LearnView } from './features/learn/LearnView';
import { PlayView } from './features/play/PlayView';
import { ProfileView } from './features/profile/ProfileView';
import { SoundHubView } from './features/soundhub/SoundHubView';
import { StudioView } from './features/studio/StudioView';
import { ACCENT_THEMES, useProfileStore } from './store/useProfileStore';
import { useStudioStore } from './store/useStudioStore';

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
      }
    });
  }, [initRuntime, loadFrankenPatch, setActiveSection]);

  return (
    <div className="flex min-h-screen flex-col bg-zinc-950 text-zinc-100">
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
      </main>
    </div>
  );
}

export default App;
