import { ArrowLeft, Layers } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ACCENT_THEMES, useProfileStore } from '../../store/useProfileStore';
import { useStudioStore } from '../../store/useStudioStore';

export type PlaceholderSectionKey = 'frankensound' | 'learn' | 'studio' | 'soundhub';

interface SectionPlaceholderProps {
  sectionKey: PlaceholderSectionKey;
}

export function SectionPlaceholder({ sectionKey }: SectionPlaceholderProps) {
  const { t } = useTranslation();
  const setActiveSection = useStudioStore((s) => s.setActiveSection);
  const profiles = useProfileStore((s) => s.profiles);
  const activeProfileId = useProfileStore((s) => s.activeProfileId);
  const activeProfile = profiles.find((p) => p.id === activeProfileId) ?? profiles[0]!;
  const theme = ACCENT_THEMES[activeProfile.accent];

  return (
    <div className="mx-auto flex max-w-3xl flex-col items-center justify-center px-4 py-16 text-center">
      <div className={`mb-4 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-bold ${theme.badgeClass}`}>
        <Layers className="h-3.5 w-3.5" />
        <span>
          {t('placeholders.roadmapTag')} {t(`placeholders.${sectionKey}.phase`)}
        </span>
      </div>

      <h2 className="text-2xl font-black tracking-tight text-zinc-100">
        {t(`placeholders.${sectionKey}.title`)}
      </h2>

      <p className="mt-3 max-w-xl text-sm leading-relaxed text-zinc-400">
        {t(`placeholders.${sectionKey}.desc`)}
      </p>

      <button
        type="button"
        onClick={() => setActiveSection('play')}
        className={`mt-6 inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-black uppercase tracking-wider ${theme.buttonClass}`}
      >
        <ArrowLeft className="h-4 w-4" />
        <span>{t('placeholders.backToPlay')}</span>
      </button>
    </div>
  );
}
