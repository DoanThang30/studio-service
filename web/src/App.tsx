import { useCallback, useEffect, useMemo, useState } from 'react';
import { StudioApiClient, type StudioStateResponse } from './api/studioApi';
import { ExportPaywallModal } from './components/ExportPaywallModal';
import { FilesSchemaPanel } from './components/FilesSchemaPanel';
import { LivePreviewPane } from './components/LivePreviewPane';
import { McpConnectPanel } from './components/McpConnectPanel';
import { SandboxInspector } from './components/SandboxInspector';
import { StudioHeader } from './components/StudioHeader';
import { useStudioEvents } from './hooks/useStudioEvents';
import { getDict, type Locale } from './i18n';

export function App() {
  const params = new URLSearchParams(window.location.search);
  const initialProjectId =
    params.get('projectId') ?? sessionStorage.getItem('studio_project_id') ?? '00000000-0000-0000-0000-000000000001';
  const initialToken = params.get('token') ?? sessionStorage.getItem('studio_auth_token') ?? '';
  const apiBase = import.meta.env.VITE_STUDIO_API_URL ?? '';

  const [projectId, setProjectId] = useState(initialProjectId);
  const [authToken, setAuthToken] = useState(initialToken);
  const [loginProjectId, setLoginProjectId] = useState(initialProjectId);
  const [loginToken, setLoginToken] = useState(initialToken);

  const api = useMemo(() => new StudioApiClient(apiBase, authToken), [apiBase, authToken]);

  const [locale, setLocale] = useState<Locale>('en');
  const [activeTab, setActiveTab] = useState<'mcp' | 'files' | 'sandbox'>('mcp');
  const [targetBackend, setTargetBackend] = useState('typescript-node');
  const [studio, setStudio] = useState<StudioStateResponse | null>(null);
  const [snippets, setSnippets] = useState<{ mcpUrl: string; cursor: object; claudeCode: object; windsurf: object } | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [sandboxRefresh, setSandboxRefresh] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const t = getDict(locale);

  const loadStudio = useCallback(async () => {
    if (!authToken) {
      setStudio(null);
      return;
    }
    try {
      const [state, snips] = await Promise.all([
        api.getStudioState(projectId),
        api.getMcpSnippets(projectId),
      ]);
      setStudio(state);
      setSnippets(snips);
      setError(null);
    } catch (err) {
      setStudio(null);
      setError(err instanceof Error ? err.message : 'Failed to load Studio');
    }
  }, [api, projectId, authToken]);

  useEffect(() => {
    void loadStudio();
  }, [loadStudio]);

  useStudioEvents(apiBase, projectId, authToken, {
    onWorkspaceUpdated: () => void loadStudio(),
    onSchemaUpdated: () => void loadStudio(),
    onDataSeeded: () => {
      setSandboxRefresh((n) => n + 1);
      void loadStudio();
    },
    onExportUnlocked: () => void loadStudio(),
    onPreviewError: () => void loadStudio(),
    onExportJobUpdated: (payload) => setExportStatus(payload.status),
  });

  if (!authToken || (error && !studio)) {
    return (
      <div className="flex h-full items-center justify-center bg-slate-950 p-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const cleanProj = loginProjectId.trim() || '00000000-0000-0000-0000-000000000001';
            const cleanTok = loginToken.trim();
            sessionStorage.setItem('studio_project_id', cleanProj);
            sessionStorage.setItem('studio_auth_token', cleanTok);
            setError(null);
            setProjectId(cleanProj);
            setAuthToken(cleanTok);
          }}
          className="w-full max-w-md space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-6 shadow-2xl"
        >
          <div>
            <h1 className="text-lg font-semibold text-white">Core Platform Studio</h1>
            <p className="mt-1 text-xs text-slate-400">
              Sign in with your Control Plane session JWT or <code className="text-indigo-300">STUDIO_ADMIN_SECRET</code>.
            </p>
          </div>

          {error && (
            <div className="rounded-md border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </div>
          )}

          <label className="block">
            <span className="text-xs font-medium text-slate-300">Project ID (UUID)</span>
            <input
              type="text"
              required
              value={loginProjectId}
              onChange={(e) => setLoginProjectId(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white focus:border-indigo-500 focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-slate-300">Access Token / STUDIO_ADMIN_SECRET</span>
            <input
              type="password"
              required
              value={loginToken}
              onChange={(e) => setLoginToken(e.target.value)}
              placeholder="Paste STUDIO_ADMIN_SECRET or user JWT"
              className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white focus:border-indigo-500 focus:outline-none"
            />
          </label>

          <button
            type="submit"
            className="w-full rounded-md bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            Open Studio Workspace
          </button>
        </form>
      </div>
    );
  }

  if (!studio) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 bg-slate-950 text-sm text-slate-400">
        <div>Loading Core Platform Studio...</div>
        <button
          type="button"
          onClick={() => {
            sessionStorage.removeItem('studio_auth_token');
            setAuthToken('');
            setStudio(null);
          }}
          className="rounded border border-slate-700 px-3 py-1 text-xs text-slate-300 hover:bg-slate-800"
        >
          Back to Login
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col bg-slate-950 text-slate-100">
      <StudioHeader
        projectName={studio.manifest.projectName}
        projectSlug={studio.manifest.projectSlug}
        modules={studio.manifest.enabledModules}
        locale={locale}
        onLocaleChange={setLocale}
        targetBackend={targetBackend}
        exportUnlocked={studio.entitlement.export_unlocked}
        onOpenExport={() => setExportOpen(true)}
      />

      <div className="grid flex-1 grid-cols-1 overflow-hidden lg:grid-cols-12">
        {/* Left Panel (3 Tabs) */}
        <aside className="flex flex-col overflow-hidden border-r border-slate-800 bg-slate-950 lg:col-span-5">
          <div className="flex border-b border-slate-800 bg-slate-900/50 text-xs font-medium">
            {(['mcp', 'files', 'sandbox'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`flex-1 border-b-2 px-3 py-2.5 transition ${
                  activeTab === tab
                    ? 'border-indigo-500 text-white'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                {t.tabs[tab]}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto">
            {activeTab === 'mcp' && (
              <McpConnectPanel
                locale={locale}
                tokens={studio.mcp_tokens}
                modules={studio.manifest.enabledModules}
                snippets={snippets}
                onCreateToken={async (name) => {
                  const res = await api.createMcpToken(projectId, name);
                  await loadStudio();
                  return res;
                }}
                onRevokeToken={async (id) => {
                  await api.revokeMcpToken(projectId, id);
                  await loadStudio();
                }}
              />
            )}
            {activeTab === 'files' && (
              <FilesSchemaPanel
                locale={locale}
                version={studio.workspace.version}
                files={studio.files}
                schemas={studio.schemas}
                recordCounts={studio.record_counts}
              />
            )}
            {activeTab === 'sandbox' && (
              <SandboxInspector
                locale={locale}
                api={api}
                sandboxCrudUrl={studio.sandbox.sandbox_crud_url}
                sandboxToken={studio.sandbox.token}
                schemas={studio.schemas}
                previewErrors={studio.preview_errors}
                refreshSignal={sandboxRefresh}
              />
            )}
          </div>
        </aside>

        {/* Right Panel: Live Sandpack Preview */}
        <main className="overflow-hidden lg:col-span-7">
          <LivePreviewPane
            locale={locale}
            version={studio.workspace.version}
            files={studio.files}
            dependencies={studio.workspace.dependencies_json}
            sandboxEnv={{
              apiGatewayUrl: studio.sandbox.api_gateway_url,
              sandboxToken: studio.sandbox.token,
              sandboxCrudUrl: studio.sandbox.sandbox_crud_url,
            }}
            onWarmup={async () => {
              await api.warmup(projectId);
            }}
            onPreviewError={(err) => {
              void api.reportPreviewError(projectId, err);
            }}
          />
        </main>
      </div>

      <ExportPaywallModal
        open={exportOpen}
        locale={locale}
        modules={studio.manifest.enabledModules}
        entitlement={studio.entitlement}
        targetBackend={targetBackend}
        onTargetBackendChange={setTargetBackend}
        exportStatus={exportStatus}
        downloadUrl={downloadUrl}
        onClose={() => setExportOpen(false)}
        onCheckout={() => api.createCheckout(projectId)}
        onExport={async (opts) => {
          setExportStatus('ASSEMBLING');
          setDownloadUrl(null);
          const { status, data } = await api.triggerExport(projectId, opts);
          if (status === 200 && data.download_endpoint) {
            setExportStatus('READY');
            setDownloadUrl(`${apiBase}${data.download_endpoint}?token=${encodeURIComponent(authToken)}`);
            await loadStudio();
          } else {
            setExportStatus('FAILED');
          }
        }}
      />
    </div>
  );
}
