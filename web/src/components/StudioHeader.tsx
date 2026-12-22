import { Download, Lock, LogOut, Sparkles } from 'lucide-react';
import type { ModuleManifestSummary } from '../api/studioApi';
import type { Locale } from '../i18n';
import { getDict } from '../i18n';

interface Props {
  projectName: string;
  projectSlug: string;
  modules: ModuleManifestSummary[];
  locale: Locale;
  onLocaleChange: (loc: Locale) => void;
  targetBackend: string;
  exportUnlocked: boolean;
  onOpenExport: () => void;
  onSignOut: () => void;
}

export function StudioHeader({
  projectName,
  projectSlug,
  modules,
  locale,
  onLocaleChange,
  targetBackend,
  exportUnlocked,
  onOpenExport,
  onSignOut,
}: Props) {
  const t = getDict(locale);

  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/90 px-4 py-2.5">
      <div className="flex items-center gap-3">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
          <Sparkles className="h-4 w-4" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-sm font-semibold text-white">{projectName}</h1>
            <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-xs text-slate-400">
              {projectSlug}
            </span>
          </div>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {modules.map((m) => (
              <span
                key={m.key ?? m.name}
                className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-[11px] font-medium text-indigo-300"
              >
                {m.name}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <span className="hidden rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 font-mono text-xs text-slate-300 sm:inline-block">
          {targetBackend}
        </span>

        <div className="flex overflow-hidden rounded-md border border-slate-700 bg-slate-800 text-xs">
          <button
            type="button"
            onClick={() => onLocaleChange('en')}
            className={`px-2 py-1 font-medium transition ${locale === 'en' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
          >
            EN
          </button>
          <button
            type="button"
            onClick={() => onLocaleChange('vi')}
            className={`px-2 py-1 font-medium transition ${locale === 'vi' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
          >
            VI
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenExport}
          className="flex items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-500"
        >
          {exportUnlocked ? <Download className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
          {exportUnlocked ? t.exportProject : t.unlockAndExport}
        </button>

        <button
          type="button"
          title="Sign Out"
          onClick={onSignOut}
          className="rounded-md border border-slate-700 bg-slate-800 p-1.5 text-slate-300 transition hover:bg-slate-700 hover:text-white"
        >
          <LogOut className="h-3.5 w-3.5" />
        </button>
      </div>
    </header>
  );
}
