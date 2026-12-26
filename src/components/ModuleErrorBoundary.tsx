import { AlertTriangle, RefreshCw, RotateCcw } from 'lucide-react';
import { Component, type ErrorInfo, type ReactNode } from 'react';
import i18n from '../i18n';
import { useStudioStore } from '../store/useStudioStore';

interface ModuleErrorBoundaryProps {
  moduleName: string;
  children: ReactNode;
}

interface ModuleErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

/**
 * Isolates runtime UI errors inside each top-level studio section (PLAY, FRANKENSOUND, LEARN,
 * STUDIO, SOUND HUB, PROFILE) so one module crash never takes down the rest of the app.
 */
export class ModuleErrorBoundary extends Component<
  ModuleErrorBoundaryProps,
  ModuleErrorBoundaryState
> {
  constructor(props: ModuleErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ModuleErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Unexpected module error',
    };
  }

  override componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Kept clean without console spam; state displays safe recovery UI
  }

  private handleReloadModule = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  private handleResetAudio = () => {
    useStudioStore.getState().stopStudio();
    useStudioStore.getState().stopJam();
    void useStudioStore.getState().unlockAudio();
    this.setState({ hasError: false, errorMessage: '' });
  };

  override render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const t = i18n.t.bind(i18n);
    return (
      <div className="mx-auto my-12 max-w-xl rounded-2xl border border-rose-500/40 bg-zinc-900/90 p-6 text-center shadow-2xl">
        <AlertTriangle className="mx-auto h-10 w-10 text-rose-400" />
        <h2 className="mt-3 text-lg font-black text-white">
          {t('recovery.moduleCrashed', { module: this.props.moduleName })}
        </h2>
        <p className="mt-1.5 font-mono text-xs text-rose-300">{this.state.errorMessage}</p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={this.handleReloadModule}
            className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500 px-4 py-2 text-xs font-black uppercase text-zinc-950 hover:bg-cyan-400"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>{t('recovery.reloadModule')}</span>
          </button>
          <button
            type="button"
            onClick={this.handleResetAudio}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-2 text-xs font-bold uppercase text-zinc-200 hover:bg-zinc-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{t('recovery.resetAudio')}</span>
          </button>
        </div>
      </div>
    );
  }
}
