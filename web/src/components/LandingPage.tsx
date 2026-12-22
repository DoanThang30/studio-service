import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Code2,
  Cpu,
  Database,
  KeyRound,
  Layers,
  PackageCheck,
  ShieldCheck,
  Sparkles,
  Terminal,
  X,
  Zap,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Locale } from '../i18n';

interface Props {
  locale: Locale;
  onLocaleChange: (loc: Locale) => void;
  apiBase: string;
  defaultProjectId: string;
  authError: string | null;
  onTokenLogin: (projectId: string, token: string) => void;
}

function GoogleIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.09A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.29V6.62H1.28a12 12 0 0 0 0 10.76l4-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.62l4 3.09C6.23 6.87 8.88 4.76 12 4.76Z"
      />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 .5C5.65.5.5 5.65.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.11.79-.25.79-.56v-2.17c-3.2.7-3.88-1.36-3.88-1.36-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.2 1.77 1.2 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.25.73-1.54-2.56-.29-5.25-1.28-5.25-5.7 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.47.11-3.06 0 0 .97-.31 3.17 1.18a10.95 10.95 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.77.11 3.06.74.81 1.19 1.84 1.19 3.1 0 4.43-2.69 5.41-5.26 5.69.41.36.78 1.06.78 2.14v3.17c0 .31.21.68.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
    </svg>
  );
}

const DEMO_ACTS = [
  {
    step: '01',
    cmd: 'mcp.call("define_entity_schemas", { entities: ["products", "orders"] })',
    status: 'Schema synced to Supabase JSONB',
    badge: 'Synced v2',
    accent: 'from-indigo-500 to-cyan-400',
  },
  {
    step: '02',
    cmd: 'mcp.call("upsert_workspace_files", { files: ["/src/App.tsx", "/src/Checkout.tsx"] })',
    status: 'Live Sandpack compiled in 180ms • 0 server build cost',
    badge: 'Synced v3',
    accent: 'from-violet-500 to-fuchsia-400',
  },
  {
    step: '03',
    cmd: 'studio.export({ lang: "go", scrubber: "HARD_FAIL", compose: "DYNAMIC" })',
    status: 'SecretScrubber PASSED • Clean .zip ready for production',
    badge: 'Export Ready',
    accent: 'from-emerald-400 to-teal-300',
  },
];

export function LandingPage({
  locale,
  onLocaleChange,
  apiBase,
  defaultProjectId,
  authError,
  onTokenLogin,
}: Props) {
  const [actIndex, setActIndex] = useState(0);
  const [loginOpen, setLoginOpen] = useState(Boolean(authError));
  const [loginMode, setLoginMode] = useState<'account' | 'token'>('account');
  const [projectId, setProjectId] = useState(defaultProjectId);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [token, setToken] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [modalError, setModalError] = useState<string | null>(authError);

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginBusy(true);
    setModalError(null);
    try {
      const res = await fetch(`${apiBase}/api/v1/auth/login-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = (await res.json().catch(() => ({}))) as { access_token?: string; error?: string };
      if (!res.ok || !data.access_token) {
        setModalError(data.error || `Login failed (${res.status})`);
        return;
      }
      onTokenLogin(projectId.trim() || defaultProjectId, data.access_token);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Network error');
    } finally {
      setLoginBusy(false);
    }
  };

  useEffect(() => {
    const id = setInterval(() => setActIndex((i) => (i + 1) % DEMO_ACTS.length), 3400);
    return () => clearInterval(id);
  }, []);

  const isVi = locale === 'vi';
  const activeAct = DEMO_ACTS[actIndex]!;

  const startOAuth = (provider: 'google' | 'github') => {
    const pid = encodeURIComponent(projectId.trim() || defaultProjectId);
    window.location.href = `${apiBase}/api/v1/auth/login/${provider}?projectId=${pid}`;
  };

  const features = [
    {
      icon: Bot,
      color: 'text-indigo-400',
      glow: 'group-hover:border-indigo-500/50',
      title: isVi ? 'Remote MCP v2 (2026-07-28)' : 'Remote MCP v2 (2026-07-28)',
      desc: isVi
        ? 'Kết nối thẳng Cursor, Claude Code, Windsurf qua Streamable HTTP stateless với 10 công cụ chuẩn Zod v4.'
        : 'Connect Cursor, Claude Code & Windsurf over stateless Streamable HTTP with 10 Zod-validated tools.',
    },
    {
      icon: Zap,
      color: 'text-amber-400',
      glow: 'group-hover:border-amber-500/50',
      title: isVi ? 'Sandpack Preview Tức Thì' : 'Zero-Cost Sandpack Preview',
      desc: isVi
        ? 'Biên dịch React + Tailwind trực tiếp trên trình duyệt, tự reload qua SSE và tự gửi lỗi để AI Agent tự sửa.'
        : 'In-browser React + Tailwind compilation with SSE live reload and autonomous AI self-heal error loop.',
    },
    {
      icon: Database,
      color: 'text-cyan-400',
      glow: 'group-hover:border-cyan-500/50',
      title: isVi ? 'Generic Sandbox CRUD API' : 'Generic Sandbox CRUD API',
      desc: isVi
        ? 'Khai báo bảng nghiệp vụ tức thì trên Supabase JSONB, hỗ trợ 8 toán tử lọc, tìm kiếm & phân trang chuẩn.'
        : 'Instant schema-less business tables on Supabase JSONB with 8 filter operators and exact pagination.',
    },
    {
      icon: Layers,
      color: 'text-fuchsia-400',
      glow: 'group-hover:border-fuchsia-500/50',
      title: isVi ? '6+ Core Microservices Thật' : '6+ Live Core Microservices',
      desc: isVi
        ? 'Tích hợp sẵn Auth OIDC, PayOS/Stripe, Notification, R2 File Storage, AI RAG, Meilisearch & OSRM Geo.'
        : 'Plug directly into Auth OIDC, PayOS/Stripe, Notifications, R2 Files, AI RAG, Meilisearch & OSRM Geo.',
    },
    {
      icon: ShieldCheck,
      color: 'text-emerald-400',
      glow: 'group-hover:border-emerald-500/50',
      title: isVi ? 'Hard-Fail SecretScrubber' : 'Hard-Fail SecretScrubber',
      desc: isVi
        ? 'Quét bắt buộc mọi khóa bí mật, URI database/Redis và JWT trước khi đóng gói — tuyệt đối không rò rỉ.'
        : 'Mandatory post-assembly scan for platform keys, DB/Redis URIs & JWTs — aborts hard on any leak.',
    },
    {
      icon: PackageCheck,
      color: 'text-sky-400',
      glow: 'group-hover:border-sky-500/50',
      title: isVi ? 'Xuất Mã Nguồn Đa Ngôn Ngữ' : 'Multi-Language .zip Export',
      desc: isVi
        ? 'Một cú click xuất trọn bộ Frontend + Backend (Node / .NET 9 / Go) + docker-compose.yml không khóa nền tảng.'
        : 'One-click vendor-lock-in-free export for TypeScript/Hono, C#/.NET 9, or Go/Fiber + dynamic Compose.',
    },
  ];

  return (
    <div className="relative min-h-full overflow-x-hidden bg-[#05060b] text-slate-100 selection:bg-indigo-500/30">
      {/* Cinematic Animated Background */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="animate-aurora absolute -left-32 -top-32 h-[540px] w-[540px] rounded-full bg-indigo-600/25 blur-[130px]" />
        <div className="animate-aurora-delayed absolute -right-24 top-1/4 h-[500px] w-[500px] rounded-full bg-fuchsia-600/20 blur-[140px]" />
        <div className="animate-aurora absolute bottom-0 left-1/3 h-[420px] w-[420px] rounded-full bg-emerald-500/15 blur-[130px]" />
        <div
          className="perspective-grid absolute inset-x-0 bottom-0 h-[45vh] opacity-35"
          style={{
            maskImage: 'linear-gradient(to top, black 10%, transparent 100%)',
            WebkitMaskImage: 'linear-gradient(to top, black 10%, transparent 100%)',
          }}
        />
      </div>

      {/* Floating Glass Navbar */}
      <header className="sticky top-0 z-40 border-b border-white/5 bg-[#05060b]/70 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 shadow-lg shadow-indigo-500/30">
              <Sparkles className="h-4.5 w-4.5 text-white" />
            </div>
            <div>
              <span className="text-sm font-bold tracking-tight text-white">Core Platform</span>
              <span className="ml-1.5 rounded bg-indigo-500/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-indigo-300">
                STUDIO
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex overflow-hidden rounded-lg border border-white/10 bg-white/5 text-xs">
              <button
                type="button"
                onClick={() => onLocaleChange('en')}
                className={`px-2.5 py-1 font-medium transition ${locale === 'en' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => onLocaleChange('vi')}
                className={`px-2.5 py-1 font-medium transition ${locale === 'vi' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
              >
                VI
              </button>
            </div>

            <button
              type="button"
              onClick={() => setLoginOpen(true)}
              className="rounded-lg border border-white/10 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-white/20 hover:bg-white/10"
            >
              {isVi ? 'Đăng nhập' : 'Sign In'}
            </button>

            <button
              type="button"
              onClick={() => setLoginOpen(true)}
              className="hidden items-center gap-1.5 rounded-lg bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500 px-4 py-1.5 text-xs font-semibold text-white shadow-lg shadow-indigo-500/25 transition hover:brightness-110 sm:inline-flex"
            >
              {isVi ? 'Mở Studio' : 'Launch Studio'}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="relative z-10 mx-auto max-w-7xl px-6 pb-24 pt-14 lg:pt-20">
        {authError && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mx-auto mb-8 max-w-xl rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-center text-xs text-rose-200 backdrop-blur"
          >
            {authError}
          </motion.div>
        )}

        <div className="mx-auto max-w-4xl text-center">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-4 py-1.5 text-xs font-medium text-indigo-200 shadow-inner shadow-indigo-500/20"
          >
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
            MCP v2 (2026-07-28) • Live Sandpack • Auth App OIDC
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.08 }}
            className="mt-7 text-4xl font-extrabold tracking-tight text-white sm:text-6xl lg:text-7xl lg:leading-[1.06]"
          >
            {isVi ? (
              <>
                Xây Dựng SaaS Full-Stack{' '}
                <span className="animate-shimmer-text bg-gradient-to-r from-indigo-400 via-fuchsia-400 to-emerald-300 bg-clip-text text-transparent">
                  Tốc Độ AI.
                </span>
              </>
            ) : (
              <>
                Ship Full-Stack SaaS{' '}
                <span className="animate-shimmer-text bg-gradient-to-r from-indigo-400 via-fuchsia-400 to-emerald-300 bg-clip-text text-transparent">
                  at AI Speed.
                </span>
              </>
            )}
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.16 }}
            className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-slate-400 sm:text-lg"
          >
            {isVi
              ? 'Kết nối Cursor, Claude Code hoặc Windsurf vào Remote MCP Server riêng của dự án. Preview trực tiếp trên trình duyệt cùng 6+ Core Microservices thật và xuất trọn bộ mã nguồn sạch .zip không khóa nền tảng.'
              : 'Plug Cursor, Claude Code, or Windsurf directly into your project’s Remote MCP Server. Preview live in-browser against 6+ real Core Microservices and export clean, vendor-lock-in-free production code.'}
          </motion.p>

          {/* OAuth Google / GitHub + Admin CTAs */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.24 }}
            className="mt-9 flex flex-wrap items-center justify-center gap-3.5"
          >
            <button
              type="button"
              onClick={() => startOAuth('google')}
              className="group flex items-center gap-2.5 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-slate-950 shadow-xl shadow-white/10 transition hover:-translate-y-0.5 hover:bg-slate-100"
            >
              <GoogleIcon />
              {isVi ? 'Tiếp tục với Google' : 'Continue with Google'}
            </button>

            <button
              type="button"
              onClick={() => startOAuth('github')}
              className="group flex items-center gap-2.5 rounded-xl border border-white/15 bg-slate-900/90 px-5 py-3 text-sm font-semibold text-white shadow-xl transition hover:-translate-y-0.5 hover:border-white/30 hover:bg-slate-800"
            >
              <GitHubIcon />
              {isVi ? 'Tiếp tục với GitHub' : 'Continue with GitHub'}
            </button>

            <button
              type="button"
              onClick={() => setLoginOpen(true)}
              className="flex items-center gap-2 rounded-xl border border-indigo-400/30 bg-indigo-500/10 px-4 py-3 text-sm font-medium text-indigo-200 transition hover:-translate-y-0.5 hover:bg-indigo-500/20"
            >
              <KeyRound className="h-4 w-4" />
              {isVi ? 'Admin / Token' : 'Admin / Token'}
            </button>
          </motion.div>
        </div>

        {/* Cinematic Interactive 3D Hero Stage */}
        <motion.div
          initial={{ opacity: 0, y: 40, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.85, delay: 0.32 }}
          className="relative mx-auto mt-16 max-w-5xl"
        >
          <div className="absolute -inset-1 rounded-3xl bg-gradient-to-r from-indigo-500/40 via-fuchsia-500/30 to-emerald-400/40 opacity-60 blur-2xl" />
          <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#0b0d17]/90 shadow-2xl backdrop-blur-xl">
            {/* Window Chrome */}
            <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.02] px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full bg-rose-500/80" />
                <span className="h-3 w-3 rounded-full bg-amber-400/80" />
                <span className="h-3 w-3 rounded-full bg-emerald-400/80" />
                <span className="ml-3 font-mono text-xs text-slate-400">
                  studio-service · POST /mcp/demo-shop · Streamable HTTP
                </span>
              </div>
              <span
                className={`rounded-full bg-gradient-to-r ${activeAct.accent} px-3 py-0.5 text-[11px] font-bold text-slate-950`}
              >
                {activeAct.badge}
              </span>
            </div>

            {/* Split Live Demo */}
            <div className="grid grid-cols-1 divide-y divide-white/10 lg:grid-cols-12 lg:divide-x lg:divide-y-0">
              {/* Left: AI Agent MCP Stream */}
              <div className="p-6 lg:col-span-7">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-300">
                  <Terminal className="h-4 w-4" />
                  AI Coding Agent (Cursor / Claude Code)
                </div>

                <div className="mt-4 space-y-3">
                  {DEMO_ACTS.map((act, idx) => {
                    const active = idx === actIndex;
                    const done = idx < actIndex;
                    return (
                      <motion.div
                        key={act.step}
                        animate={{
                          scale: active ? 1.01 : 1,
                          borderColor: active ? 'rgba(129, 140, 248, 0.5)' : 'rgba(255, 255, 255, 0.06)',
                        }}
                        className={`rounded-xl border p-3.5 transition ${
                          active ? 'bg-indigo-500/10' : 'bg-white/[0.02] opacity-70'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-mono font-semibold text-slate-400">STEP {act.step}</span>
                          {done || active ? (
                            <span className="flex items-center gap-1 text-emerald-400">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {active ? 'Running' : 'Done'}
                            </span>
                          ) : null}
                        </div>
                        <div className="mt-1.5 overflow-x-auto font-mono text-xs text-slate-100">{act.cmd}</div>
                        <div className="mt-1 text-xs text-slate-400">{act.status}</div>
                      </motion.div>
                    );
                  })}
                </div>
              </div>

              {/* Right: Live Sandpack Hologram */}
              <div className="flex flex-col justify-between bg-gradient-to-b from-indigo-950/20 to-slate-950/60 p-6 lg:col-span-5">
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 font-semibold text-emerald-300">
                      <Cpu className="h-4 w-4" />
                      Live Sandpack Preview
                    </span>
                    <span className="font-mono text-[11px] text-slate-400">0ms server build</span>
                  </div>

                  <AnimatePresence mode="wait">
                    <motion.div
                      key={actIndex}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -12 }}
                      transition={{ duration: 0.35 }}
                      className="mt-5 space-y-3 rounded-xl border border-white/10 bg-slate-900/90 p-4"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-white">Demo Commerce App</span>
                        <span className="rounded bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                          LIVE
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="rounded-lg border border-white/5 bg-slate-950 p-2.5">
                          <div className="text-[10px] text-slate-400">Sandbox Records</div>
                          <div className="mt-0.5 font-mono text-lg font-bold text-indigo-300">
                            {actIndex === 0 ? '0' : actIndex === 1 ? '24' : '42'}
                          </div>
                        </div>
                        <div className="rounded-lg border border-white/5 bg-slate-950 p-2.5">
                          <div className="text-[10px] text-slate-400">Active Modules</div>
                          <div className="mt-0.5 font-mono text-lg font-bold text-emerald-300">6</div>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {['Auth OIDC', 'PayOS', 'R2 Files', 'Meilisearch', 'AI RAG', 'OSRM'].map((m) => (
                          <span
                            key={m}
                            className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] text-slate-300"
                          >
                            {m}
                          </span>
                        ))}
                      </div>
                    </motion.div>
                  </AnimatePresence>
                </div>

                <div className="mt-5 flex items-center justify-between rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200">
                  <span className="flex items-center gap-2">
                    <Code2 className="h-4 w-4 text-emerald-400" />
                    Node • .NET 9 • Go Export
                  </span>
                  <span className="font-mono text-[11px] font-semibold">100% Yours</span>
                </div>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Bento Feature Grid */}
        <section className="mt-28">
          <div className="text-center">
            <h2 className="text-2xl font-bold tracking-tight text-white sm:text-4xl">
              {isVi ? 'Mọi mảnh ghép để đi từ Ý tưởng tới Production' : 'Everything to Go From Prompt to Production'}
            </h2>
            <p className="mt-3 text-sm text-slate-400 sm:text-base">
              {isVi
                ? 'Kiến trúc Single Gateway + Multi-Tenant chuẩn mực, sẵn sàng cho AI Agent và đội ngũ kỹ sư.'
                : 'Built on Single Gateway + Strict Tenant Isolation for AI agents and production engineering teams.'}
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {features.map((f, i) => {
              const Icon = f.icon;
              return (
                <motion.div
                  key={f.title}
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-40px' }}
                  transition={{ duration: 0.45, delay: i * 0.06 }}
                  className={`group rounded-2xl border border-white/10 bg-white/[0.025] p-6 backdrop-blur transition duration-300 hover:-translate-y-1 hover:bg-white/[0.04] ${f.glow}`}
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-white/5">
                    <Icon className={`h-5 w-5 ${f.color}`} />
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-white">{f.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">{f.desc}</p>
                </motion.div>
              );
            })}
          </div>
        </section>

        {/* Bottom CTA */}
        <motion.section
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="relative mt-28 overflow-hidden rounded-3xl border border-indigo-500/30 bg-gradient-to-br from-indigo-950/60 via-[#0d1021] to-fuchsia-950/40 p-10 text-center shadow-2xl"
        >
          <h2 className="text-2xl font-bold text-white sm:text-4xl">
            {isVi ? 'Sẵn sàng mở không gian Studio của bạn?' : 'Ready to Launch Your Studio Workspace?'}
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-slate-300">
            {isVi
              ? 'Đăng nhập một chạm bằng Google hoặc GitHub qua Core Auth App, nhận MCP Token và để AI Agent xây dựng ứng dụng ngay bây giờ.'
              : 'Sign in with Google or GitHub via Core Auth App, grab your MCP token, and let your AI coding agent ship live.'}
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => startOAuth('google')}
              className="flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-slate-950 hover:bg-slate-100"
            >
              <GoogleIcon />
              {isVi ? 'Đăng nhập với Google' : 'Sign in with Google'}
            </button>
            <button
              type="button"
              onClick={() => startOAuth('github')}
              className="flex items-center gap-2 rounded-xl border border-white/15 bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800"
            >
              <GitHubIcon />
              {isVi ? 'Đăng nhập với GitHub' : 'Sign in with GitHub'}
            </button>
          </div>
        </motion.section>
      </main>

      {/* Sign In Modal (Google / GitHub OAuth + Direct Token/Admin Fallback) */}
      <AnimatePresence>
        {loginOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              className="w-full max-w-md rounded-2xl border border-white/10 bg-[#0d101d] p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-white">
                    {isVi ? 'Đăng nhập vào Studio' : 'Sign in to Studio'}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {isVi ? 'Xác thực qua Core Auth App (OIDC)' : 'Powered by Core Auth App (OIDC)'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setLoginOpen(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-white/5 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {(modalError || authError) && (
                <div className="mt-4 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                  {modalError || authError}
                </div>
              )}

              {/* OAuth Providers */}
              <div className="mt-5 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => startOAuth('google')}
                  className="flex items-center justify-center gap-2 rounded-xl bg-white px-3 py-2.5 text-xs font-semibold text-slate-950 transition hover:bg-slate-100"
                >
                  <GoogleIcon />
                  Google
                </button>
                <button
                  type="button"
                  onClick={() => startOAuth('github')}
                  className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-slate-900 px-3 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800"
                >
                  <GitHubIcon />
                  GitHub
                </button>
              </div>

              {/* Mode Switcher: Direct API Email/Password vs Admin/Token */}
              <div className="mt-5 flex rounded-lg border border-white/10 bg-slate-950 p-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setLoginMode('account');
                    setModalError(null);
                  }}
                  className={`flex-1 rounded-md py-1.5 font-medium transition ${
                    loginMode === 'account' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {isVi ? 'Email & Mật khẩu (API)' : 'Email & Password (API)'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLoginMode('token');
                    setModalError(null);
                  }}
                  className={`flex-1 rounded-md py-1.5 font-medium transition ${
                    loginMode === 'token' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {isVi ? 'Admin Secret / JWT' : 'Admin Secret / JWT'}
                </button>
              </div>

              {loginMode === 'account' ? (
                <form onSubmit={handlePasswordLogin} className="mt-4 space-y-3">
                  <label className="block">
                    <span className="text-xs font-medium text-slate-300">Project ID (UUID)</span>
                    <input
                      type="text"
                      required
                      value={projectId}
                      onChange={(e) => setProjectId(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-white/10 bg-slate-950 px-3 py-2 font-mono text-xs text-white focus:border-indigo-500 focus:outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-slate-300">Email</span>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="mt-1 w-full rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-slate-300">{isVi ? 'Mật khẩu' : 'Password'}</span>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="mt-1 w-full rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={loginBusy}
                    className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-indigo-500/25 hover:brightness-110 disabled:opacity-50"
                  >
                    {loginBusy ? (isVi ? 'Đang đăng nhập...' : 'Signing in...') : isVi ? 'Đăng nhập' : 'Sign In'}
                  </button>
                </form>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    onTokenLogin(projectId.trim() || defaultProjectId, token.trim());
                  }}
                  className="mt-4 space-y-3"
                >
                  <label className="block">
                    <span className="text-xs font-medium text-slate-300">Project ID (UUID)</span>
                    <input
                      type="text"
                      required
                      value={projectId}
                      onChange={(e) => setProjectId(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-white/10 bg-slate-950 px-3 py-2 font-mono text-xs text-white focus:border-indigo-500 focus:outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-slate-300">Access Token / STUDIO_ADMIN_SECRET</span>
                    <input
                      type="password"
                      required
                      value={token}
                      onChange={(e) => setToken(e.target.value)}
                      placeholder="STUDIO_ADMIN_SECRET or OIDC JWT"
                      className="mt-1 w-full rounded-lg border border-white/10 bg-slate-950 px-3 py-2 font-mono text-xs text-white focus:border-indigo-500 focus:outline-none"
                    />
                  </label>
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-indigo-500/25 hover:brightness-110"
                  >
                    {isVi ? 'Mở không gian làm việc' : 'Open Studio Workspace'}
                  </button>
                </form>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
