import type { ModuleBlueprint } from './blueprint.js';

/**
 * Generates clean, production-grade Sandpack React files (/src/config/modules.ts + /src/App.tsx)
 * with brand SVG icons (Google, GitHub, Facebook, Email), polished modals, floating toast,
 * and zero technical clutter tags.
 */
export function scaffoldWorkspaceFromBlueprint(bp: ModuleBlueprint): Array<{ path: string; content: string }> {
  const modulesConfigTs = `export const MODULE_BLUEPRINT = ${JSON.stringify(bp, null, 2)} as const;
`;

  const appTsx = `import React, { useEffect, useState } from 'react';
import { STUDIO_ENV } from './studio-env';
import { MODULE_BLUEPRINT } from './config/modules';

interface Product {
  id: string;
  data: { name: string; sku: string; category: string; price: number; stock: number; featured?: boolean };
}
interface Order {
  id: string;
  data: { order_code: string; customer_name: string; customer_email: string; total_amount: number; status: string };
}

const fmtVnd = (n: number) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(n);

const GoogleSvg = () => (
  <svg width="16" height="16" viewBox="0 0 24 24">
    <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"/>
    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.09A12 12 0 0 0 12 24Z"/>
    <path fill="#FBBC05" d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.29V6.62H1.28a12 12 0 0 0 0 10.76l4-3.09Z"/>
    <path fill="#EA4335" d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.62l4 3.09C6.23 6.87 8.88 4.76 12 4.76Z"/>
  </svg>
);

const GitHubSvg = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 .5C5.65.5.5 5.65.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.11.79-.25.79-.56v-2.17c-3.2.7-3.88-1.36-3.88-1.36-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.2 1.77 1.2 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.25.73-1.54-2.56-.29-5.25-1.28-5.25-5.7 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.47.11-3.06 0 0 .97-.31 3.17 1.18a10.95 10.95 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.77.11 3.06.74.81 1.19 1.84 1.19 3.1 0 4.43-2.69 5.41-5.26 5.69.41.36.78 1.06.78 2.14v3.17c0 .31.21.68.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z"/>
  </svg>
);

const FacebookSvg = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
    <path d="M24 12.07C24 5.41 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.04V9.41c0-3.02 1.8-4.7 4.54-4.7 1.31 0 2.68.24 2.68.24v2.97h-1.51c-1.49 0-1.95.93-1.95 1.89v2.26h3.32l-.53 3.49h-2.8V24C19.62 23.1 24 18.1 24 12.07Z"/>
  </svg>
);

export default function App() {
  const bp = MODULE_BLUEPRINT;
  const [tab, setTab] = useState<'products' | 'orders' | 'shipping' | 'files'>('products');
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [totalProducts, setTotalProducts] = useState(0);
  const [totalOrders, setTotalOrders] = useState(0);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('ALL');
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{ title: string; subtitle?: string } | null>(null);

  // Auth Modal state
  const [authOpen, setAuthOpen] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [signedInUser, setSignedInUser] = useState<string | null>(null);

  // Payment provider state
  const [selectedPayProvider, setSelectedPayProvider] = useState<string>(bp.payment.providers[0] || 'payos');

  // AI Assistant state
  const [chatOpen, setChatOpen] = useState(false);
  const [chatModel, setChatModel] = useState<string>(bp.chatbot.llm_providers[0] || 'gemini');
  const [chatInput, setChatInput] = useState('');
  const [chatMsgs, setChatMsgs] = useState<Array<{ role: 'ai' | 'user'; text: string }>>([
    { role: 'ai', text: 'Hi there! How can I help you explore our catalog today?' },
  ]);

  // Shipping Calculator state
  const [destAddress, setDestAddress] = useState('District 1, Ho Chi Minh City');
  const [weightKg, setWeightKg] = useState(1.5);
  const [shippingQuote, setShippingQuote] = useState<{ km: number; fee: number } | null>({ km: 6.4, fee: 28000 });

  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: \`Bearer \${STUDIO_ENV.VITE_SANDBOX_TOKEN}\`,
  };

  const notify = (title: string, subtitle?: string) => {
    setToast({ title, subtitle });
    setTimeout(() => setToast(null), 3200);
  };

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ sort: '-price', limit: '20' });
      if (q.trim()) params.set('q', q.trim());
      if (category !== 'ALL') params.set('filter[category][eq]', category);
      const res = await fetch(\`\${STUDIO_ENV.VITE_SANDBOX_CRUD_URL}/products?\${params.toString()}\`, { headers: authHeaders });
      const json = await res.json();
      setProducts(json.items || []);
      setTotalProducts(json.pagination?.total_items ?? 0);
    } catch {
      setProducts([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchOrders = async () => {
    try {
      const res = await fetch(\`\${STUDIO_ENV.VITE_SANDBOX_CRUD_URL}/orders?sort=-total_amount&limit=20\`, { headers: authHeaders });
      const json = await res.json();
      setOrders(json.items || []);
      setTotalOrders(json.pagination?.total_items ?? 0);
    } catch {
      setOrders([]);
    }
  };

  useEffect(() => { fetchProducts(); }, [q, category]);
  useEffect(() => { fetchOrders(); }, []);

  const createQuickOrder = async (p: Product) => {
    const code = \`ORD-\${Math.floor(1000 + Math.random() * 9000)}\`;
    const res = await fetch(\`\${STUDIO_ENV.VITE_SANDBOX_CRUD_URL}/orders\`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        order_code: code,
        customer_name: signedInUser || 'Guest Customer',
        customer_email: signedInUser || 'guest@store.app',
        total_amount: p.data.price,
        status: 'PENDING',
      }),
    });
    if (res.ok) {
      notify(\`Order \${code} created\`, bp.payment.enabled ? \`Payment method: \${selectedPayProvider.toUpperCase()}\` : p.data.name);
      fetchOrders();
    }
  };

  const markOrderPaid = async (o: Order) => {
    const res = await fetch(\`\${STUDIO_ENV.VITE_SANDBOX_CRUD_URL}/orders/\${o.id}\`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify({ status: 'PAID' }),
    });
    if (res.ok) {
      notify('Payment confirmed', \`\${o.data.order_code} is now Paid\`);
      fetchOrders();
    }
  };

  const sendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const prompt = chatInput.trim();
    setChatMsgs((prev) => [
      ...prev,
      { role: 'user', text: prompt },
      { role: 'ai', text: \`I found \${totalProducts} items in the store matching "\${prompt}". Let me know if you want to compare prices!\` },
    ]);
    setChatInput('');
  };

  const totalRevenue = orders.reduce((acc, o) => acc + (Number(o.data.total_amount) || 0), 0);

  return (
    <div style={{ fontFamily: 'Inter, system-ui, sans-serif', background: '#fff', color: '#0a0a0b', minHeight: '100vh', position: 'relative' }}>
      {/* Clean Navigation Header */}
      <header style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '14px 24px', borderBottom: '1px solid #ececec' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ background: '#E10613', color: '#fff', width: 24, height: 24, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, fontSize: 12 }}>C</span>
          <strong style={{ fontSize: 15, letterSpacing: '-0.02em' }}>Core Store</strong>
        </div>

        <nav style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
          <button onClick={() => setTab('products')} style={{ padding: '6px 12px', fontSize: 12, fontWeight: 600, border: 'none', borderBottom: tab === 'products' ? '2px solid #E10613' : '2px solid transparent', background: 'transparent', color: tab === 'products' ? '#0a0a0b' : '#737373', cursor: 'pointer' }}>
            Catalog ({totalProducts})
          </button>
          <button onClick={() => setTab('orders')} style={{ padding: '6px 12px', fontSize: 12, fontWeight: 600, border: 'none', borderBottom: tab === 'orders' ? '2px solid #E10613' : '2px solid transparent', background: 'transparent', color: tab === 'orders' ? '#0a0a0b' : '#737373', cursor: 'pointer' }}>
            Orders ({totalOrders})
          </button>
          {bp.file.enabled && (
            <button onClick={() => setTab('files')} style={{ padding: '6px 12px', fontSize: 12, fontWeight: 600, border: 'none', borderBottom: tab === 'files' ? '2px solid #E10613' : '2px solid transparent', background: 'transparent', color: tab === 'files' ? '#0a0a0b' : '#737373', cursor: 'pointer' }}>
              Media
            </button>
          )}
          {bp.geo.enabled && (
            <button onClick={() => setTab('shipping')} style={{ padding: '6px 12px', fontSize: 12, fontWeight: 600, border: 'none', borderBottom: tab === 'shipping' ? '2px solid #E10613' : '2px solid transparent', background: 'transparent', color: tab === 'shipping' ? '#0a0a0b' : '#737373', cursor: 'pointer' }}>
              Shipping
            </button>
          )}
          {bp.auth.enabled && (
            <button
              onClick={() => setAuthOpen(true)}
              style={{ marginLeft: 6, padding: '7px 14px', fontSize: 12, fontWeight: 600, border: 'none', background: '#0a0a0b', color: '#fff', cursor: 'pointer' }}
            >
              {signedInUser ? signedInUser : 'Sign In'}
            </button>
          )}
        </nav>
      </header>

      {/* Clean KPI Overview */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', borderBottom: '1px solid #ececec' }}>
        <div style={{ padding: '16px 24px', borderRight: '1px solid #ececec' }}>
          <div style={{ fontSize: 11, color: '#737373', fontWeight: 500 }}>Products</div>
          <div style={{ fontSize: 22, fontWeight: 800, marginTop: 2 }}>{totalProducts}</div>
        </div>
        <div style={{ padding: '16px 24px', borderRight: '1px solid #ececec' }}>
          <div style={{ fontSize: 11, color: '#737373', fontWeight: 500 }}>Orders</div>
          <div style={{ fontSize: 22, fontWeight: 800, marginTop: 2 }}>{totalOrders}</div>
        </div>
        <div style={{ padding: '16px 24px' }}>
          <div style={{ fontSize: 11, color: '#737373', fontWeight: 500 }}>Revenue</div>
          <div style={{ fontSize: 20, fontWeight: 800, marginTop: 2, color: '#E10613' }}>{fmtVnd(totalRevenue)}</div>
        </div>
      </div>

      {/* Main Content */}
      <main style={{ padding: 24 }}>
        {tab === 'products' && (
          <>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 20 }}>
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search products..."
                style={{ flex: 1, minWidth: 180, padding: '9px 12px', fontSize: 13, border: '1px solid #d4d4d4', outline: 'none' }}
              />
              <select value={category} onChange={(e) => setCategory(e.target.value)} style={{ padding: '9px 12px', fontSize: 13, border: '1px solid #d4d4d4', background: '#fff' }}>
                <option value="ALL">All Categories</option>
                <option value="Hardware">Hardware</option>
                <option value="Accessories">Accessories</option>
                <option value="Workspace">Workspace</option>
              </select>
              {bp.payment.enabled && (
                <select value={selectedPayProvider} onChange={(e) => setSelectedPayProvider(e.target.value)} style={{ padding: '9px 12px', fontSize: 13, border: '1px solid #0a0a0b', background: '#fff', fontWeight: 600 }}>
                  {bp.payment.providers.map((p) => (
                    <option key={p} value={p}>{p.toUpperCase()}</option>
                  ))}
                </select>
              )}
            </div>

            {loading ? (
              <p style={{ fontSize: 13, color: '#737373' }}>Loading catalog...</p>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 16 }}>
                {products.map((p) => (
                  <div key={p.id} style={{ border: '1px solid #e5e5e5', padding: 16, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: '#fff' }}>
                    <div>
                      <div style={{ fontSize: 11, color: '#737373', fontWeight: 600 }}>{p.data.category}</div>
                      <h3 style={{ fontSize: 14, fontWeight: 700, margin: '6px 0 6px', lineHeight: 1.35 }}>{p.data.name}</h3>
                      <div style={{ fontSize: 16, fontWeight: 800 }}>{fmtVnd(p.data.price)}</div>
                    </div>
                    <button
                      onClick={() => createQuickOrder(p)}
                      style={{ marginTop: 14, width: '100%', padding: '9px 12px', background: '#E10613', color: '#fff', border: 'none', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
                    >
                      {bp.payment.enabled ? \`Buy with \${selectedPayProvider.toUpperCase()}\` : 'Order Now'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {tab === 'orders' && (
          <div style={{ border: '1px solid #e5e5e5' }}>
            {orders.map((o) => (
              <div key={o.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 16px', borderBottom: '1px solid #ececec' }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700 }}>{o.data.order_code}</div>
                  <div style={{ fontSize: 12, color: '#525252', marginTop: 2 }}>{o.data.customer_name} · {o.data.customer_email}</div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <strong style={{ fontSize: 13 }}>{fmtVnd(o.data.total_amount)}</strong>
                  <span style={{ fontSize: 11, fontWeight: 700, padding: '3px 8px', background: o.data.status === 'PAID' ? '#0a0a0b' : '#fef2f2', color: o.data.status === 'PAID' ? '#fff' : '#E10613' }}>
                    {o.data.status}
                  </span>
                  {o.data.status === 'PENDING' && (
                    <button onClick={() => markOrderPaid(o)} style={{ padding: '5px 10px', background: '#E10613', color: '#fff', border: 'none', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>
                      Confirm Paid
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'files' && bp.file.enabled && (
          <div style={{ border: '1px solid #e5e5e5', padding: 24, maxWidth: 480 }}>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Upload Media</h3>
            <p style={{ fontSize: 13, color: '#525252', marginTop: 6 }}>Select a product image or document to upload.</p>
            <input type="file" onChange={(e) => { const f = e.target.files?.[0]; if (f) notify('File ready', f.name); }} style={{ marginTop: 12, fontSize: 13 }} />
          </div>
        )}

        {tab === 'shipping' && bp.geo.enabled && (
          <div style={{ border: '1px solid #e5e5e5', padding: 24, maxWidth: 540 }}>
            <h3 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 700 }}>Estimate Shipping Fee</h3>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input value={destAddress} onChange={(e) => setDestAddress(e.target.value)} placeholder="Delivery address" style={{ flex: 1, padding: 9, fontSize: 13, border: '1px solid #d4d4d4' }} />
              <input type="number" step="0.5" value={weightKg} onChange={(e) => setWeightKg(Number(e.target.value))} style={{ width: 84, padding: 9, fontSize: 13, border: '1px solid #d4d4d4' }} />
              <button onClick={() => setShippingQuote({ km: +(3 + (destAddress.length % 12) * 0.8).toFixed(1), fee: Math.round(18000 + weightKg * 5000 + (destAddress.length % 12) * 2500) })} style={{ padding: '9px 16px', background: '#0a0a0b', color: '#fff', border: 'none', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
                Calculate
              </button>
            </div>
            {shippingQuote && (
              <div style={{ marginTop: 16, padding: 14, background: '#fafafa', borderLeft: '3px solid #E10613', fontSize: 13 }}>
                Estimated distance: <strong>{shippingQuote.km} km</strong> · Delivery fee: <strong style={{ color: '#E10613' }}>{fmtVnd(shippingQuote.fee)}</strong>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Floating Toast Notification */}
      {toast && (
        <div style={{ position: 'fixed', top: 18, right: 18, zIndex: 60, background: '#0a0a0b', color: '#fff', padding: '12px 16px', minWidth: 240, boxShadow: '0 12px 32px rgba(0,0,0,0.22)', borderLeft: '3px solid #E10613', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 14 }}>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700 }}>{toast.title}</div>
            {toast.subtitle && <div style={{ fontSize: 11, color: '#a3a3a3', marginTop: 2 }}>{toast.subtitle}</div>}
          </div>
          <button onClick={() => setToast(null)} style={{ background: 'none', border: 'none', color: '#a3a3a3', cursor: 'pointer', fontSize: 14, lineHeight: 1 }}>×</button>
        </div>
      )}

      {/* Polished Sign In Modal with Brand Icons */}
      {authOpen && bp.auth.enabled && (
        <div onClick={() => setAuthOpen(false)} style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(10,10,11,0.55)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ background: '#fff', border: '1px solid #e5e5e5', padding: 28, width: '100%', maxWidth: 380, boxShadow: '0 24px 60px rgba(0,0,0,0.2)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
              <div>
                <div style={{ fontSize: 18, fontWeight: 800, letterSpacing: '-0.02em' }}>Welcome back</div>
                <div style={{ fontSize: 12, color: '#737373', marginTop: 2 }}>Sign in to continue to your account</div>
              </div>
              <button onClick={() => setAuthOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 18, color: '#737373' }}>×</button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {bp.auth.login_methods.includes('google') && (
                <button onClick={() => { setSignedInUser('user@gmail.com'); setAuthOpen(false); notify('Signed in', 'Connected with Google'); }} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, padding: '11px 14px', border: '1px solid #d4d4d4', background: '#fff', color: '#0a0a0b', fontWeight: 600, fontSize: 13, cursor: 'pointer' }}>
                  <GoogleSvg /> Continue with Google
                </button>
              )}
              {bp.auth.login_methods.includes('github') && (
                <button onClick={() => { setSignedInUser('dev@github.com'); setAuthOpen(false); notify('Signed in', 'Connected with GitHub'); }} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, padding: '11px 14px', border: 'none', background: '#0a0a0b', color: '#fff', fontWeight: 600, fontSize: 13, cursor: 'pointer' }}>
                  <GitHubSvg /> Continue with GitHub
                </button>
              )}
              {bp.auth.login_methods.includes('facebook') && (
                <button onClick={() => { setSignedInUser('member@facebook.com'); setAuthOpen(false); notify('Signed in', 'Connected with Facebook'); }} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, padding: '11px 14px', border: 'none', background: '#1877F2', color: '#fff', fontWeight: 600, fontSize: 13, cursor: 'pointer' }}>
                  <FacebookSvg /> Continue with Facebook
                </button>
              )}
            </div>

            {bp.auth.login_methods.includes('email_password') && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setSignedInUser(loginEmail || 'member@store.app');
                  setAuthOpen(false);
                  notify('Signed in', loginEmail || 'member@store.app');
                }}
                style={{ marginTop: 18, paddingTop: 18, borderTop: '1px solid #ececec', display: 'flex', flexDirection: 'column', gap: 10 }}
              >
                <input type="email" required value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} placeholder="Email address" style={{ padding: '10px 12px', fontSize: 13, border: '1px solid #d4d4d4', outline: 'none' }} />
                <input type="password" required value={loginPass} onChange={(e) => setLoginPass(e.target.value)} placeholder="Password" style={{ padding: '10px 12px', fontSize: 13, border: '1px solid #d4d4d4', outline: 'none' }} />
                <button type="submit" style={{ padding: '11px 14px', border: 'none', background: '#E10613', color: '#fff', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>
                  Sign In
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Clean Floating AI Assistant */}
      {bp.chatbot.enabled && (
        <div style={{ position: 'fixed', right: 20, bottom: 20, zIndex: 40 }}>
          {chatOpen ? (
            <div style={{ width: 320, border: '1px solid #e5e5e5', background: '#fff', boxShadow: '0 20px 50px rgba(0,0,0,0.18)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 14px', background: '#0a0a0b', color: '#fff' }}>
                <strong style={{ fontSize: 13 }}>AI Assistant</strong>
                <button onClick={() => setChatOpen(false)} style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer', fontSize: 16 }}>×</button>
              </div>
              {bp.chatbot.llm_providers.length > 1 && (
                <div style={{ padding: '8px 12px', borderBottom: '1px solid #ececec', display: 'flex', gap: 6 }}>
                  {bp.chatbot.llm_providers.map((m) => (
                    <button key={m} onClick={() => setChatModel(m)} style={{ fontSize: 11, fontWeight: 600, padding: '3px 8px', border: '1px solid #d4d4d4', background: chatModel === m ? '#0a0a0b' : '#fff', color: chatModel === m ? '#fff' : '#0a0a0b', cursor: 'pointer' }}>{m.toUpperCase()}</button>
                  ))}
                </div>
              )}
              <div style={{ maxHeight: 200, overflowY: 'auto', padding: 12, fontSize: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                {chatMsgs.map((m, i) => (
                  <div key={i} style={{ alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start', background: m.role === 'user' ? '#0a0a0b' : '#f5f5f5', color: m.role === 'user' ? '#fff' : '#0a0a0b', padding: '8px 10px', maxWidth: '85%', lineHeight: 1.45 }}>{m.text}</div>
                ))}
              </div>
              <form onSubmit={sendChat} style={{ display: 'flex', borderTop: '1px solid #ececec' }}>
                <input value={chatInput} onChange={(e) => setChatInput(e.target.value)} placeholder="Ask a question..." style={{ flex: 1, padding: '10px 12px', fontSize: 12, border: 'none', outline: 'none' }} />
                <button type="submit" style={{ padding: '0 14px', background: '#E10613', color: '#fff', border: 'none', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>Send</button>
              </form>
            </div>
          ) : (
            <button onClick={() => setChatOpen(true)} style={{ padding: '11px 16px', background: '#0a0a0b', color: '#fff', border: 'none', fontSize: 12, fontWeight: 700, cursor: 'pointer', boxShadow: '0 10px 25px rgba(0,0,0,0.22)' }}>
              AI Assistant
            </button>
          )}
        </div>
      )}
    </div>
  );
}
`;

  return [
    { path: '/src/config/modules.ts', content: modulesConfigTs },
    { path: '/src/App.tsx', content: appTsx },
  ];
}
