import { Database, FileCode2 } from 'lucide-react';
import { useState } from 'react';
import type { EntitySchema, WorkspaceFile } from '../api/studioApi';
import type { Locale } from '../i18n';
import { getDict } from '../i18n';

interface Props {
  locale: Locale;
  version: number;
  files: WorkspaceFile[];
  schemas: EntitySchema[];
  recordCounts: Record<string, number>;
}

type LayerFilter = 'all' | 'frontend' | 'backend' | 'infra';

function getFileLayer(path: string): 'frontend' | 'backend' | 'infra' {
  if (path.startsWith('/backend/')) return 'backend';
  if (path.startsWith('/infra/')) return 'infra';
  return 'frontend';
}

export function FilesSchemaPanel({ locale, version, files, schemas, recordCounts }: Props) {
  const t = getDict(locale);
  const [layer, setLayer] = useState<LayerFilter>('all');
  const [selectedPath, setSelectedPath] = useState<string>(files[0]?.path ?? '');

  const feCount = files.filter((f) => getFileLayer(f.path) === 'frontend').length;
  const beCount = files.filter((f) => getFileLayer(f.path) === 'backend').length;
  const infraCount = files.filter((f) => getFileLayer(f.path) === 'infra').length;

  const visibleFiles = layer === 'all' ? files : files.filter((f) => getFileLayer(f.path) === layer);
  const activeFile = visibleFiles.find((f) => f.path === selectedPath) ?? visibleFiles[0];

  const badgeStyle = (l: 'frontend' | 'backend' | 'infra') => {
    if (l === 'backend') return 'bg-[#E10613] text-white';
    if (l === 'infra') return 'bg-neutral-200 text-neutral-700';
    return 'bg-[#0a0a0b] text-white';
  };

  return (
    <div className="space-y-6 p-5 text-sm">
      {/* Workspace Files (FE / BE / Infra separated) */}
      <div>
        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#0a0a0b]">
            <FileCode2 className="h-4 w-4 text-[#E10613]" />
            {t.files.workspaceFiles} ({files.length})
          </h2>
          <span className="border border-neutral-200 bg-neutral-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#0a0a0b]">
            {t.files.version} v{version}
          </span>
        </div>

        {/* Layer Filter Bar */}
        <div className="mb-2.5 flex border border-neutral-200 bg-neutral-50 text-[11px] font-semibold">
          {(
            [
              ['all', `All (${files.length})`],
              ['frontend', `Frontend (${feCount})`],
              ['backend', `Backend (${beCount})`],
              ['infra', `Infra (${infraCount})`],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setLayer(k)}
              className={`flex-1 py-1.5 transition ${
                layer === k ? 'bg-[#0a0a0b] text-white' : 'text-neutral-600 hover:text-[#0a0a0b]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {visibleFiles.length === 0 ? (
          <p className="border border-dashed border-neutral-300 bg-neutral-50 p-4 text-xs text-neutral-500">
            {t.files.noFiles}
          </p>
        ) : (
          <div className="grid grid-cols-1 border border-neutral-200 lg:grid-cols-12">
            <div className="max-h-80 space-y-0.5 overflow-y-auto border-b border-neutral-200 bg-neutral-50 p-2 lg:col-span-5 lg:border-b-0 lg:border-r">
              {visibleFiles.map((f) => {
                const l = getFileLayer(f.path);
                const selected = activeFile?.path === f.path;
                return (
                  <button
                    key={f.path}
                    type="button"
                    onClick={() => setSelectedPath(f.path)}
                    className={`flex w-full items-center justify-between gap-2 px-2 py-1.5 text-left font-mono text-[11px] transition ${
                      selected
                        ? 'bg-[#0a0a0b] font-semibold text-white'
                        : 'text-neutral-700 hover:bg-neutral-200/70'
                    }`}
                  >
                    <span className="truncate">{f.path}</span>
                    <span
                      className={`shrink-0 px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                        selected ? 'bg-white/20 text-white' : badgeStyle(l)
                      }`}
                    >
                      {l === 'frontend' ? 'FE' : l === 'backend' ? 'BE' : 'INFRA'}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="bg-[#0a0a0b] lg:col-span-7">
              <div className="border-b border-neutral-800 px-3.5 py-2 font-mono text-[10px] text-neutral-400">
                {activeFile?.path}
              </div>
              <pre className="max-h-72 overflow-auto p-3.5 font-mono text-[11px] leading-relaxed text-neutral-200">
                {activeFile?.content ?? ''}
              </pre>
            </div>
          </div>
        )}
      </div>

      {/* Entity Schemas */}
      <div>
        <h2 className="mb-2.5 flex items-center gap-1.5 text-sm font-bold text-[#0a0a0b]">
          <Database className="h-4 w-4 text-[#E10613]" />
          {t.files.schemasTitle} ({schemas.length})
        </h2>
        {schemas.length === 0 ? (
          <p className="border border-dashed border-neutral-300 bg-neutral-50 p-4 text-xs text-neutral-500">
            {t.files.noSchemas}
          </p>
        ) : (
          <div className="overflow-x-auto border border-neutral-200">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-neutral-200 bg-neutral-50 font-mono text-[11px] uppercase text-neutral-500">
                <tr>
                  <th className="px-3 py-2.5">{t.files.collection}</th>
                  <th className="px-3 py-2.5">{t.files.fields}</th>
                  <th className="px-3 py-2.5 text-right">{t.files.records}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200 bg-white">
                {schemas.map((s) => (
                  <tr key={s.collection_name}>
                    <td className="px-3 py-2.5 font-mono font-semibold text-[#E10613]">{s.collection_name}</td>
                    <td className="px-3 py-2.5 text-neutral-700">
                      {s.fields_json.map((f) => `${f.name}:${f.type}`).join(', ')}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-bold text-[#0a0a0b]">
                      {recordCounts[s.collection_name] ?? 0}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
