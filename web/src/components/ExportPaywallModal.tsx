import { CheckCircle2, Download, Lock, X } from 'lucide-react';
import { useState } from 'react';
import type { EntitlementState, ModuleManifestSummary } from '../api/studioApi';
import type { Locale } from '../i18n';
import { getDict } from '../i18n';

interface Props {
  open: boolean;
  locale: Locale;
  modules: ModuleManifestSummary[];
  entitlement: EntitlementState;
  targetBackend: string;
  onTargetBackendChange: (lang: string) => void;
  exportStatus: string | null;
  downloadUrl: string | null;
  onClose: () => void;
  onCheckout: () => Promise<{ checkout_url?: string }>;
  onExport: (opts: { target_backend_lang: string; doc_locale: 'en' | 'vi'; include_seed_sql: boolean }) => Promise<void>;
}

export function ExportPaywallModal({
  open,
  locale,
  modules,
  entitlement,
  targetBackend,
  onTargetBackendChange,
  exportStatus,
  downloadUrl,
  onClose,
  onCheckout,
  onExport,
}: Props) {
  const t = getDict(locale);
  const [docLocale, setDocLocale] = useState<'en' | 'vi'>(locale);
  const [includeSeedSql, setIncludeSeedSql] = useState(true);
  const [busy, setBusy] = useState(false);
  const [waitingPayment, setWaitingPayment] = useState(false);

  if (!open) return null;

  const isLocked = (entitlement.paywall_enabled ?? true) && !entitlement.export_unlocked;

  const handleCheckout = async () => {
    setBusy(true);
    try {
      const res = await onCheckout();
      if (res.checkout_url) {
        window.open(res.checkout_url, '_blank', 'noopener,noreferrer');
        setWaitingPayment(true);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleExport = async () => {
    setBusy(true);
    try {
      await onExport({ target_backend_lang: targetBackend, doc_locale: docLocale, include_seed_sql: includeSeedSql });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-xl border border-slate-700 bg-slate-900 p-5 text-sm shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h2 className="text-base font-semibold text-white">{t.exportModal.title}</h2>
          <button type="button" onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {/* Enabled Modules */}
          <div>
            <div className="mb-1.5 text-xs font-medium text-slate-400">{t.exportModal.enabledModules}</div>
            <div className="flex flex-wrap gap-1.5">
              {modules.map((m) => (
                <span
                  key={m.key ?? m.name}
                  className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs text-emerald-300"
                >
                  <CheckCircle2 className="h-3 w-3" />
                  {m.name}
                </span>
              ))}
            </div>
          </div>

          {/* Target Backend + Doc Locale */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs text-slate-400">{t.exportModal.targetBackend}</span>
              <select
                value={targetBackend}
                onChange={(e) => onTargetBackendChange(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
              >
                <option value="typescript-node">TypeScript / Node (Hono + pg)</option>
                <option value="csharp-dotnet">C# / .NET 9 Minimal API</option>
                <option value="go">Go (Fiber + pgx)</option>
              </select>
            </label>

            <label className="block">
              <span className="text-xs text-slate-400">{t.exportModal.docLocale}</span>
              <select
                value={docLocale}
                onChange={(e) => setDocLocale(e.target.value as 'en' | 'vi')}
                className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
              >
                <option value="en">English (en)</option>
                <option value="vi">Tiếng Việt (vi)</option>
              </select>
            </label>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={includeSeedSql}
              onChange={(e) => setIncludeSeedSql(e.target.checked)}
              className="rounded border-slate-700 bg-slate-950"
            />
            {t.exportModal.includeSeedSql}
          </label>

          {/* Locked vs Unlocked Actions */}
          {isLocked ? (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3.5">
              <p className="text-xs text-amber-200">{t.exportModal.lockedNotice}</p>
              <div className="mt-2 flex items-center justify-between">
                <span className="text-lg font-bold text-white">
                  {(entitlement.price ?? 190000).toLocaleString()} {entitlement.currency ?? 'VND'}
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCheckout}
                  className="flex items-center gap-1.5 rounded-md bg-amber-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                >
                  <Lock className="h-3.5 w-3.5" />
                  {t.exportModal.proceedToCheckout}
                </button>
              </div>
              {waitingPayment && (
                <p className="mt-2 animate-pulse text-xs text-amber-300">{t.exportModal.waitingForPayment}</p>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {exportStatus && (
                <div className="rounded-md border border-indigo-500/30 bg-indigo-500/10 px-3 py-2 text-xs text-indigo-200">
                  {(t.exportModal.steps as Record<string, string>)[exportStatus] ?? exportStatus}
                </div>
              )}

              <div className="flex items-center justify-end gap-2">
                {downloadUrl && (
                  <a
                    href={downloadUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1.5 rounded-md bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {t.exportModal.downloadZip}
                  </a>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleExport}
                  className="rounded-md bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  {t.exportModal.startExport}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
