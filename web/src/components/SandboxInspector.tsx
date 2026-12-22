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
    <div className="space-y-6 p-5 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <select
          value={collection}
          onChange={(e) => {
            setCollection(e.target.value);
            setPage(1);
          }}
          className="border border-neutral-300 bg-white px-2.5 py-2 font-mono text-xs font-semibold text-[#0a0a0b] focus:border-[#E10613] focus:outline-none"
        >
          {schemas.length === 0 ? <option value="">—</option> : null}
          {schemas.map((s) => (
            <option key={s.collection_name} value={s.collection_name}>
              {s.collection_name}
            </option>
          ))}
        </select>

        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-neutral-400" />
          <input
            type="text"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder={t.sandbox.searchPlaceholder}
            className="w-full border border-neutral-300 bg-white py-2 pl-8 pr-2.5 text-xs text-[#0a0a0b] placeholder-neutral-400 focus:border-[#E10613] focus:outline-none"
          />
        </div>
      </div>

      {/* Records Table */}
      <div className="border border-neutral-200 bg-white">
        <div className="flex items-center justify-between border-b border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-xs text-neutral-600">
          <span>
            {t.sandbox.totalItems}: <strong className="font-mono text-[#0a0a0b]">{data?.pagination.total_items ?? 0}</strong>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!data?.pagination.has_prev}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="border border-neutral-300 bg-white px-2 py-0.5 text-xs font-medium text-[#0a0a0b] disabled:opacity-40"
            >
              {t.sandbox.prev}
            </button>
            <span className="font-mono text-[11px]">
              {t.sandbox.page} {data?.pagination.page ?? 1} / {Math.max(1, data?.pagination.total_pages ?? 1)}
            </span>
            <button
              type="button"
              disabled={!data?.pagination.has_next}
              onClick={() => setPage((p) => p + 1)}
              className="border border-neutral-300 bg-white px-2 py-0.5 text-xs font-medium text-[#0a0a0b] disabled:opacity-40"
            >
              {t.sandbox.next}
            </button>
          </div>
        </div>

        <div className="max-h-60 overflow-auto p-3">
          {loading ? (
            <p className="p-2 text-xs text-neutral-400">Loading...</p>
          ) : !data || data.items.length === 0 ? (
            <p className="p-2 text-xs text-neutral-500">{t.sandbox.noRecords}</p>
          ) : (
            <div className="space-y-2">
              {data.items.map((row) => (
                <pre
                  key={row.id}
                  className="overflow-x-auto bg-[#0a0a0b] p-3 font-mono text-[11px] text-neutral-200"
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
        <h3 className="mb-2.5 flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#E10613]">
          <AlertTriangle className="h-3.5 w-3.5" />
          {t.sandbox.previewErrors} ({previewErrors.length})
        </h3>
        {previewErrors.length === 0 ? (
          <p className="border border-dashed border-neutral-300 bg-neutral-50 p-3.5 text-xs text-neutral-500">
            {t.sandbox.noErrors}
          </p>
        ) : (
          <div className="space-y-2">
            {previewErrors.map((err) => (
              <div key={err.id} className="border-l-2 border-[#E10613] bg-rose-50 p-3 text-xs">
                <div className="font-mono text-[11px] font-semibold text-[#E10613]">
                  [{err.source}] {err.file_path}
                  {err.line ? `:${err.line}` : ''}
                </div>
                <p className="mt-1 text-neutral-800">{err.message}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
