import { AlertTriangle, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { EntitySchema, PreviewError, SandboxListResponse, StudioApiClient } from '../api/studioApi';
import type { Locale } from '../i18n';
import { getDict } from '../i18n';

interface Props {
  locale: Locale;
  api: StudioApiClient;
  sandboxCrudUrl: string;
  sandboxToken: string;
  schemas: EntitySchema[];
  previewErrors: PreviewError[];
  refreshSignal: number;
}

export function SandboxInspector({
  locale,
  api,
  sandboxCrudUrl,
  sandboxToken,
  schemas,
  previewErrors,
  refreshSignal,
}: Props) {
  const t = getDict(locale);
  const [collection, setCollection] = useState(schemas[0]?.collection_name ?? '');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<SandboxListResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!collection && schemas[0]) {
      setCollection(schemas[0].collection_name);
    }
  }, [schemas, collection]);

  useEffect(() => {
    if (!collection || !sandboxToken) return;
    setLoading(true);
    api
      .querySandboxCollection(sandboxCrudUrl, sandboxToken, collection, q, page)
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [api, sandboxCrudUrl, sandboxToken, collection, q, page, refreshSignal]);

  return (
    <div className="space-y-5 p-4 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <select
          value={collection}
          onChange={(e) => {
            setCollection(e.target.value);
            setPage(1);
          }}
          className="rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-white"
        >
          {schemas.map((s) => (
            <option key={s.collection_name} value={s.collection_name}>
              {s.collection_name}
            </option>
          ))}
        </select>

        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
          <input
            type="text"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder={t.sandbox.searchPlaceholder}
            className="w-full rounded-md border border-slate-700 bg-slate-950 py-1.5 pl-8 pr-2.5 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Records Table */}
      <div className="rounded-lg border border-slate-800 bg-slate-900/50">
        <div className="flex items-center justify-between border-b border-slate-800 px-3 py-2 text-xs text-slate-400">
          <span>
            {t.sandbox.totalItems}: <strong className="text-white">{data?.pagination.total_items ?? 0}</strong>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!data?.pagination.has_prev}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded bg-slate-800 px-2 py-0.5 text-slate-200 disabled:opacity-40"
            >
              {t.sandbox.prev}
            </button>
            <span className="font-mono">
              {t.sandbox.page} {data?.pagination.page ?? 1} / {Math.max(1, data?.pagination.total_pages ?? 1)}
            </span>
            <button
              type="button"
              disabled={!data?.pagination.has_next}
              onClick={() => setPage((p) => p + 1)}
              className="rounded bg-slate-800 px-2 py-0.5 text-slate-200 disabled:opacity-40"
            >
              {t.sandbox.next}
            </button>
          </div>
        </div>

        <div className="max-h-56 overflow-auto p-2">
          {loading ? (
            <p className="p-2 text-xs text-slate-500">Loading...</p>
          ) : !data || data.items.length === 0 ? (
            <p className="p-2 text-xs text-slate-500">{t.sandbox.noRecords}</p>
          ) : (
            <div className="space-y-1.5">
              {data.items.map((row) => (
                <pre
                  key={row.id}
                  className="overflow-x-auto rounded bg-slate-950 p-2 font-mono text-[11px] text-slate-300"
                >
                  {JSON.stringify({ id: row.id, ...row.data }, null, 2)}
                </pre>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Live Preview Errors Feed */}
      <div>
        <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-400">
          <AlertTriangle className="h-3.5 w-3.5" />
          {t.sandbox.previewErrors} ({previewErrors.length})
        </h3>
        {previewErrors.length === 0 ? (
          <p className="rounded-lg border border-slate-800 bg-slate-900/40 p-3 text-xs text-slate-500">
            {t.sandbox.noErrors}
          </p>
        ) : (
          <div className="space-y-1.5">
            {previewErrors.map((err) => (
              <div key={err.id} className="rounded-md border border-rose-500/30 bg-rose-500/10 p-2.5 text-xs">
                <div className="flex items-center justify-between font-mono text-[11px] text-rose-300">
                  <span>
                    [{err.source}] {err.file_path}
                    {err.line ? `:${err.line}` : ''}
                  </span>
                </div>
                <p className="mt-1 text-rose-100">{err.message}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
