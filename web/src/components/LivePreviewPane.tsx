import {
  SandpackLayout,
  SandpackPreview,
  SandpackProvider,
  useSandpack,
} from '@codesandbox/sandpack-react';
import { Flame, Monitor, RefreshCw, Smartphone, Tablet } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { WorkspaceFile } from '../api/studioApi';
import type { Locale } from '../i18n';
import { getDict } from '../i18n';

interface Props {
  locale: Locale;
  version: number;
  files: WorkspaceFile[];
  dependencies: Record<string, string>;
  sandboxEnv: {
    apiGatewayUrl: string;
    sandboxToken: string;
    sandboxCrudUrl: string;
  };
  onWarmup: () => Promise<void>;
  onPreviewError: (err: { source: 'BUNDLER' | 'RUNTIME'; file_path?: string; line?: number; message: string }) => void;
}

function SandpackErrorBridge({
  onPreviewError,
}: {
  onPreviewError: Props['onPreviewError'];
}) {
  const { sandpack } = useSandpack();

  useEffect(() => {
    if (sandpack.error?.message) {
      onPreviewError({
        source: 'BUNDLER',
        file_path: sandpack.error.path,
        line: sandpack.error.line,
        message: sandpack.error.message,
      });
    }
  }, [sandpack.error, onPreviewError]);

  return null;
}

export function LivePreviewPane({
  locale,
  version,
  files,
  dependencies,
  sandboxEnv,
  onWarmup,
  onPreviewError,
}: Props) {
  const t = getDict(locale);
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [reloadNonce, setReloadNonce] = useState(0);
  const [warming, setWarming] = useState(false);

  // Build Sandpack file map + inject strictly scoped runtime env (NEVER secret keys)
  const sandpackFiles = useMemo(() => {
    const map: Record<string, string> = {};
    for (const f of files) {
      map[f.path] = f.content;
    }
    if (!map['/App.tsx'] && !map['/src/App.tsx']) {
      map['/App.tsx'] = `export default function App() {
  return (
    <div style={{ fontFamily: 'system-ui', padding: 32 }}>
      <h1>Core Platform Studio Preview</h1>
      <p>Connect your AI Agent via MCP and call <code>upsert_workspace_files</code> to render your live app here.</p>
    </div>
  );
}`;
    } else if (map['/src/App.tsx'] && !map['/App.tsx']) {
      map['/App.tsx'] = `export { default } from './src/App';`;
    }

    map['/src/studio-env.ts'] = `// Auto-injected by studio-service (scoped Sandbox token only)
export const STUDIO_ENV = {
  VITE_API_GATEWAY_URL: ${JSON.stringify(sandboxEnv.apiGatewayUrl)},
  VITE_SANDBOX_TOKEN: ${JSON.stringify(sandboxEnv.sandboxToken)},
  VITE_SANDBOX_CRUD_URL: ${JSON.stringify(sandboxEnv.sandboxCrudUrl)},
} as const;
`;
    return map;
  }, [files, sandboxEnv]);

  const widthClass =
    viewport === 'mobile' ? 'max-w-[390px]' : viewport === 'tablet' ? 'max-w-[768px]' : 'w-full';

  const handleWarmup = async () => {
    setWarming(true);
    try {
      await onWarmup();
    } finally {
      setWarming(false);
    }
  };

  return (
    <div className="flex h-full flex-col bg-slate-950">
      {/* Preview Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/70 px-3 py-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            {t.preview.synced} v{version}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="flex overflow-hidden rounded border border-slate-700 bg-slate-800">
            <button
              type="button"
              title={t.preview.desktop}
              onClick={() => setViewport('desktop')}
              className={`p-1.5 ${viewport === 'desktop' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
            >
              <Monitor className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title={t.preview.tablet}
              onClick={() => setViewport('tablet')}
              className={`p-1.5 ${viewport === 'tablet' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
            >
              <Tablet className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title={t.preview.mobile}
              onClick={() => setViewport('mobile')}
              className={`p-1.5 ${viewport === 'mobile' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
            >
              <Smartphone className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setReloadNonce((n) => n + 1)}
            className="flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2 py-1 text-xs text-slate-200 hover:bg-slate-700"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {t.preview.refresh}
          </button>

          <button
            type="button"
            disabled={warming}
            onClick={handleWarmup}
            className="flex items-center gap-1 rounded border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-xs text-amber-300 hover:bg-amber-500/20 disabled:opacity-50"
          >
            <Flame className="h-3.5 w-3.5" />
            {warming ? t.preview.warmingUp : t.preview.warmup}
          </button>
        </div>
      </div>

      {/* Sandpack Live Preview */}
      <div className="flex flex-1 justify-center overflow-auto bg-slate-950 p-3">
        <div className={`${widthClass} h-full min-h-[480px] w-full overflow-hidden rounded-lg border border-slate-800`}>
          <SandpackProvider
            key={`${version}-${reloadNonce}`}
            template="react-ts"
            theme="dark"
            files={sandpackFiles}
            customSetup={{ dependencies }}
          >
            <SandpackErrorBridge onPreviewError={onPreviewError} />
            <SandpackLayout style={{ height: '100%', border: 'none' }}>
              <SandpackPreview style={{ height: '100%' }} showOpenInCodeSandbox={false} />
            </SandpackLayout>
          </SandpackProvider>
        </div>
      </div>
    </div>
  );
}
