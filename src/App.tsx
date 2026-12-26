import { useEffect } from 'react';
import { Header } from './components/Header';
import { MidiStatusBar } from './components/MidiStatusBar';
import { readPatchFromCurrentUrl } from './core/viral/patchCard';
import { FrankensoundView } from './features/frankensound/FrankensoundView';
import { LearnView } from './features/learn/LearnView';
import { SectionPlaceholder } from './features/placeholders/SectionPlaceholder';
import { PlayView } from './features/play/PlayView';
import { ProfileView } from './features/profile/ProfileView';
import { StudioView } from './features/studio/StudioView';
import { ACCENT_THEMES, useProfileStore } from './store/useProfileStore';
import { useStudioStore } from './store/useStudioStore';

export function App() {
  const activeSection = useStudioStore((s) => s.activeSection);
  const initRuntime = useStudioStore((s) => s.initRuntime);
  const loadFrankenPatch = useStudioStore((s) => s.loadFrankenPatch);
  const setActiveSection = useStudioStore((s) => s.setActiveSection);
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
      <main className="flex-1">
        {activeSection === 'play' && <PlayView />}
        {activeSection === 'frankensound' && <FrankensoundView />}
        {activeSection === 'learn' && <LearnView />}
        {activeSection === 'studio' && <StudioView />}
        {activeSection === 'profile' && <ProfileView />}
        {activeSection === 'soundhub' && <SectionPlaceholder sectionKey="soundhub" />}
      </main>
    </div>
  );
}

export default App;
