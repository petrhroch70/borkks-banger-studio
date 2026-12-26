import { useEffect } from 'react';
import { Header } from './components/Header';
import { MidiStatusBar } from './components/MidiStatusBar';
import { SectionPlaceholder } from './features/placeholders/SectionPlaceholder';
import { PlayView } from './features/play/PlayView';
import { ProfileView } from './features/profile/ProfileView';
import { useStudioStore } from './store/useStudioStore';

export function App() {
  const activeSection = useStudioStore((s) => s.activeSection);
  const initRuntime = useStudioStore((s) => s.initRuntime);

  useEffect(() => {
    void initRuntime();
  }, [initRuntime]);

  return (
    <div className="flex min-h-screen flex-col bg-zinc-950 text-zinc-100">
      <Header />
      <MidiStatusBar />
      <main className="flex-1">
        {activeSection === 'play' && <PlayView />}
        {activeSection === 'profile' && <ProfileView />}
        {activeSection === 'frankensound' && <SectionPlaceholder sectionKey="frankensound" />}
        {activeSection === 'learn' && <SectionPlaceholder sectionKey="learn" />}
        {activeSection === 'studio' && <SectionPlaceholder sectionKey="studio" />}
        {activeSection === 'soundhub' && <SectionPlaceholder sectionKey="soundhub" />}
      </main>
    </div>
  );
}

export default App;
