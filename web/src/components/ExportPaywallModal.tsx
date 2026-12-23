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
  const [actionError, setActionError] = useState<string | null>(null);

  if (!open) return null;

  const isLocked = (entitlement.paywall_enabled ?? true) && !entitlement.export_unlocked;

  const handleCheckout = async () => {
    setBusy(true);
    setActionError(null);
    try {
      const res = await onCheckout();
      if (res.checkout_url) {
        window.open(res.checkout_url, '_blank', 'noopener,noreferrer');
        setWaitingPayment(true);
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Checkout failed');
    } finally {
      setBusy(false);
    }
  };

  const handleExport = async () => {
    setBusy(true);
    setActionError(null);
    try {
      await onExport({ target_backend_lang: targetBackend, doc_locale: docLocale, include_seed_sql: includeSeedSql });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Export failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg border border-neutral-200 bg-white p-6 text-sm shadow-2xl">
        <div className="flex items-center justify-between border-b border-neutral-200 pb-3.5">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 bg-[#E10613]" />
            <h2 className="text-base font-bold tracking-tight text-[#0a0a0b]">{t.exportModal.title}</h2>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-neutral-400 hover:text-[#0a0a0b]">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {/* Enabled Modules */}
          <div>
            <div className="mb-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
              {t.exportModal.enabledModules}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {modules.map((m) => (
                <span
                  key={m.key ?? m.name}
                  className="inline-flex items-center gap-1 border border-neutral-200 bg-neutral-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#0a0a0b]"
                >
                  <CheckCircle2 className="h-3 w-3 text-[#E10613]" />
                  {m.name}
                </span>
              ))}
            </div>
          </div>

          {/* Target Backend + Doc Locale */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                {t.exportModal.targetBackend}
              </span>
              <select
                value={targetBackend}
                onChange={(e) => onTargetBackendChange(e.target.value)}
                className="mt-1 w-full border border-neutral-300 bg-white px-2.5 py-2 text-xs text-[#0a0a0b] focus:border-[#E10613] focus:outline-none"
              >
                <option value="typescript-node">TypeScript / Node (Hono + pg)</option>
                <option value="csharp-dotnet">C# / .NET 9 Minimal API</option>
                <option value="go">Go (Fiber + pgx)</option>
              </select>
            </label>

            <label className="block">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                {t.exportModal.docLocale}
              </span>
              <select
                value={docLocale}
                onChange={(e) => setDocLocale(e.target.value as 'en' | 'vi')}
                className="mt-1 w-full border border-neutral-300 bg-white px-2.5 py-2 text-xs text-[#0a0a0b] focus:border-[#E10613] focus:outline-none"
              >
                <option value="en">English (en)</option>
                <option value="vi">Tiếng Việt (vi)</option>
              </select>
            </label>
          </div>

          <label className="flex items-center gap-2 text-xs text-neutral-700">
            <input
              type="checkbox"
              checked={includeSeedSql}
              onChange={(e) => setIncludeSeedSql(e.target.checked)}
              className="accent-[#E10613]"
            />
            {t.exportModal.includeSeedSql}
          </label>

          {actionError && (
            <div className="border-l-2 border-[#E10613] bg-red-50 px-3 py-2 text-xs text-[#b0000d]">
              {actionError}
            </div>
          )}

          {/* Locked vs Unlocked Actions */}
          {isLocked ? (
            <div className="border-l-2 border-[#E10613] bg-neutral-50 p-4">
              <p className="text-xs text-neutral-600">{t.exportModal.lockedNotice}</p>
              <div className="mt-3 flex items-center justify-between">
                <span className="font-mono text-lg font-bold text-[#0a0a0b]">
                  {(entitlement.price ?? 190000).toLocaleString()} {entitlement.currency ?? 'VND'}
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCheckout}
                  className="flex items-center gap-1.5 bg-[#E10613] px-4 py-2 text-xs font-bold uppercase tracking-wider text-white transition hover:bg-[#c10510] disabled:opacity-50"
                >
                  <Lock className="h-3.5 w-3.5" />
                  {t.exportModal.proceedToCheckout}
                </button>
              </div>
              {waitingPayment && (
                <p className="mt-2 animate-pulse font-mono text-xs text-[#E10613]">{t.exportModal.waitingForPayment}</p>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {exportStatus && (
                <div className="border-l-2 border-[#0a0a0b] bg-neutral-50 px-3 py-2 font-mono text-xs text-[#0a0a0b]">
                  {(t.exportModal.steps as Record<string, string>)[exportStatus] ?? exportStatus}
                </div>
              )}

              <div className="flex items-center justify-end gap-2">
                {downloadUrl && (
                  <a
                    href={downloadUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1.5 bg-[#E10613] px-4 py-2 text-xs font-bold text-white hover:bg-[#c10510]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {t.exportModal.downloadZip}
                  </a>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleExport}
                  className="bg-[#0a0a0b] px-4 py-2 text-xs font-bold text-white hover:bg-[#E10613] disabled:opacity-50"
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
