import { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Package, DollarSign, Percent, Boxes, Grid3X3,
  ClipboardList, MessageSquareQuote, Building2, Users, Star, Settings,
  LogOut, Plus, Trash2, Pencil, Printer, Download, ExternalLink, Megaphone, Palette, Upload
} from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, PieChart, Pie, Cell
} from 'recharts';
import { useStore } from '../context/StoreContext';
import { apiRequest } from '../lib/api';
import { exportCsv, formatDate, formatMoney, getEffectivePrice } from '../lib/format';
import {
  DEMO_LOGS, DEMO_POS, DEMO_QUOTES, DEMO_USERS, DEMO_VENDORS
} from '../lib/demoData';
import type {
  AuditLog, Coupon, Order, Product, Promotion, PurchaseOrder, Quote, Review, User, UserRole, Vendor
} from '../types';
import PageDesignerEditor from '../components/PageDesignerEditor';

type TabId =
  | 'dashboard' | 'products' | 'pricing' | 'discounts' | 'promotions' | 'designer' | 'inventory'
  | 'categories' | 'orders' | 'quotes' | 'vendors' | 'users' | 'reviews' | 'settings';

const CHART_COLORS = ['#b8864b', '#1c1f22', '#2e6b4f', '#6b7e96', '#9e5c47'];

const STATUS_CLS: Record<string, string> = {
  ACTIVE: 'bg-emerald-50 text-emerald-700', DELIVERED: 'bg-emerald-50 text-emerald-700', PAID: 'bg-emerald-50 text-emerald-700',
  APPROVED: 'bg-emerald-50 text-emerald-700', RECEIVED: 'bg-emerald-50 text-emerald-700', VIP: 'bg-amber-50 text-amber-800',
  SHIPPED: 'bg-blue-50 text-blue-700', MANUFACTURING: 'bg-blue-50 text-blue-700', CONFIRMED: 'bg-blue-50 text-blue-700',
  QUOTED: 'bg-blue-50 text-blue-700', ORDERED: 'bg-blue-50 text-blue-700',
  PENDING: 'bg-amber-50 text-amber-700', PARTIAL: 'bg-amber-50 text-amber-700', NEW: 'bg-amber-50 text-amber-700', PAUSED: 'bg-amber-50 text-amber-700',
  CANCELLED: 'bg-red-50 text-red-700', BLOCKED: 'bg-red-50 text-red-700', REFUNDED: 'bg-red-50 text-red-700',
  DRAFT: 'bg-stone-100 text-stone-600', HIDDEN: 'bg-stone-100 text-stone-600',
  ADMIN: 'bg-amber-50 text-amber-800', DESIGNER: 'bg-purple-50 text-purple-700', VENDOR: 'bg-blue-50 text-blue-700', CUSTOMER: 'bg-stone-100 text-stone-600'
};

const Badge = ({ value }: { value: string }) => (
  <span className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${STATUS_CLS[value] || 'bg-stone-100 text-stone-600'}`}>
    {value}
  </span>
);

export default function AdminPage({ defaultMode = 'admin' }: { defaultMode?: 'admin' | 'vendor' }) {
  const {
    user, demoMode, settings, categories, products, coupons, promotions, reviews, demoOrders,
    login, logout, toast, setLocalProducts, setLocalSettings, setLocalCoupons, setLocalPromotions, setLocalReviews, resetDemoDatabase
  } = useStore();
  const navigate = useNavigate();

  const [tab, setTab] = useState<TabId>('dashboard');
  const [loginEmail, setLoginEmail] = useState(defaultMode === 'vendor' ? 'vendor@adityadecor.in' : 'admin@adityadecor.in');
  const [loginPass, setLoginPass] = useState(defaultMode === 'vendor' ? 'vendor123' : 'admin123');
  const [loginBusy, setLoginBusy] = useState(false);

  const [adminProducts, setAdminProducts] = useState<Product[]>(products);
  const [orders, setOrders] = useState<Order[]>(demoOrders);
  const [vendors, setVendors] = useState<Vendor[]>(DEMO_VENDORS);
  const [pos, setPos] = useState<PurchaseOrder[]>(DEMO_POS);
  const [users, setUsers] = useState<User[]>(DEMO_USERS);
  const [quotes, setQuotes] = useState<Quote[]>(DEMO_QUOTES);
  const [adminCoupons, setAdminCoupons] = useState<Coupon[]>(coupons);
  const [adminPromos, setAdminPromos] = useState<Promotion[]>(promotions);
  const [adminReviews, setAdminReviews] = useState<Review[]>(reviews);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(DEMO_LOGS);

  const [editingProd, setEditingProd] = useState<Partial<Product> | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);
  const [bulkScope, setBulkScope] = useState('all');
  const [bulkType, setBulkType] = useState<'pct' | 'flat'>('pct');
  const [bulkVal, setBulkVal] = useState('');
  const [newCoupon, setNewCoupon] = useState({ code: '', description: '', type: 'PERCENT' as 'PERCENT' | 'FIXED', value: 10, minOrder: 50000, maxDiscount: 50000, categoryScope: 'all' });
  const [newPromo, setNewPromo] = useState({ title: '', subtitle: '', bannerImage: '/assets/mall-container.jpg', ctaText: 'Shop Offer', discountPercent: 15, categoryScope: 'all', couponCode: '' });
  const [newUser, setNewUser] = useState({ name: '', email: '', password: '', role: 'DESIGNER' as UserRole, city: '', phone: '' });
  const [settingsDraft, setSettingsDraft] = useState(settings);

  useEffect(() => { setSettingsDraft(settings); }, [settings]);

  const isAdmin = user?.role === 'ADMIN';
  const isVendor = user?.role === 'VENDOR';

  const loadAdminData = useCallback(async () => {
    if (!user || (user.role !== 'ADMIN' && user.role !== 'VENDOR')) return;
    if (demoMode) {
      setAdminProducts(user.role === 'VENDOR' ? products.filter((p) => p.vendorId === user.vendorId) : products);
      setOrders(demoOrders);
      setAdminCoupons(coupons);
      setAdminPromos(promotions);
      setAdminReviews(reviews);
      const localU = localStorage.getItem('aditya_decor_local_users');
      const extras: User[] = localU ? JSON.parse(localU) : [];
      setUsers([...DEMO_USERS, ...extras.filter((e) => !DEMO_USERS.some((d) => d.email === e.email))]);
      return;
    }
    try {
      const [prods, ords, vnds, poList] = await Promise.all([
        apiRequest<Product[]>('/api/products'),
        apiRequest<Order[]>('/api/orders'),
        apiRequest<Vendor[]>('/api/vendors'),
        apiRequest<PurchaseOrder[]>('/api/vendors/purchase-orders')
      ]);
      setAdminProducts(prods);
      setOrders(ords);
      setVendors(vnds);
      setPos(poList);
      if (user.role === 'ADMIN') {
        const [uList, cList, pList, qList, rList, ov] = await Promise.all([
          apiRequest<User[]>('/api/users'),
          apiRequest<Coupon[]>('/api/coupons'),
          apiRequest<Promotion[]>('/api/promotions'),
          apiRequest<Quote[]>('/api/quotes'),
          apiRequest<Review[]>('/api/reviews'),
          apiRequest<{ auditLogs: AuditLog[] }>('/api/analytics/overview')
        ]);
        setUsers(uList);
        setAdminCoupons(cList);
        setAdminPromos(pList);
        setQuotes(qList);
        setAdminReviews(rList);
        setAuditLogs(ov.auditLogs || []);
      }
    } catch (err: any) {
      toast(err.message || 'Failed to sync MySQL admin data', 'error');
    }
  }, [user, demoMode, products, demoOrders, coupons, promotions, reviews, toast]);

  useEffect(() => { loadAdminData(); }, [loadAdminData]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginBusy(true);
    try {
      const u = await login(loginEmail, loginPass);
      if (u.role === 'DESIGNER') {
        toast(`Welcome, ${u.name}! Opening Designer Studio.`, 'success');
        navigate('/designer');
        return;
      }
      if (u.role !== 'ADMIN' && u.role !== 'VENDOR') {
        toast('Admin, Designer, or Vendor account required.', 'error');
        logout();
        return;
      }
      toast(`Signed in as ${u.name} (${u.role})`, 'success');
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setLoginBusy(false);
    }
  };

  if (!user || (user.role !== 'ADMIN' && user.role !== 'VENDOR')) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#111315] p-6">
        <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-2xl">
          <div className="mb-5 flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#141618] font-display text-xl font-bold text-[#e4c192]">A</div>
            <div>
              <p className="font-bold leading-tight">{settings.storeName}</p>
              <p className="text-[11px] uppercase tracking-widest text-[#7a7f84]">
                {defaultMode === 'vendor' ? 'Vendor Portal' : 'Private Admin Console'}
              </p>
            </div>
          </div>
          <h1 className="font-display text-3xl font-bold">{defaultMode === 'vendor' ? 'Vendor Sign In' : 'Admin Sign In'}</h1>
          <p className="mt-1 text-sm text-[#7a7f84]">Authorized staff only — manage products, pricing, promotions, users, and pages.</p>
          <form onSubmit={handleLogin} className="mt-5 space-y-3">
            <input required type="email" value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} placeholder="Email" className="w-full rounded-xl border border-[#e5dfd5] bg-[#faf8f4] px-3.5 py-2.5 text-sm outline-none focus:border-[#b8864b]" />
            <input required type="password" value={loginPass} onChange={(e) => setLoginPass(e.target.value)} placeholder="Password" className="w-full rounded-xl border border-[#e5dfd5] bg-[#faf8f4] px-3.5 py-2.5 text-sm outline-none focus:border-[#b8864b]" />
            <button disabled={loginBusy} type="submit" className="w-full rounded-xl bg-[#141618] py-2.5 text-sm font-semibold text-white hover:bg-[#926632] cursor-pointer">
              {loginBusy ? 'Signing in...' : 'Enter Console'}
            </button>
          </form>
          <div className="mt-4 rounded-xl border border-[#e2d1b6] bg-[#f5ecdf] p-3 text-xs">
            <strong>Demo Staff Access:</strong>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <button type="button" onClick={() => { setLoginEmail('admin@adityadecor.in'); setLoginPass('admin123'); }} className="rounded-lg border border-[#b8864b] bg-white px-2.5 py-1 font-semibold">Admin</button>
              <button type="button" onClick={() => { setLoginEmail('designer@adityadecor.in'); setLoginPass('designer123'); }} className="rounded-lg border border-[#b8864b] bg-white px-2.5 py-1 font-semibold">Designer</button>
              <button type="button" onClick={() => { setLoginEmail('vendor@adityadecor.in'); setLoginPass('vendor123'); }} className="rounded-lg border border-[#b8864b] bg-white px-2.5 py-1 font-semibold">Vendor</button>
              <Link to="/" className="ml-auto self-center font-semibold text-[#926632] hover:underline">← Storefront</Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const navItems: Array<{ id: TabId; label: string; icon: typeof LayoutDashboard; adminOnly?: boolean }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'products', label: 'Products', icon: Package },
    { id: 'pricing', label: 'Pricing & Margins', icon: DollarSign, adminOnly: true },
    { id: 'discounts', label: 'Discounts & Coupons', icon: Percent, adminOnly: true },
    { id: 'promotions', label: 'Promotions & Banners', icon: Megaphone, adminOnly: true },
    { id: 'designer', label: 'Website Designer', icon: Palette, adminOnly: true },
    { id: 'inventory', label: 'Inventory', icon: Boxes },
    { id: 'categories', label: 'Categories', icon: Grid3X3, adminOnly: true },
    { id: 'orders', label: 'Orders & Invoices', icon: ClipboardList },
    { id: 'quotes', label: 'Custom Quotes', icon: MessageSquareQuote, adminOnly: true },
    { id: 'vendors', label: 'Vendors & POs', icon: Building2 },
    { id: 'users', label: 'Users & Roles', icon: Users, adminOnly: true },
    { id: 'reviews', label: 'Reviews', icon: Star, adminOnly: true },
    { id: 'settings', label: 'Settings & Data', icon: Settings, adminOnly: true }
  ];

  const validOrders = orders.filter((o) => o.status !== 'CANCELLED');
  const totalRevenue = validOrders.reduce((s, o) => s + o.total, 0);
  const lowStock = adminProducts.filter((p) => p.stock <= p.lowStockThreshold);
  const stockValue = adminProducts.reduce((s, p) => s + (p.costPrice || p.price * 0.65) * p.stock, 0);
  const revenueSeries = [
    { month: 'Jul', value: 420000 }, { month: 'Aug', value: 680000 }, { month: 'Sep', value: 540000 },
    { month: 'Oct', value: 890000 }, { month: 'Nov', value: 760000 }, { month: 'Dec', value: Math.max(totalRevenue, 350000) }
  ];
  const catMix = Object.entries(
    adminProducts.reduce<Record<string, number>>((acc, p) => {
      acc[p.categoryId] = (acc[p.categoryId] || 0) + p.price * Math.max(1, p.stock);
      return acc;
    }, {})
  ).map(([name, value]) => ({ name, value }));

  const saveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProd?.name || !editingProd?.sku) return toast('Name & SKU required.', 'error');
    const payload = {
      sku: editingProd.sku, name: editingProd.name, categoryId: editingProd.categoryId || 'home',
      vendorId: isVendor ? user.vendorId : (editingProd.vendorId || vendors[0]?.id || null),
      size: editingProd.size || '20 ft', dimensions: editingProd.dimensions || '20 × 8 × 8.6 ft',
      material: editingProd.material || 'Insulated Corten Steel',
      mrp: Number(editingProd.mrp || 0), price: Number(editingProd.price || 0), costPrice: Number(editingProd.costPrice || 0),
      stock: Number(editingProd.stock || 0), lowStockThreshold: Number(editingProd.lowStockThreshold || 2),
      status: editingProd.status || 'ACTIVE', featured: Boolean(editingProd.featured), badge: editingProd.badge || '',
      leadTime: editingProd.leadTime || '14–18 days', warranty: editingProd.warranty || '10 Years Structural',
      image: editingProd.image || '/assets/home-container.jpg',
      colors: editingProd.colors || [{ name: 'Matte Charcoal', hex: '#282c30' }],
      addons: editingProd.addons || [], description: editingProd.description || '', highlights: editingProd.highlights || []
    };
    try {
      if (!demoMode) {
        if (editingProd.id) await apiRequest(`/api/products/${editingProd.id}`, { method: 'PATCH', body: JSON.stringify(payload) });
        else await apiRequest('/api/products', { method: 'POST', body: JSON.stringify(payload) });
        await loadAdminData();
      } else {
        const next: Product = { ...(editingProd as Product), ...payload, id: editingProd.id || `prd-${Date.now()}`, rating: editingProd.rating || 4.8, reviewsCount: editingProd.reviewsCount || 0 };
        const updated = editingProd.id ? adminProducts.map((p) => (p.id === next.id ? next : p)) : [next, ...adminProducts];
        setAdminProducts(updated);
        setLocalProducts(updated);
      }
      toast('Product saved & live on storefront!', 'success');
      setEditingProd(null);
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const handleProductFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        const scale = Math.min(1, 900 / img.width);
        c.width = img.width * scale; c.height = img.height * scale;
        c.getContext('2d')?.drawImage(img, 0, 0, c.width, c.height);
        setEditingProd((prev) => ({ ...prev, image: c.toDataURL('image/jpeg', 0.8) }));
      };
      img.src = String(ev.target?.result || '');
    };
    reader.readAsDataURL(file);
  };

  const deleteProduct = async (id: string) => {
    if (!confirm('Delete this product?')) return;
    try {
      if (!demoMode) await apiRequest(`/api/products/${id}`, { method: 'DELETE' });
      const next = adminProducts.filter((p) => p.id !== id);
      setAdminProducts(next);
      setLocalProducts(next);
      toast('Product deleted');
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const adjustStock = async (id: string, delta: number) => {
    try {
      if (!demoMode) await apiRequest(`/api/products/${id}/stock`, { method: 'PATCH', body: JSON.stringify({ delta }) });
      const next = adminProducts.map((p) => (p.id === id ? { ...p, stock: Math.max(0, p.stock + delta) } : p));
      setAdminProducts(next);
      setLocalProducts(next);
      toast('Stock updated', 'success');
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const applyBulkPrice = async () => {
    const val = Number(bulkVal);
    if (!val) return toast('Enter a non-zero number.', 'error');
    try {
      if (!demoMode) {
        await apiRequest('/api/products/bulk-price', { method: 'POST', body: JSON.stringify({ scope: bulkScope, type: bulkType, value: val }) });
        await loadAdminData();
      } else {
        const next = adminProducts.map((p) => {
          const match = bulkScope === 'all' || (bulkScope.startsWith('cat:') && p.categoryId === bulkScope.slice(4)) || (bulkScope.startsWith('vnd:') && p.vendorId === bulkScope.slice(4));
          if (!match) return p;
          const nextPrice = bulkType === 'pct' ? Math.round(p.price * (1 + val / 100)) : Math.round(p.price + val);
          return { ...p, price: Math.max(100, nextPrice) };
        });
        setAdminProducts(next);
        setLocalProducts(next);
      }
      toast('Bulk price adjustment applied!', 'success');
      setBulkVal('');
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const createCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (!demoMode) { await apiRequest('/api/coupons', { method: 'POST', body: JSON.stringify(newCoupon) }); await loadAdminData(); }
      else {
        const created: Coupon = { id: `cpn-${Date.now()}`, ...newCoupon, code: newCoupon.code.toUpperCase(), usageLimit: 100, usedCount: 0, expiresAt: '2027-06-30', active: true };
        setAdminCoupons((p) => [created, ...p]); setLocalCoupons((p) => [created, ...p]);
      }
      toast('Coupon created!', 'success');
      setNewCoupon({ code: '', description: '', type: 'PERCENT', value: 10, minOrder: 50000, maxDiscount: 50000, categoryScope: 'all' });
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const createPromotion = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (!demoMode) {
        await apiRequest('/api/promotions', { method: 'POST', body: JSON.stringify({ ...newPromo, active: true, showBanner: true }) });
        await loadAdminData();
      } else {
        const created: Promotion = { id: `promo-${Date.now()}`, ...newPromo, ctaLink: '#catalog', active: true, showBanner: true };
        setAdminPromos((p) => [created, ...p]);
        setLocalPromotions((p) => [created, ...p]);
      }
      toast('Promotion campaign published live!', 'success');
      setNewPromo({ title: '', subtitle: '', bannerImage: '/assets/mall-container.jpg', ctaText: 'Shop Offer', discountPercent: 15, categoryScope: 'all', couponCode: '' });
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const togglePromotion = async (promo: Promotion) => {
    try {
      if (!demoMode) await apiRequest(`/api/promotions/${promo.id}`, { method: 'PATCH', body: JSON.stringify({ active: !promo.active }) });
      const next = adminPromos.map((p) => (p.id === promo.id ? { ...p, active: !p.active } : p));
      setAdminPromos(next); setLocalPromotions(next);
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const deletePromotion = async (id: string) => {
    try {
      if (!demoMode) await apiRequest(`/api/promotions/${id}`, { method: 'DELETE' });
      const next = adminPromos.filter((p) => p.id !== id);
      setAdminPromos(next); setLocalPromotions(next);
      toast('Promotion removed');
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const createUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (!demoMode) {
        await apiRequest('/api/users', { method: 'POST', body: JSON.stringify(newUser) });
        await loadAdminData();
      } else {
        const created: User = { id: `usr-${Date.now()}`, name: newUser.name, email: newUser.email.toLowerCase(), role: newUser.role, status: 'ACTIVE', city: newUser.city, phone: newUser.phone, vendorId: null, totalOrders: 0, totalSpent: 0 };
        setUsers((p) => [created, ...p]);
        const raw = localStorage.getItem('aditya_decor_local_users');
        const list = raw ? JSON.parse(raw) : [];
        localStorage.setItem('aditya_decor_local_users', JSON.stringify([...list, { ...created, password: newUser.password }]));
      }
      toast(`Created ${newUser.role} account for ${newUser.email}`, 'success');
      setNewUser({ name: '', email: '', password: '', role: 'DESIGNER', city: '', phone: '' });
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const updateUserRoleOrStatus = async (id: string, patch: Partial<User>) => {
    try {
      if (!demoMode) await apiRequest(`/api/users/${id}`, { method: 'PATCH', body: JSON.stringify(patch) });
      setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, ...patch } : u)));
      toast('User updated', 'success');
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const updateOrder = async (id: string, patch: Partial<Order>) => {
    try {
      if (!demoMode) await apiRequest(`/api/orders/${id}`, { method: 'PATCH', body: JSON.stringify(patch) });
      setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, ...patch } : o)));
      toast('Order updated', 'success');
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const settleVendor = async (id: string) => {
    try {
      if (!demoMode) await apiRequest(`/api/vendors/${id}/settle`, { method: 'POST' });
      setVendors((prev) => prev.map((v) => (v.id === id ? { ...v, totalPayout: v.totalPayout + v.pendingPayout, pendingPayout: 0 } : v)));
      toast('Vendor payout settled!', 'success');
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const receivePo = async (id: string) => {
    try {
      if (!demoMode) { await apiRequest(`/api/vendors/purchase-orders/${id}/receive`, { method: 'POST' }); await loadAdminData(); }
      else {
        const po = pos.find((x) => x.id === id);
        if (!po) return;
        setPos((prev) => prev.map((x) => (x.id === id ? { ...x, status: 'RECEIVED' } : x)));
        adjustStock(po.productId, po.qty);
      }
      toast('PO received & stock incremented!', 'success');
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (!demoMode) await apiRequest('/api/store/settings', { method: 'PATCH', body: JSON.stringify(settingsDraft) });
      setLocalSettings(settingsDraft);
      toast('Store settings saved!', 'success');
    } catch (err: any) { toast(err.message, 'error'); }
  };

  return (
    <div className="grid min-h-screen bg-[#f4f2ee] lg:grid-cols-[252px_1fr]">
      <aside className="flex flex-col bg-[#111315] text-[#b9bec4] no-print">
        <div className="flex items-center gap-2.5 border-b border-white/10 p-5 text-white">
          <div className="grid h-9 w-9 place-items-center rounded-lg bg-[#1c1f22] font-display text-lg font-bold text-[#e4c192] border border-[#e4c192]/30">A</div>
          <div className="leading-tight">
            <strong className="block font-display text-lg">{settings.storeName}</strong>
            <span className="text-[10px] uppercase tracking-widest text-[#e4c192]">{isVendor ? 'Vendor Portal' : 'Admin Console'}</span>
          </div>
        </div>
        <nav className="flex-1 space-y-0.5 p-2.5 overflow-y-auto">
          {navItems.filter((n) => !n.adminOnly || isAdmin).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium transition cursor-pointer ${
                tab === id ? 'bg-[#1f2328] text-white border-l-2 border-[#b8864b]' : 'hover:bg-white/5 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="space-y-2 border-t border-white/10 p-3">
          <Link to="/" className="flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/5 py-2 text-xs font-semibold text-white hover:bg-white/10">
            <ExternalLink className="h-3.5 w-3.5" /> View Live Store
          </Link>
          <button onClick={logout} className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-red-900/30 py-2 text-xs font-semibold text-red-200 hover:bg-red-900/50 cursor-pointer">
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-[#e5dfd5] bg-white px-6 py-3.5 no-print">
          <div>
            <h1 className="font-display text-2xl font-bold capitalize">{tab.replace('-', ' ')}</h1>
            <p className="text-xs text-[#7a7f84]">
              {demoMode ? 'Browser Database Mode (connect MySQL API via VITE_API_URL for multi-device sync)' : 'Connected to live MySQL 8 database'}
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="rounded-full bg-[#f5ecdf] px-3 py-1 text-xs font-bold text-[#926632]">{user.name} ({user.role})</span>
            <button
              onClick={() => setEditingProd({ categoryId: 'home', status: 'ACTIVE', mrp: 380000, price: 325000, costPrice: 210000, stock: 5, lowStockThreshold: 2, image: '/assets/home-container.jpg' })}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#b8864b] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#926632] cursor-pointer"
            >
              <Plus className="h-4 w-4" /> Add Product
            </button>
          </div>
        </header>

        <main className="p-6 space-y-5">
          {tab === 'dashboard' && (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-xl border border-[#e5dfd5] bg-white p-5"><p className="text-[11px] font-bold uppercase tracking-wider text-[#7a7f84]">Total Revenue</p><p className="mt-1 font-display text-3xl font-bold">{formatMoney(totalRevenue, settings.currency)}</p><p className="text-xs font-semibold text-[#2e6b4f]">{orders.length} orders</p></div>
                <div className="rounded-xl border border-[#e5dfd5] bg-white p-5"><p className="text-[11px] font-bold uppercase tracking-wider text-[#7a7f84]">Active Orders</p><p className="mt-1 font-display text-3xl font-bold">{orders.filter((o) => !['DELIVERED', 'CANCELLED'].includes(o.status)).length}</p><p className="text-xs text-[#7a7f84]">{adminPromos.filter((p) => p.active).length} active promotions</p></div>
                <div className="rounded-xl border border-[#e5dfd5] bg-white p-5"><p className="text-[11px] font-bold uppercase tracking-wider text-[#7a7f84]">Stock Value</p><p className="mt-1 font-display text-3xl font-bold">{formatMoney(stockValue, settings.currency)}</p><p className="text-xs font-semibold text-amber-700">{lowStock.length} low-stock alerts</p></div>
                <div className="rounded-xl border border-[#e5dfd5] bg-white p-5"><p className="text-[11px] font-bold uppercase tracking-wider text-[#7a7f84]">Vendors / Users</p><p className="mt-1 font-display text-3xl font-bold">{vendors.length} / {users.length}</p><p className="text-xs text-[#7a7f84]">{quotes.filter((q) => q.status === 'NEW').length} new quotes</p></div>
              </div>
              <div className="grid gap-4 lg:grid-cols-[1.45fr_1fr]">
                <div className="rounded-xl border border-[#e5dfd5] bg-white p-5">
                  <h3 className="mb-4 text-sm font-bold">Monthly Sales Revenue</h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={revenueSeries}>
                        <XAxis dataKey="month" stroke="#7a7f84" fontSize={12} />
                        <YAxis stroke="#7a7f84" fontSize={11} />
                        <Tooltip formatter={(v: number) => formatMoney(v, settings.currency)} />
                        <Bar dataKey="value" fill="#b8864b" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                <div className="rounded-xl border border-[#e5dfd5] bg-white p-5">
                  <h3 className="mb-4 text-sm font-bold">Stock Mix by Space</h3>
                  <div className="h-52">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={catMix} dataKey="value" nameKey="name" innerRadius={52} outerRadius={80} paddingAngle={3}>
                          {catMix.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                        </Pie>
                        <Tooltip formatter={(v: number) => formatMoney(v, settings.currency)} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </>
          )}

          {tab === 'designer' && isAdmin && <PageDesignerEditor />}

          {tab === 'promotions' && isAdmin && (
            <div className="grid gap-4 lg:grid-cols-[1fr_1.3fr]">
              <form onSubmit={createPromotion} className="rounded-xl border border-[#e5dfd5] bg-white p-5 space-y-3 text-xs self-start">
                <h3 className="text-sm font-bold">Create Promotional Campaign</h3>
                <input required placeholder="Campaign Title *" value={newPromo.title} onChange={(e) => setNewPromo({ ...newPromo, title: e.target.value })} className="w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
                <input placeholder="Subtitle / Offer details" value={newPromo.subtitle} onChange={(e) => setNewPromo({ ...newPromo, subtitle: e.target.value })} className="w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
                <div className="grid grid-cols-2 gap-2">
                  <input type="number" min={0} max={80} placeholder="Discount %" value={newPromo.discountPercent} onChange={(e) => setNewPromo({ ...newPromo, discountPercent: Number(e.target.value) })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
                  <select value={newPromo.categoryScope} onChange={(e) => setNewPromo({ ...newPromo, categoryScope: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2">
                    <option value="all">All Categories</option>
                    {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input placeholder="Linked Coupon Code" value={newPromo.couponCode} onChange={(e) => setNewPromo({ ...newPromo, couponCode: e.target.value.toUpperCase() })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 uppercase" />
                  <input placeholder="Button Text" value={newPromo.ctaText} onChange={(e) => setNewPromo({ ...newPromo, ctaText: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
                </div>
                <input placeholder="Banner Image URL (/assets/mall-container.jpg)" value={newPromo.bannerImage} onChange={(e) => setNewPromo({ ...newPromo, bannerImage: e.target.value })} className="w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
                <button type="submit" className="w-full rounded-lg bg-[#b8864b] py-2.5 font-semibold text-white hover:bg-[#926632] cursor-pointer">Publish Promotion Banner</button>
              </form>
              <div className="space-y-3">
                {adminPromos.map((pr) => (
                  <div key={pr.id} className="flex flex-wrap items-center gap-4 rounded-xl border border-[#e5dfd5] bg-white p-4">
                    <img src={pr.bannerImage || '/assets/hero-container.jpg'} alt={pr.title} className="h-20 w-28 rounded-lg object-cover border border-[#e5dfd5]" />
                    <div className="flex-1 min-w-[180px] text-xs">
                      <div className="flex items-center gap-2"><strong className="text-sm">{pr.title}</strong><Badge value={pr.active ? 'ACTIVE' : 'DRAFT'} /></div>
                      <p className="text-[#7a7f84] mt-0.5">{pr.subtitle}</p>
                      <p className="mt-1 font-semibold text-[#926632]">{pr.discountPercent}% off • {pr.categoryScope} {pr.couponCode && `• Code: ${pr.couponCode}`}</p>
                    </div>
                    <div className="flex gap-1.5">
                      <button onClick={() => togglePromotion(pr)} className="rounded-lg border border-[#e5dfd5] px-3 py-1.5 text-xs font-semibold">{pr.active ? 'Pause' : 'Enable'}</button>
                      <button onClick={() => deletePromotion(pr.id)} className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-700"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'products' && (
            <div className="rounded-xl border border-[#e5dfd5] bg-white overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5dfd5] px-5 py-3.5">
                <h3 className="text-sm font-bold">Products ({adminProducts.length})</h3>
                <button onClick={() => exportCsv(adminProducts, [
                  { label: 'SKU', get: (p) => p.sku }, { label: 'Name', get: (p) => p.name },
                  { label: 'Category', get: (p) => p.categoryId }, { label: 'Price', get: (p) => p.price }, { label: 'Stock', get: (p) => p.stock }
                ], 'aditya-decor-products.csv')} className="inline-flex items-center gap-1.5 rounded-lg border border-[#e5dfd5] px-3 py-1.5 text-xs font-semibold hover:bg-[#f2eee7]">
                  <Download className="h-3.5 w-3.5" /> Export CSV
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#faf8f4] text-[10px] uppercase tracking-wider text-[#7a7f84]"><tr><th className="p-3">Product</th><th className="p-3">Category</th><th className="p-3">Price</th><th className="p-3">Margin</th><th className="p-3">Stock</th><th className="p-3">Status</th><th className="p-3">Actions</th></tr></thead>
                  <tbody className="divide-y divide-[#efeae1]">
                    {adminProducts.map((p) => {
                      const cost = Number(p.costPrice || 0);
                      const margin = p.price > 0 ? Math.round(((p.price - cost) / p.price) * 100) : 0;
                      return (
                        <tr key={p.id}>
                          <td className="p-3"><div className="flex items-center gap-2.5"><img src={p.image} alt={p.name} className="h-10 w-12 rounded object-cover border border-[#e5dfd5]" /><div><p className="font-bold">{p.name}</p><p className="text-[#7a7f84]">{p.sku} • {p.size}</p></div></div></td>
                          <td className="p-3">{p.categoryId}</td>
                          <td className="p-3 font-bold">{formatMoney(p.price, settings.currency)}</td>
                          <td className="p-3"><span className="rounded-full bg-emerald-50 px-2 py-0.5 font-bold text-emerald-700">{margin}%</span></td>
                          <td className="p-3 font-bold">{p.stock}</td>
                          <td className="p-3"><Badge value={p.status} /></td>
                          <td className="p-3"><div className="flex gap-1.5"><button onClick={() => setEditingProd(p)} className="rounded border border-[#e5dfd5] p-1.5"><Pencil className="h-3.5 w-3.5" /></button><button onClick={() => deleteProduct(p.id)} className="rounded border border-red-200 bg-red-50 p-1.5 text-red-700"><Trash2 className="h-3.5 w-3.5" /></button></div></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'pricing' && isAdmin && (
            <>
              <div className="rounded-xl border border-[#e5dfd5] bg-white p-5">
                <h3 className="mb-3 text-sm font-bold">Bulk Price Adjuster</h3>
                <div className="flex flex-wrap gap-2.5">
                  <select value={bulkScope} onChange={(e) => setBulkScope(e.target.value)} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 text-xs">
                    <option value="all">All Products</option>
                    {categories.map((c) => <option key={c.id} value={`cat:${c.id}`}>Category: {c.name}</option>)}
                    {vendors.map((v) => <option key={v.id} value={`vnd:${v.id}`}>Vendor: {v.name}</option>)}
                  </select>
                  <select value={bulkType} onChange={(e) => setBulkType(e.target.value as 'pct' | 'flat')} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 text-xs"><option value="pct">Adjust by %</option><option value="flat">Flat Amount</option></select>
                  <input type="number" value={bulkVal} onChange={(e) => setBulkVal(e.target.value)} placeholder="e.g. -5 or 10" className="w-36 rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 text-xs" />
                  <button onClick={applyBulkPrice} className="rounded-lg bg-[#b8864b] px-4 py-2 text-xs font-semibold text-white cursor-pointer">Apply Bulk Price</button>
                </div>
              </div>
              <div className="rounded-xl border border-[#e5dfd5] bg-white overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#faf8f4] text-[10px] uppercase tracking-wider text-[#7a7f84]"><tr><th className="p-3">Product</th><th className="p-3">MRP</th><th className="p-3">Base Price</th><th className="p-3">Cost</th><th className="p-3">Effective Price</th><th className="p-3">Profit</th></tr></thead>
                  <tbody className="divide-y divide-[#efeae1]">
                    {adminProducts.map((p) => {
                      const eff = getEffectivePrice(p, categories, settings);
                      return (
                        <tr key={p.id}>
                          <td className="p-3 font-bold">{p.name}</td><td className="p-3">{formatMoney(p.mrp, settings.currency)}</td>
                          <td className="p-3">{formatMoney(p.price, settings.currency)}</td><td className="p-3">{formatMoney(p.costPrice || 0, settings.currency)}</td>
                          <td className="p-3 font-bold">{formatMoney(eff.finalPrice, settings.currency)}</td>
                          <td className="p-3"><span className="rounded-full bg-emerald-50 px-2 py-0.5 font-bold text-emerald-700">{formatMoney(eff.finalPrice - Number(p.costPrice || 0), settings.currency)}</span></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {tab === 'discounts' && isAdmin && (
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-xl border border-[#e5dfd5] bg-white p-5 space-y-4">
                <h3 className="text-sm font-bold">Storewide Flash Sale (%)</h3>
                <div className="flex items-center gap-3">
                  <input type="range" min={0} max={40} value={settingsDraft.globalDiscountPercent} onChange={(e) => setSettingsDraft({ ...settingsDraft, globalDiscountPercent: Number(e.target.value) })} className="flex-1" />
                  <strong className="text-lg">{settingsDraft.globalDiscountPercent}%</strong>
                  <button onClick={saveSettings} className="rounded-lg bg-[#b8864b] px-3 py-1.5 text-xs font-semibold text-white">Save</button>
                </div>
                <form onSubmit={createCoupon} className="border-t border-[#e5dfd5] pt-4 space-y-2.5 text-xs">
                  <h4 className="font-bold uppercase tracking-wider text-[#7a7f84]">Create Promo Coupon</h4>
                  <div className="grid grid-cols-2 gap-2">
                    <input required value={newCoupon.code} onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })} placeholder="CODE" className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 uppercase" />
                    <select value={newCoupon.categoryScope} onChange={(e) => setNewCoupon({ ...newCoupon, categoryScope: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2">
                      <option value="all">All Categories</option>
                      {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <select value={newCoupon.type} onChange={(e) => setNewCoupon({ ...newCoupon, type: e.target.value as 'PERCENT' | 'FIXED' })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-2 py-2"><option value="PERCENT">Percent %</option><option value="FIXED">Fixed</option></select>
                    <input type="number" value={newCoupon.value} onChange={(e) => setNewCoupon({ ...newCoupon, value: Number(e.target.value) })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" placeholder="Value" />
                    <input type="number" value={newCoupon.minOrder} onChange={(e) => setNewCoupon({ ...newCoupon, minOrder: Number(e.target.value) })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" placeholder="Min order" />
                  </div>
                  <button type="submit" className="w-full rounded-lg bg-[#141618] py-2 font-semibold text-white">Add Coupon</button>
                </form>
              </div>
              <div className="rounded-xl border border-[#e5dfd5] bg-white p-5 space-y-2">
                <h3 className="text-sm font-bold mb-3">Coupons ({adminCoupons.length})</h3>
                {adminCoupons.map((c) => (
                  <div key={c.id} className="flex items-center justify-between rounded-xl border border-[#e5dfd5] bg-[#faf8f4] p-3 text-xs">
                    <div><strong className="text-[#926632]">{c.code}</strong> • {c.type === 'PERCENT' ? `${c.value}%` : formatMoney(c.value, settings.currency)} off ({c.categoryScope})</div>
                    <Badge value={c.active ? 'ACTIVE' : 'DRAFT'} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'inventory' && (
            <div className="rounded-xl border border-[#e5dfd5] bg-white overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#faf8f4] text-[10px] uppercase tracking-wider text-[#7a7f84]"><tr><th className="p-3">Product</th><th className="p-3">SKU</th><th className="p-3">Stock</th><th className="p-3">Status</th><th className="p-3">Adjust</th></tr></thead>
                <tbody className="divide-y divide-[#efeae1]">
                  {adminProducts.map((p) => (
                    <tr key={p.id}>
                      <td className="p-3 font-bold">{p.name}</td><td className="p-3">{p.sku}</td><td className="p-3 text-sm font-bold">{p.stock}</td>
                      <td className="p-3"><Badge value={p.stock <= 0 ? 'CANCELLED' : p.stock <= p.lowStockThreshold ? 'PENDING' : 'ACTIVE'} /></td>
                      <td className="p-3 flex gap-1.5">
                        <button onClick={() => adjustStock(p.id, -1)} className="rounded border border-[#e5dfd5] px-2.5 py-1 font-bold">−1</button>
                        <button onClick={() => adjustStock(p.id, 1)} className="rounded border border-[#e5dfd5] px-2.5 py-1 font-bold">+1</button>
                        <button onClick={() => adjustStock(p.id, 5)} className="rounded bg-emerald-50 border border-emerald-200 px-2.5 py-1 font-bold text-emerald-700">+5</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'categories' && isAdmin && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {categories.map((c) => (
                <div key={c.id} className="overflow-hidden rounded-xl border border-[#e5dfd5] bg-white">
                  <img src={c.image} alt={c.name} className="h-32 w-full object-cover" />
                  <div className="p-4"><div className="flex justify-between"><strong>{c.name}</strong><Badge value={c.active ? 'ACTIVE' : 'DRAFT'} /></div><p className="mt-1 text-xs text-[#7a7f84]">{c.description}</p><p className="mt-2 text-xs font-semibold text-[#926632]">Category Sale: {c.discountPercent}%</p></div>
                </div>
              ))}
            </div>
          )}

          {tab === 'orders' && (
            <div className="rounded-xl border border-[#e5dfd5] bg-white overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#faf8f4] text-[10px] uppercase tracking-wider text-[#7a7f84]"><tr><th className="p-3">Order</th><th className="p-3">Customer</th><th className="p-3">Total</th><th className="p-3">Payment</th><th className="p-3">Status</th><th className="p-3">Invoice</th></tr></thead>
                <tbody className="divide-y divide-[#efeae1]">
                  {orders.map((o) => (
                    <tr key={o.id}>
                      <td className="p-3"><strong>{o.orderNumber}</strong><div className="text-[#7a7f84]">{formatDate(o.createdAt)}</div></td>
                      <td className="p-3"><strong>{o.customerName}</strong><div className="text-[#7a7f84]">{o.customerEmail}</div></td>
                      <td className="p-3 font-bold">{formatMoney(o.total, settings.currency)}</td>
                      <td className="p-3"><select value={o.paymentStatus} onChange={(e) => updateOrder(o.id, { paymentStatus: e.target.value as Order['paymentStatus'] })} className="rounded border border-[#e5dfd5] bg-[#faf8f4] px-2 py-1 text-xs">{['PENDING', 'PARTIAL', 'PAID', 'REFUNDED'].map((s) => <option key={s}>{s}</option>)}</select></td>
                      <td className="p-3"><select value={o.status} onChange={(e) => updateOrder(o.id, { status: e.target.value as Order['status'] })} className="rounded border border-[#e5dfd5] bg-[#faf8f4] px-2 py-1 text-xs">{['PENDING', 'CONFIRMED', 'MANUFACTURING', 'SHIPPED', 'DELIVERED', 'CANCELLED'].map((s) => <option key={s}>{s}</option>)}</select></td>
                      <td className="p-3"><button onClick={() => setInvoiceOrder(o)} className="inline-flex items-center gap-1 rounded border border-[#e5dfd5] px-2.5 py-1 font-semibold hover:bg-[#f2eee7]"><Printer className="h-3.5 w-3.5" /> Invoice</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'quotes' && isAdmin && (
            <div className="rounded-xl border border-[#e5dfd5] bg-white overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#faf8f4] text-[10px] uppercase tracking-wider text-[#7a7f84]"><tr><th className="p-3">Quote</th><th className="p-3">Client</th><th className="p-3">Space / Size</th><th className="p-3">Budget</th><th className="p-3">Quoted</th><th className="p-3">Status</th></tr></thead>
                <tbody className="divide-y divide-[#efeae1]">
                  {quotes.map((q) => (
                    <tr key={q.id}><td className="p-3 font-bold">{q.quoteNumber}</td><td className="p-3"><strong>{q.name}</strong><div className="text-[#7a7f84]">{q.email}</div></td><td className="p-3">{q.spaceType} • {q.size}<div className="text-[#7a7f84]">{q.message}</div></td><td className="p-3">{q.budget}</td><td className="p-3 font-bold">{q.quotedAmount ? formatMoney(q.quotedAmount, settings.currency) : '—'}</td><td className="p-3"><Badge value={q.status} /></td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'vendors' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#e5dfd5] bg-white overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#faf8f4] text-[10px] uppercase tracking-wider text-[#7a7f84]"><tr><th className="p-3">Vendor</th><th className="p-3">Specialty</th><th className="p-3">Comm %</th><th className="p-3">Paid</th><th className="p-3">Pending</th><th className="p-3">Status</th><th className="p-3">Action</th></tr></thead>
                  <tbody className="divide-y divide-[#efeae1]">
                    {vendors.map((v) => (
                      <tr key={v.id}><td className="p-3"><strong>{v.name}</strong><div className="text-[#7a7f84]">{v.city}</div></td><td className="p-3">{v.specialty}</td><td className="p-3">{v.commissionPercent}%</td><td className="p-3">{formatMoney(v.totalPayout, settings.currency)}</td><td className="p-3 font-bold">{formatMoney(v.pendingPayout, settings.currency)}</td><td className="p-3"><Badge value={v.status} /></td><td className="p-3">{isAdmin && v.pendingPayout > 0 && <button onClick={() => settleVendor(v.id)} className="rounded bg-emerald-50 border border-emerald-200 px-2.5 py-1 font-bold text-emerald-700">Settle Payout</button>}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="rounded-xl border border-[#e5dfd5] bg-white overflow-x-auto">
                <div className="border-b border-[#e5dfd5] px-5 py-3 text-sm font-bold">Purchase Orders ({pos.length})</div>
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#faf8f4] text-[10px] uppercase tracking-wider text-[#7a7f84]"><tr><th className="p-3">PO #</th><th className="p-3">Vendor</th><th className="p-3">Product</th><th className="p-3">Qty</th><th className="p-3">Status</th><th className="p-3">Action</th></tr></thead>
                  <tbody className="divide-y divide-[#efeae1]">
                    {pos.map((po) => (
                      <tr key={po.id}><td className="p-3 font-bold">{po.poNumber}</td><td className="p-3">{po.vendor?.name || po.vendorId}</td><td className="p-3">{po.product?.name || po.productId}</td><td className="p-3">{po.qty}</td><td className="p-3"><Badge value={po.status} /></td><td className="p-3">{po.status !== 'RECEIVED' && <button onClick={() => receivePo(po.id)} className="rounded bg-emerald-50 border border-emerald-200 px-2.5 py-1 font-bold text-emerald-700">Mark Received (+Stock)</button>}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'users' && isAdmin && (
            <div className="space-y-4">
              <form onSubmit={createUser} className="rounded-xl border border-[#e5dfd5] bg-white p-5 space-y-3 text-xs">
                <h3 className="text-sm font-bold">Create User / Assign Role (Admin, Website Designer, Vendor, Customer)</h3>
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                  <input required placeholder="Full Name *" value={newUser.name} onChange={(e) => setNewUser({ ...newUser, name: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
                  <input required type="email" placeholder="Email *" value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
                  <input required type="password" minLength={6} placeholder="Password (6+)" value={newUser.password} onChange={(e) => setNewUser({ ...newUser, password: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
                  <select value={newUser.role} onChange={(e) => setNewUser({ ...newUser, role: e.target.value as UserRole })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 font-semibold">
                    <option value="DESIGNER">Website Designer</option>
                    <option value="VENDOR">Vendor</option>
                    <option value="ADMIN">Admin</option>
                    <option value="CUSTOMER">Customer</option>
                  </select>
                  <button type="submit" className="rounded-lg bg-[#b8864b] px-4 py-2 font-semibold text-white cursor-pointer">+ Add User</button>
                </div>
              </form>
              <div className="rounded-xl border border-[#e5dfd5] bg-white overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#faf8f4] text-[10px] uppercase tracking-wider text-[#7a7f84]"><tr><th className="p-3">User</th><th className="p-3">Role</th><th className="p-3">City</th><th className="p-3">Orders</th><th className="p-3">Status</th></tr></thead>
                  <tbody className="divide-y divide-[#efeae1]">
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td className="p-3"><strong>{u.name}</strong><div className="text-[#7a7f84]">{u.email}</div></td>
                        <td className="p-3">
                          <select value={u.role} disabled={u.id === user.id} onChange={(e) => updateUserRoleOrStatus(u.id, { role: e.target.value as UserRole })} className="rounded border border-[#e5dfd5] bg-[#faf8f4] px-2 py-1 text-xs font-semibold">
                            <option value="ADMIN">ADMIN</option><option value="DESIGNER">DESIGNER</option><option value="VENDOR">VENDOR</option><option value="CUSTOMER">CUSTOMER</option>
                          </select>
                        </td>
                        <td className="p-3">{u.city || '—'}</td>
                        <td className="p-3">{u.totalOrders || 0} ({formatMoney(u.totalSpent || 0, settings.currency)})</td>
                        <td className="p-3">
                          <select value={u.status} disabled={u.id === user.id} onChange={(e) => updateUserRoleOrStatus(u.id, { status: e.target.value as User['status'] })} className="rounded border border-[#e5dfd5] bg-[#faf8f4] px-2 py-1 text-xs">
                            <option value="ACTIVE">ACTIVE</option><option value="VIP">VIP</option><option value="BLOCKED">BLOCKED</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'reviews' && isAdmin && (
            <div className="rounded-xl border border-[#e5dfd5] bg-white overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#faf8f4] text-[10px] uppercase tracking-wider text-[#7a7f84]"><tr><th className="p-3">Author</th><th className="p-3">Rating</th><th className="p-3">Comment</th><th className="p-3">Status</th><th className="p-3">Action</th></tr></thead>
                <tbody className="divide-y divide-[#efeae1]">
                  {adminReviews.map((r) => (
                    <tr key={r.id}>
                      <td className="p-3 font-bold">{r.author}</td><td className="p-3 text-amber-500">{'★'.repeat(r.rating)}</td><td className="p-3 max-w-md">{r.comment}</td><td className="p-3"><Badge value={r.status} /></td>
                      <td className="p-3"><button onClick={async () => {
                        const nextSt = r.status === 'APPROVED' ? 'HIDDEN' : 'APPROVED';
                        if (!demoMode) await apiRequest(`/api/reviews/${r.id}`, { method: 'PATCH', body: JSON.stringify({ status: nextSt }) });
                        setAdminReviews((p) => p.map((x) => (x.id === r.id ? { ...x, status: nextSt } : x)));
                        setLocalReviews((p) => p.map((x) => (x.id === r.id ? { ...x, status: nextSt } : x)));
                      }} className="rounded border border-[#e5dfd5] px-2.5 py-1 font-semibold">{r.status === 'APPROVED' ? 'Hide' : 'Approve'}</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'settings' && isAdmin && (
            <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
              <form onSubmit={saveSettings} className="rounded-xl border border-[#e5dfd5] bg-white p-5 space-y-3 text-xs">
                <h3 className="text-sm font-bold">Store Settings</h3>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block"><span className="font-bold text-[#7a7f84]">Store Name</span><input value={settingsDraft.storeName} onChange={(e) => setSettingsDraft({ ...settingsDraft, storeName: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
                  <label className="block"><span className="font-bold text-[#7a7f84]">GST / Tax (%)</span><input type="number" value={settingsDraft.taxRate} onChange={(e) => setSettingsDraft({ ...settingsDraft, taxRate: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block"><span className="font-bold text-[#7a7f84]">Shipping Fee</span><input type="number" value={settingsDraft.shippingFee} onChange={(e) => setSettingsDraft({ ...settingsDraft, shippingFee: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
                  <label className="block"><span className="font-bold text-[#7a7f84]">Free Ship Above</span><input type="number" value={settingsDraft.freeShippingThreshold} onChange={(e) => setSettingsDraft({ ...settingsDraft, freeShippingThreshold: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
                </div>
                <label className="block"><span className="font-bold text-[#7a7f84]">Store Status</span>
                  <select value={settingsDraft.storeStatus} onChange={(e) => setSettingsDraft({ ...settingsDraft, storeStatus: e.target.value as 'open' | 'paused' })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2">
                    <option value="open">Open (Accepting Orders)</option><option value="paused">Paused (Maintenance Mode)</option>
                  </select>
                </label>
                <div className="flex gap-2">
                  <button type="submit" className="rounded-lg bg-[#b8864b] px-5 py-2 font-semibold text-white">Save Settings</button>
                  {demoMode && <button type="button" onClick={resetDemoDatabase} className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 font-semibold text-red-700">Reset Demo Data</button>}
                </div>
              </form>
              <div className="rounded-xl border border-[#e5dfd5] bg-white p-5">
                <h3 className="mb-3 text-sm font-bold">Audit Log ({auditLogs.length})</h3>
                <div className="max-h-72 space-y-2 overflow-y-auto text-xs">
                  {auditLogs.map((l) => (
                    <div key={l.id} className="border-b border-[#efeae1] pb-2"><strong>{l.actor}</strong>: {l.action}<div className="text-[11px] text-[#7a7f84]">{formatDate(l.createdAt)} • {l.category}</div></div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Product Editor Modal */}
      {editingProd && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4">
          <form onSubmit={saveProduct} className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl space-y-3 text-xs">
            <h3 className="font-display text-2xl font-bold">{editingProd.id ? 'Edit Product' : 'New Decoration Container'}</h3>
            <div className="grid grid-cols-2 gap-3">
              <input required placeholder="Product Name *" value={editingProd.name || ''} onChange={(e) => setEditingProd({ ...editingProd, name: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
              <input required placeholder="SKU *" value={editingProd.sku || ''} onChange={(e) => setEditingProd({ ...editingProd, sku: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <input type="number" placeholder="MRP" value={editingProd.mrp ?? 0} onChange={(e) => setEditingProd({ ...editingProd, mrp: Number(e.target.value) })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
              <input type="number" required placeholder="Price *" value={editingProd.price ?? 0} onChange={(e) => setEditingProd({ ...editingProd, price: Number(e.target.value) })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
              <input type="number" placeholder="Cost Price" value={editingProd.costPrice ?? 0} onChange={(e) => setEditingProd({ ...editingProd, costPrice: Number(e.target.value) })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <select value={editingProd.categoryId || 'home'} onChange={(e) => setEditingProd({ ...editingProd, categoryId: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2">
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <input type="number" placeholder="Stock" value={editingProd.stock ?? 0} onChange={(e) => setEditingProd({ ...editingProd, stock: Number(e.target.value) })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
              <select value={editingProd.status || 'ACTIVE'} onChange={(e) => setEditingProd({ ...editingProd, status: e.target.value as Product['status'] })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2"><option value="ACTIVE">ACTIVE</option><option value="DRAFT">DRAFT</option></select>
            </div>
            <div className="flex gap-2">
              <input placeholder="Image URL (/assets/home-container.jpg)" value={editingProd.image || ''} onChange={(e) => setEditingProd({ ...editingProd, image: e.target.value })} className="flex-1 rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
              <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#e5dfd5] px-3 py-2 font-semibold hover:bg-[#f2eee7]"><Upload className="h-3.5 w-3.5" /> Upload<input type="file" accept="image/*" hidden onChange={handleProductFile} /></label>
            </div>
            <textarea rows={3} placeholder="Description" value={editingProd.description || ''} onChange={(e) => setEditingProd({ ...editingProd, description: e.target.value })} className="w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingProd(null)} className="rounded-lg border border-[#e5dfd5] px-4 py-2 font-semibold">Cancel</button>
              <button type="submit" className="rounded-lg bg-[#b8864b] px-4 py-2 font-semibold text-white">Save Product</button>
            </div>
          </form>
        </div>
      )}

      {invoiceOrder && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-7 shadow-2xl">
            <div className="flex justify-between border-b-2 border-[#141618] pb-4">
              <div><h2 className="font-display text-2xl font-bold">{settings.storeName}</h2><p className="text-xs text-[#7a7f84]">{settings.address}</p></div>
              <div className="text-right text-xs"><strong>TAX INVOICE</strong><p>{invoiceOrder.orderNumber}</p><p>{formatDate(invoiceOrder.createdAt)}</p></div>
            </div>
            <div className="my-4 text-xs"><strong>Billed to:</strong> {invoiceOrder.customerName} • {invoiceOrder.shippingAddress}</div>
            <table className="w-full text-xs">
              <thead><tr className="border-b border-[#e5dfd5] text-left"><th className="py-2">Item</th><th className="py-2">Qty</th><th className="py-2 text-right">Amount</th></tr></thead>
              <tbody>{invoiceOrder.items.map((it, i) => <tr key={i} className="border-b border-[#efeae1]"><td className="py-2">{it.name} ({it.color})</td><td className="py-2">{it.qty}</td><td className="py-2 text-right">{formatMoney(it.unitPrice * it.qty, settings.currency)}</td></tr>)}</tbody>
            </table>
            <div className="mt-4 ml-auto max-w-xs space-y-1 text-xs">
              <div className="flex justify-between"><span>Subtotal</span><span>{formatMoney(invoiceOrder.subtotal, settings.currency)}</span></div>
              <div className="flex justify-between"><span>Discount</span><span>−{formatMoney(invoiceOrder.discount, settings.currency)}</span></div>
              <div className="flex justify-between"><span>Tax</span><span>{formatMoney(invoiceOrder.tax, settings.currency)}</span></div>
              <div className="flex justify-between border-t border-[#141618] pt-2 text-sm font-bold"><span>Total</span><span>{formatMoney(invoiceOrder.total, settings.currency)}</span></div>
            </div>
            <div className="mt-6 flex justify-end gap-2 no-print">
              <button onClick={() => setInvoiceOrder(null)} className="rounded-lg border border-[#e5dfd5] px-4 py-2 text-xs font-semibold">Close</button>
              <button onClick={() => window.print()} className="rounded-lg bg-[#141618] px-4 py-2 text-xs font-semibold text-white">Print Invoice</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
