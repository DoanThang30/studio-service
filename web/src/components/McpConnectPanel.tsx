import { Check, Copy, KeyRound, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { McpTokenMeta, ModuleManifestSummary } from '../api/studioApi';
import type { Locale } from '../i18n';
import { getDict } from '../i18n';

interface Props {
  locale: Locale;
  tokens: McpTokenMeta[];
  modules: ModuleManifestSummary[];
  snippets: { mcpUrl: string; cursor: object; claudeCode: object; windsurf: object } | null;
  onCreateToken: (name: string) => Promise<{ plaintext_token: string; snippets: { mcpUrl: string; cursor: object; claudeCode: object; windsurf: object } }>;
  onRevokeToken: (tokenId: string) => Promise<void>;
}

export function McpConnectPanel({ locale, tokens, modules, snippets, onCreateToken, onRevokeToken }: Props) {
  const t = getDict(locale);
  const [tokenName, setTokenName] = useState('');
  const [creating, setCreating] = useState(false);
  const [newPlaintext, setNewPlaintext] = useState<string | null>(null);
  const [activeSnippets, setActiveSnippets] = useState(snippets);
  const [ideTab, setIdeTab] = useState<'cursor' | 'claudeCode' | 'windsurf'>('cursor');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const effectiveSnippets = activeSnippets ?? snippets;

  const copyText = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleGenerate = async () => {
    setCreating(true);
    try {
      const res = await onCreateToken(tokenName.trim() || 'IDE Agent Token');
      setNewPlaintext(res.plaintext_token);
      setActiveSnippets(res.snippets);
      setTokenName('');
    } finally {
      setCreating(false);
    }
  };

  const moduleNames = modules.map((m) => m.name).join(', ') || 'Core Modules';
  const samplePrompt = `Call get_project_context first to inspect my enabled modules (${moduleNames}) and API Gateway contract. Then define_entity_schemas for my business domain, seed_sandbox_data with realistic records, and build a clean interactive React prototype via upsert_workspace_files.`;

  const snippetJson = effectiveSnippets
    ? JSON.stringify(effectiveSnippets[ideTab], null, 2)
    : '// Generate a token to populate your MCP snippet';

  return (
    <div className="space-y-5 p-4 text-sm">
      <div>
        <h2 className="font-semibold text-white">{t.mcp.title}</h2>
        <p className="mt-0.5 text-xs text-slate-400">{t.mcp.subtitle}</p>
      </div>

      {/* Generate Token */}
      <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3">
        <div className="flex gap-2">
          <input
            type="text"
            value={tokenName}
            onChange={(e) => setTokenName(e.target.value)}
            placeholder={t.mcp.tokenNamePlaceholder}
            className="flex-1 rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
          <button
            type="button"
            disabled={creating}
            onClick={handleGenerate}
            className="flex items-center gap-1.5 rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            <KeyRound className="h-3.5 w-3.5" />
            {t.mcp.generateToken}
          </button>
        </div>

        {newPlaintext && (
          <div className="mt-3 rounded-md border border-amber-500/40 bg-amber-500/10 p-2.5">
            <p className="text-xs font-medium text-amber-300">{t.mcp.newTokenWarning}</p>
            <div className="mt-1.5 flex items-center gap-2">
              <code className="flex-1 overflow-x-auto rounded bg-slate-950 px-2 py-1 font-mono text-xs text-emerald-300">
                {newPlaintext}
              </code>
              <button
                type="button"
                onClick={() => copyText('token', newPlaintext)}
                className="rounded bg-slate-800 px-2 py-1 text-xs text-slate-200 hover:bg-slate-700"
              >
                {copiedKey === 'token' ? t.mcp.copied : t.mcp.copy}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* IDE JSON Snippets */}
      <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-200">{t.mcp.ideSnippets}</span>
          <div className="flex gap-1">
            {(['cursor', 'claudeCode', 'windsurf'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setIdeTab(tab)}
                className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                  ideTab === tab ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                {tab === 'cursor' ? 'Cursor' : tab === 'claudeCode' ? 'Claude Code' : 'Windsurf'}
              </button>
            ))}
          </div>
        </div>
        <div className="relative mt-2">
          <pre className="max-h-48 overflow-auto rounded bg-slate-950 p-2.5 font-mono text-[11px] text-slate-300">
            {snippetJson}
          </pre>
          <button
            type="button"
            onClick={() => copyText('snippet', snippetJson)}
            className="absolute right-2 top-2 flex items-center gap-1 rounded bg-slate-800 px-2 py-1 text-[11px] text-slate-200 hover:bg-slate-700"
          >
            {copiedKey === 'snippet' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
            {copiedKey === 'snippet' ? t.mcp.copied : t.mcp.copy}
          </button>
        </div>
      </div>

      {/* Starter Prompt */}
      <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-200">{t.mcp.samplePrompt}</span>
          <button
            type="button"
            onClick={() => copyText('prompt', samplePrompt)}
            className="flex items-center gap-1 rounded bg-slate-800 px-2 py-1 text-[11px] text-slate-200 hover:bg-slate-700"
          >
            {copiedKey === 'prompt' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
            {copiedKey === 'prompt' ? t.mcp.copied : t.mcp.copy}
          </button>
        </div>
        <p className="mt-2 rounded bg-slate-950 p-2.5 font-mono text-[11px] leading-relaxed text-slate-300">
          {samplePrompt}
        </p>
      </div>

      {/* Active Tokens */}
      <div>
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">{t.mcp.activeTokens}</h3>
        {tokens.filter((tk) => !tk.revoked_at).length === 0 ? (
          <p className="text-xs text-slate-500">{t.mcp.noTokens}</p>
        ) : (
          <div className="space-y-1.5">
            {tokens
              .filter((tk) => !tk.revoked_at)
              .map((tk) => (
                <div
                  key={tk.id}
                  className="flex items-center justify-between rounded-md border border-slate-800 bg-slate-900 px-3 py-2"
                >
                  <div>
                    <div className="text-xs font-medium text-slate-200">{tk.name}</div>
                    <div className="font-mono text-[11px] text-slate-400">
                      {tk.token_prefix}… · {t.mcp.lastUsed}: {tk.last_used_at ? new Date(tk.last_used_at).toLocaleString() : t.mcp.never}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRevokeToken(tk.id)}
                    className="flex items-center gap-1 rounded bg-rose-500/10 px-2 py-1 text-xs text-rose-400 hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-3 w-3" />
                    {t.mcp.revoke}
                  </button>
                </div>
              ))}
          </div>
        )}
      </div>
    </div>
  );
}
