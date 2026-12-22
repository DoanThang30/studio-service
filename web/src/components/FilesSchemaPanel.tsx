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
    <div className="space-y-6 p-5 text-sm">
      {/* Workspace Files */}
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

        {files.length === 0 ? (
          <p className="border border-dashed border-neutral-300 bg-neutral-50 p-4 text-xs text-neutral-500">
            {t.files.noFiles}
          </p>
        ) : (
          <div className="grid grid-cols-1 border border-neutral-200 lg:grid-cols-3">
            <div className="max-h-72 space-y-0.5 overflow-y-auto border-b border-neutral-200 bg-neutral-50 p-2 lg:border-b-0 lg:border-r">
              {files.map((f) => (
                <button
                  key={f.path}
                  type="button"
                  onClick={() => setSelectedPath(f.path)}
                  className={`block w-full truncate px-2 py-1.5 text-left font-mono text-xs transition ${
                    activeFile?.path === f.path
                      ? 'bg-[#0a0a0b] font-semibold text-white'
                      : 'text-neutral-700 hover:bg-neutral-200/70'
                  }`}
                >
                  {f.path}
                </button>
              ))}
            </div>
            <div className="bg-[#0a0a0b] lg:col-span-2">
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
