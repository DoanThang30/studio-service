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

export function FilesSchemaPanel({ locale, version, files, schemas, recordCounts }: Props) {
  const t = getDict(locale);
  const [selectedPath, setSelectedPath] = useState<string>(files[0]?.path ?? '');
  const activeFile = files.find((f) => f.path === selectedPath) ?? files[0];

  return (
    <div className="space-y-5 p-4 text-sm">
      {/* Workspace Files */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="flex items-center gap-1.5 font-semibold text-white">
            <FileCode2 className="h-4 w-4 text-indigo-400" />
            {t.files.workspaceFiles} ({files.length})
          </h2>
          <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-xs text-indigo-300">
            {t.files.version} v{version}
          </span>
        </div>

        {files.length === 0 ? (
          <p className="rounded-lg border border-slate-800 bg-slate-900/50 p-3 text-xs text-slate-400">
            {t.files.noFiles}
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-2 lg:grid-cols-3">
            <div className="max-h-64 space-y-1 overflow-y-auto rounded-lg border border-slate-800 bg-slate-900/60 p-2">
              {files.map((f) => (
                <button
                  key={f.path}
                  type="button"
                  onClick={() => setSelectedPath(f.path)}
                  className={`block w-full truncate rounded px-2 py-1 text-left font-mono text-xs ${
                    activeFile?.path === f.path
                      ? 'bg-indigo-600/20 text-indigo-300'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {f.path}
                </button>
              ))}
            </div>
            <div className="lg:col-span-2">
              <pre className="max-h-64 overflow-auto rounded-lg border border-slate-800 bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-slate-300">
                {activeFile?.content ?? ''}
              </pre>
            </div>
          </div>
        )}
      </div>

      {/* Entity Schemas */}
      <div>
        <h2 className="mb-2 flex items-center gap-1.5 font-semibold text-white">
          <Database className="h-4 w-4 text-emerald-400" />
          {t.files.schemasTitle} ({schemas.length})
        </h2>
        {schemas.length === 0 ? (
          <p className="rounded-lg border border-slate-800 bg-slate-900/50 p-3 text-xs text-slate-400">
            {t.files.noSchemas}
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-slate-800">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-900 text-slate-400">
                <tr>
                  <th className="px-3 py-2">{t.files.collection}</th>
                  <th className="px-3 py-2">{t.files.fields}</th>
                  <th className="px-3 py-2 text-right">{t.files.records}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 bg-slate-950/60">
                {schemas.map((s) => (
                  <tr key={s.collection_name}>
                    <td className="px-3 py-2 font-mono font-medium text-emerald-300">{s.collection_name}</td>
                    <td className="px-3 py-2 text-slate-300">
                      {s.fields_json.map((f) => `${f.name}:${f.type}`).join(', ')}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-slate-200">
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
