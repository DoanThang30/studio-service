import { Check, Layers, Save, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ModuleBlueprint } from '../api/studioApi';
import type { Locale } from '../i18n';

interface Props {
  locale: Locale;
  blueprint: ModuleBlueprint;
  adminConsoles: Array<{ module: string; local_url: string; purpose: string }>;
  onSave: (bp: ModuleBlueprint) => Promise<void>;
}

function toggleItem<T extends string>(list: T[], item: T): T[] {
  if (list.includes(item)) {
    return list.length > 1 ? list.filter((x) => x !== item) : list;
  }
  return [...list, item];
}

export function ModuleAssemblyPanel({ locale, blueprint, adminConsoles, onSave }: Props) {
  const isVi = locale === 'vi';
  const [draft, setDraft] = useState<ModuleBlueprint>(blueprint);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    setDraft(blueprint);
  }, [blueprint]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(draft);
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 2200);
    } finally {
      setSaving(false);
    }
  };

  const chip = (active: boolean) =>
    `px-2.5 py-1 text-[11px] font-semibold border transition cursor-pointer ${
      active
        ? 'border-[#0a0a0b] bg-[#0a0a0b] text-white'
        : 'border-neutral-300 bg-white text-neutral-600 hover:border-[#0a0a0b] hover:text-[#0a0a0b]'
    }`;

  return (
    <div className="space-y-4 p-5 text-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="mb-1 flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-widest text-[#E10613]">
            <span className="h-1.5 w-1.5 bg-[#E10613]" />
            {isVi ? 'LẮP RÁP FULL-STACK MODULES' : 'FULL-STACK MODULE ASSEMBLY'}
          </div>
          <h2 className="text-base font-bold tracking-tight text-[#0a0a0b]">
            {isVi ? 'Chọn Services & Phương thức Login' : 'Configure Services & Login Methods'}
          </h2>
          <p className="mt-0.5 text-xs text-neutral-500">
            {isVi
              ? 'AI Agent sẽ đọc cấu hình này qua MCP để dựng đúng giao diện FE + BE, và gói Export .zip sẽ kèm sẵn Admin Console của từng service để bạn nhập Client ID / Secret.'
              : 'AI Agents read this blueprint over MCP to assemble matching FE + BE screens, and your exported .zip bundles each service Admin Console to enter your own Client IDs & Secrets.'}
          </p>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="flex shrink-0 items-center gap-1.5 bg-[#E10613] px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-white transition hover:bg-[#c10510] disabled:opacity-50"
        >
          {savedToast ? <Check className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />}
          {saving
            ? isVi
              ? 'Đang tạo...'
              : 'Updating...'
            : savedToast
              ? isVi
                ? 'Đã tạo trên Preview'
                : 'Preview Updated'
              : isVi
                ? 'Lưu & Tạo Preview'
                : 'Save & Update Preview'}
        </button>
      </div>

      {/* 1. AUTH MODULE */}
      <div className="border border-neutral-200 bg-white p-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#0a0a0b]">
              01 · Auth Service (Aegis Auth OIDC)
            </div>
            <div className="text-[11px] text-neutral-500">
              {isVi
                ? 'Chọn các nút đăng nhập muốn hiển thị trên web. Khi Export kèm sẵn Aegis Console nhập Client ID / Secret.'
                : 'Select login buttons to render on your app. Export bundles Aegis Auth Console for Client ID / Secret setup.'}
            </div>
          </div>
          <input
            type="checkbox"
            checked={draft.auth.enabled}
            onChange={(e) => setDraft({ ...draft, auth: { ...draft.auth, enabled: e.target.checked } })}
            className="h-4 w-4 accent-[#E10613]"
          />
        </div>
        {draft.auth.enabled && (
          <div className="mt-3 flex flex-wrap gap-1.5 border-t border-neutral-100 pt-3">
            {(
              [
                ['email_password', 'Email & Password'],
                ['google', 'Google OAuth'],
                ['github', 'GitHub OAuth'],
                ['facebook', 'Facebook'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() =>
                  setDraft({
                    ...draft,
                    auth: { ...draft.auth, login_methods: toggleItem(draft.auth.login_methods, key) },
                  })
                }
                className={chip(draft.auth.login_methods.includes(key))}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 2. PAYMENT MODULE */}
      <div className="border border-neutral-200 bg-white p-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#0a0a0b]">
              02 · Payment Gateway Wrapper
            </div>
            <div className="text-[11px] text-neutral-500">
              {isVi
                ? 'Chọn cổng thanh toán. Export kèm trang Admin nhập Key & theo dõi giao dịch.'
                : 'Select payment providers. Export includes Admin Portal for provider keys & transactions.'}
            </div>
          </div>
          <input
            type="checkbox"
            checked={draft.payment.enabled}
            onChange={(e) => setDraft({ ...draft, payment: { ...draft.payment, enabled: e.target.checked } })}
            className="h-4 w-4 accent-[#E10613]"
          />
        </div>
        {draft.payment.enabled && (
          <div className="mt-3 flex flex-wrap gap-1.5 border-t border-neutral-100 pt-3">
            {(['payos', 'vnpay', 'stripe'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() =>
                  setDraft({
                    ...draft,
                    payment: { ...draft.payment, providers: toggleItem(draft.payment.providers, p) },
                  })
                }
                className={chip(draft.payment.providers.includes(p))}
              >
                {p.toUpperCase()}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 3. NOTIFICATION MODULE */}
      <div className="border border-neutral-200 bg-white p-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#0a0a0b]">
              03 · Notification Service
            </div>
            <div className="text-[11px] text-neutral-500">
              {isVi ? 'Email OTP, thông báo đơn hàng qua Discord / Telegram.' : 'Transactional Email, Discord & Telegram alerts.'}
            </div>
          </div>
          <input
            type="checkbox"
            checked={draft.notification.enabled}
            onChange={(e) => setDraft({ ...draft, notification: { ...draft.notification, enabled: e.target.checked } })}
            className="h-4 w-4 accent-[#E10613]"
          />
        </div>
        {draft.notification.enabled && (
          <div className="mt-3 flex flex-wrap gap-1.5 border-t border-neutral-100 pt-3">
            {(
              [
                ['email_resend', 'Resend Email'],
                ['smtp', 'SMTP Fallback'],
                ['discord', 'Discord Webhook'],
                ['telegram', 'Telegram Bot'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() =>
                  setDraft({
                    ...draft,
                    notification: { ...draft.notification, channels: toggleItem(draft.notification.channels, k) },
                  })
                }
                className={chip(draft.notification.channels.includes(k))}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 4. FILE + AI RAG + SEARCH + GEO */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="border border-neutral-200 bg-white p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-[#0a0a0b]">04 · File Storage</span>
            <input
              type="checkbox"
              checked={draft.file.enabled}
              onChange={(e) => setDraft({ ...draft, file: { ...draft.file, enabled: e.target.checked } })}
              className="h-4 w-4 accent-[#E10613]"
            />
          </div>
          {draft.file.enabled && (
            <div className="mt-2.5 flex gap-1.5">
              {(['r2', 'supabase'] as const).map((fp) => (
                <button
                  key={fp}
                  type="button"
                  onClick={() => setDraft({ ...draft, file: { ...draft.file, provider: fp } })}
                  className={chip(draft.file.provider === fp)}
                >
                  {fp === 'r2' ? 'Cloudflare R2' : 'Supabase'}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="border border-neutral-200 bg-white p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-[#0a0a0b]">05 · AI RAG Chatbot</span>
            <input
              type="checkbox"
              checked={draft.chatbot.enabled}
              onChange={(e) => setDraft({ ...draft, chatbot: { ...draft.chatbot, enabled: e.target.checked } })}
              className="h-4 w-4 accent-[#E10613]"
            />
          </div>
          {draft.chatbot.enabled && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {(['gemini', 'openai', 'claude'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      chatbot: { ...draft.chatbot, llm_providers: toggleItem(draft.chatbot.llm_providers, m) },
                    })
                  }
                  className={chip(draft.chatbot.llm_providers.includes(m))}
                >
                  {m.toUpperCase()}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border border-neutral-200 bg-white p-3.5">
          <div>
            <div className="text-xs font-bold uppercase text-[#0a0a0b]">06 · Unified Search</div>
            <div className="text-[11px] text-neutral-500">Meilisearch + Postgres fallback</div>
          </div>
          <input
            type="checkbox"
            checked={draft.search.enabled}
            onChange={(e) => setDraft({ ...draft, search: { ...draft.search, enabled: e.target.checked } })}
            className="h-4 w-4 accent-[#E10613]"
          />
        </div>

        <div className="flex items-center justify-between border border-neutral-200 bg-white p-3.5">
          <div>
            <div className="text-xs font-bold uppercase text-[#0a0a0b]">07 · Geo & Shipping</div>
            <div className="text-[11px] text-neutral-500">OSRM Routing + Fee Calculator</div>
          </div>
          <input
            type="checkbox"
            checked={draft.geo.enabled}
            onChange={(e) => setDraft({ ...draft, geo: { ...draft.geo, enabled: e.target.checked } })}
            className="h-4 w-4 accent-[#E10613]"
          />
        </div>
      </div>

      {/* Bundled Service Admin Consoles Preview */}
      {adminConsoles.length > 0 && (
        <div className="border-l-2 border-[#E10613] bg-neutral-50 p-3.5">
          <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#0a0a0b]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#E10613]" />
            {isVi ? 'Admin Consoles đi kèm khi Export .zip' : 'Bundled Service Admin Consoles on Export'}
          </div>
          <ul className="mt-2 space-y-1.5 text-xs text-neutral-600">
            {adminConsoles.map((c) => (
              <li key={c.module} className="flex items-start gap-1.5">
                <Layers className="mt-0.5 h-3 w-3 shrink-0 text-[#E10613]" />
                <span>
                  <strong className="text-[#0a0a0b]">{c.module}</strong> (<code>{c.local_url}</code>): {c.purpose}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
