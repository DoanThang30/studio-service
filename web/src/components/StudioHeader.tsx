import { Download, Lock, LogOut, Plus } from 'lucide-react';
import { useState } from 'react';
import type { ModuleManifestSummary, UserProjectSummary } from '../api/studioApi';
import type { Locale } from '../i18n';
import { getDict } from '../i18n';

interface Props {
  projectId: string;
  projectName: string;
  projectSlug: string;
  projects: UserProjectSummary[];
  userEmail: string;
  modules: ModuleManifestSummary[];
  locale: Locale;
  onLocaleChange: (loc: Locale) => void;
  targetBackend: string;
  exportUnlocked: boolean;
  onSelectProject: (projectId: string) => void;
  onCreateProject: (name: string) => Promise<void>;
  onOpenExport: () => void;
  onSignOut: () => void;
}

export function StudioHeader({
  projectId,
  projectName,
  projects,
  userEmail,
  locale,
  onLocaleChange,
  exportUnlocked,
  onSelectProject,
  onCreateProject,
  onOpenExport,
  onSignOut,
}: Props) {
  const t = getDict(locale);
  const [creating, setCreating] = useState(false);

  const handleNewProject = async () => {
    const label = locale === 'vi' ? 'Nhập tên dự án mới:' : 'Enter a name for your new project:';
    const raw = window.prompt(label, '');
    const name = raw?.trim() ?? '';
    if (!name) return;
    setCreating(true);
    try {
      await onCreateProject(name);
    } finally {
      setCreating(false);
    }
  };

  return (
    <header className="flex items-center justify-between gap-2 border-b border-neutral-200 bg-white px-3 py-2.5 sm:px-5 sm:py-3">
      <div className="flex min-w-0 items-center gap-2.5">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center bg-[#E10613] text-xs font-black text-white">
          C
        </div>
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          {projects.length > 0 ? (
            <select
              aria-label="Active project"
              value={projectId}
              onChange={(e) => onSelectProject(e.target.value)}
              className="max-w-[150px] truncate border border-neutral-300 bg-white px-2 py-0.5 text-sm font-bold tracking-tight text-[#0a0a0b] focus:border-[#0a0a0b] focus:outline-none sm:max-w-[240px]"
            >
              {projects.map((p) => (
                <option key={p.project_id} value={p.project_id}>
                  {p.project_name}
                </option>
              ))}
            </select>
          ) : (
            <h1 className="truncate text-sm font-bold tracking-tight text-[#0a0a0b]">{projectName}</h1>
          )}
          <button
            type="button"
            disabled={creating}
            onClick={() => void handleNewProject()}
            title={locale === 'vi' ? 'Tạo dự án mới' : 'Create new project'}
            className="flex shrink-0 items-center gap-1 border border-neutral-300 bg-white px-1.5 py-0.5 text-[11px] font-semibold text-neutral-700 transition hover:border-[#0a0a0b] hover:text-[#0a0a0b] disabled:opacity-50"
          >
            <Plus className="h-3 w-3" />
            <span className="hidden sm:inline">{locale === 'vi' ? 'Mới' : 'New'}</span>
          </button>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        {userEmail && (
          <span
            title={userEmail}
            className="hidden max-w-[180px] truncate border border-neutral-200 bg-neutral-50 px-2 py-1 font-mono text-[11px] text-neutral-600 md:inline-block"
          >
            {userEmail}
          </span>
        )}
        <div className="flex border border-neutral-200 text-[11px] font-semibold">
          <button
            type="button"
            onClick={() => onLocaleChange('en')}
            className={`px-2 py-1 transition ${locale === 'en' ? 'bg-[#0a0a0b] text-white' : 'text-neutral-500 hover:text-[#0a0a0b]'}`}
          >
            EN
          </button>
          <button
            type="button"
            onClick={() => onLocaleChange('vi')}
            className={`px-2 py-1 transition ${locale === 'vi' ? 'bg-[#0a0a0b] text-white' : 'text-neutral-500 hover:text-[#0a0a0b]'}`}
          >
            VI
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenExport}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-white transition sm:px-3.5 ${
            exportUnlocked ? 'bg-[#0a0a0b] hover:bg-[#E10613]' : 'bg-[#E10613] hover:bg-[#c10510]'
          }`}
        >
          {exportUnlocked ? <Download className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
          <span className="hidden sm:inline">{exportUnlocked ? t.exportProject : t.unlockAndExport}</span>
          <span className="sm:hidden">Export</span>
        </button>

        <button
          type="button"
          title="Sign Out"
          onClick={onSignOut}
          className="border border-neutral-200 bg-white p-1.5 text-neutral-600 transition hover:border-[#0a0a0b] hover:text-[#0a0a0b]"
        >
          <LogOut className="h-3.5 w-3.5" />
        </button>
      </div>
    </header>
  );
}
