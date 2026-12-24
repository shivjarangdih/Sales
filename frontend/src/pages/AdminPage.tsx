import { useEffect, useState, useCallback, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Package, DollarSign, Percent, Boxes, ClipboardList,
  Building2, Users, Settings, LogOut, Plus, Trash2, Pencil, Printer,
  Download, ExternalLink, Palette, Mail, FileCheck2, Search, KeyRound,
  CheckCircle2, XCircle, Send, Upload, RefreshCw
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiRequest } from '../lib/api';
import { exportCsv, formatDate, formatMoney, getEffectivePrice } from '../lib/format';
import { DEMO_LOGS } from '../lib/demoData';
import type {
  AuditLog, ContactQuery, Coupon, Order, Product, User, UserRole, Vendor, VendorQuote
} from '../types';
import PageDesignerEditor from '../components/PageDesignerEditor';

type TabId =
  | 'dashboard' | 'products' | 'pricing' | 'discounts' | 'vendor-quotes'
  | 'contacts' | 'orders' | 'vendors' | 'users' | 'designer' | 'inventory'
  | 'settings' | 'my-profile';

const STATUS_CLS: Record<string, string> = {
  ACTIVE: 'bg-emerald-50 text-emerald-700', DELIVERED: 'bg-emerald-50 text-emerald-700', PAID: 'bg-emerald-50 text-emerald-700',
  APPROVED: 'bg-emerald-50 text-emerald-700', RESOLVED: 'bg-emerald-50 text-emerald-700', VIP: 'bg-amber-50 text-amber-800',
  SHIPPED: 'bg-blue-50 text-blue-700', MANUFACTURING: 'bg-blue-50 text-blue-700', CONFIRMED: 'bg-blue-50 text-blue-700',
  IN_PROGRESS: 'bg-blue-50 text-blue-700',
  PENDING: 'bg-amber-50 text-amber-700', PARTIAL: 'bg-amber-50 text-amber-700', NEW: 'bg-amber-50 text-amber-700', PAUSED: 'bg-amber-50 text-amber-700',
  CANCELLED: 'bg-red-50 text-red-700', BLOCKED: 'bg-red-50 text-red-700', DENIED: 'bg-red-50 text-red-700', REFUNDED: 'bg-red-50 text-red-700',
  DRAFT: 'bg-stone-100 text-stone-600'
};

const Badge = ({ value }: { value: string }) => (
  <span className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${STATUS_CLS[value] || 'bg-stone-100 text-stone-600'}`}>
    {value.replace('_', ' ')}
  </span>
);

export default function AdminPage({ defaultMode = 'admin' }: { defaultMode?: 'admin' | 'vendor' }) {
  const {
    user, demoMode, settings, categories, products, coupons, demoOrders,
    vendors: storeVendors, contacts: storeContacts, vendorQuotes: storeVendorQuotes, localUsers,
    login, logout, toast, setLocalProducts, setLocalSettings, setLocalCoupons,
    setLocalVendors, setLocalContacts, setLocalVendorQuotes, setLocalUsers, setLocalOrders, resetDemoDatabase
  } = useStore();
  const navigate = useNavigate();

  const [tab, setTab] = useState<TabId>('dashboard');
  const [loginEmail, setLoginEmail] = useState(defaultMode === 'vendor' ? 'vendor@adityadecor.in' : 'admin@adityadecor.in');
  const [loginPass, setLoginPass] = useState(defaultMode === 'vendor' ? 'vendor123' : 'admin123');
  const [loginBusy, setLoginBusy] = useState(false);

  // Live API-backed lists (synced directly to StoreContext in Browser DB Mode!)
  const [apiProducts, setApiProducts] = useState<Product[]>(products);
  const [apiOrders, setApiOrders] = useState<Order[]>(demoOrders);
  const [apiVendors, setApiVendors] = useState<Vendor[]>(storeVendors);
  const [apiUsers, setApiUsers] = useState<Array<User & { password?: string }>>(localUsers);
  const [apiCoupons, setApiCoupons] = useState<Coupon[]>(coupons);
  const [apiContacts, setApiContacts] = useState<ContactQuery[]>(storeContacts);
  const [apiVendorQuotes, setApiVendorQuotes] = useState<VendorQuote[]>(storeVendorQuotes);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(DEMO_LOGS);

  const isAdmin = user?.role === 'ADMIN';
  const isVendor = user?.role === 'VENDOR';

  const activeProducts = useMemo(() => {
    const base = demoMode ? products : apiProducts;
    return isVendor ? base.filter((p) => p.vendorId === user?.vendorId) : base;
  }, [demoMode, products, apiProducts, isVendor, user]);

  const activeOrders = useMemo(() => {
    const base = demoMode ? demoOrders : apiOrders;
    if (!isVendor) return base;
    const myIds = new Set(activeProducts.map((p) => p.id));
    return base.filter((o) => o.items.some((i) => myIds.has(i.productId)));
  }, [demoMode, demoOrders, apiOrders, isVendor, activeProducts]);

  const activeVendors = demoMode ? storeVendors : apiVendors;
  const activeUsers = demoMode ? localUsers : apiUsers;
  const activeCoupons = demoMode ? coupons : apiCoupons;
  const activeContacts = demoMode ? storeContacts : apiContacts;
  const activeVendorQuotes = useMemo(() => {
    const base = demoMode ? storeVendorQuotes : apiVendorQuotes;
    return isVendor ? base.filter((q) => q.vendorId === user?.vendorId) : base;
  }, [demoMode, storeVendorQuotes, apiVendorQuotes, isVendor, user]);

  // Search & filter states
  const [userSearch, setUserSearch] = useState('');
  const [userFilter, setUserFilter] = useState<'all' | 'employees' | 'customers'>('all');
  const [contactSearch, setContactSearch] = useState('');
  const [prodSearch, setProdSearch] = useState('');

  // Modals
  const [editingProd, setEditingProd] = useState<Partial<Product> | null>(null);
  const [editingVendor, setEditingVendor] = useState<Partial<Vendor> | null>(null);
  const [editingCreds, setEditingCreds] = useState<{ id: string; name: string; email: string; password: string; role: UserRole; status: User['status']; vendorId: string | null } | null>(null);
  const [approveModal, setApproveModal] = useState<{ quote: VendorQuote; qty: number; sellingPrice: number; adminNote: string } | null>(null);
  const [denyModal, setDenyModal] = useState<{ quote: VendorQuote; adminNote: string } | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);

  // Forms
  const [newUser, setNewUser] = useState({ name: '', email: '', password: '', role: 'DESIGNER' as UserRole, city: '', phone: '', vendorId: '' });
  const [newCoupon, setNewCoupon] = useState({ code: '', type: 'PERCENT' as 'PERCENT' | 'FIXED', value: 10, minOrder: 50000, categoryScope: 'all' });
  const [bulkScope, setBulkScope] = useState('all');
  const [bulkType, setBulkType] = useState<'pct' | 'flat'>('pct');
  const [bulkVal, setBulkVal] = useState('');
  const [vqForm, setVqForm] = useState({ productId: '', productName: '', categoryId: 'home', size: '20 ft', unitPrice: 240000, proposedQty: 5, image: '/assets/home-container.jpg', description: '', notes: '' });
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [settingsDraft, setSettingsDraft] = useState(settings);

  useEffect(() => { setSettingsDraft(settings); }, [settings]);

  const loadApiData = useCallback(async () => {
    if (demoMode || !user || (user.role !== 'ADMIN' && user.role !== 'VENDOR')) return;
    try {
      const [prods, ords, vnds, vqs] = await Promise.all([
        apiRequest<Product[]>('/api/products'),
        apiRequest<Order[]>('/api/orders'),
        apiRequest<Vendor[]>('/api/vendors'),
        apiRequest<VendorQuote[]>('/api/vendor-quotes')
      ]);
      setApiProducts(prods); setApiOrders(ords); setApiVendors(vnds); setApiVendorQuotes(vqs);
      if (user.role === 'ADMIN') {
        const [uList, cList, ctList, ov] = await Promise.all([
          apiRequest<User[]>('/api/users'),
          apiRequest<Coupon[]>('/api/coupons'),
          apiRequest<ContactQuery[]>('/api/contacts'),
          apiRequest<{ auditLogs: AuditLog[] }>('/api/analytics/overview')
        ]);
        setApiUsers(uList); setApiCoupons(cList); setApiContacts(ctList); setAuditLogs(ov.auditLogs || []);
      }
    } catch (err: any) {
      toast(err.message || 'Sync error', 'error');
    }
  }, [demoMode, user, toast]);

  useEffect(() => {
    loadApiData();
    if (!demoMode && user) {
      const id = setInterval(loadApiData, 8000);
      return () => clearInterval(id);
    }
  }, [loadApiData, demoMode, user]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginBusy(true);
    try {
      const u = await login(loginEmail, loginPass);
      if (u.role === 'DESIGNER') { navigate('/designer'); return; }
      if (u.role !== 'ADMIN' && u.role !== 'VENDOR') {
        logout();
        toast('Admin, Designer, or Vendor account required.', 'error');
        return;
      }
      toast(`Welcome, ${u.name}!`, 'success');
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
              <p className="text-[11px] uppercase tracking-widest text-[#7a7f84]">{defaultMode === 'vendor' ? 'Vendor Portal' : 'Private Admin Console'}</p>
            </div>
          </div>
          <h1 className="font-display text-3xl font-bold">{defaultMode === 'vendor' ? 'Vendor Sign In' : 'Admin Sign In'}</h1>
          <form onSubmit={handleLogin} className="mt-5 space-y-3">
            <input required type="email" value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} placeholder="Email" className="w-full rounded-xl border border-[#e5dfd5] bg-[#faf8f4] px-3.5 py-2.5 text-sm outline-none focus:border-[#b8864b]" />
            <input required type="password" value={loginPass} onChange={(e) => setLoginPass(e.target.value)} placeholder="Password" className="w-full rounded-xl border border-[#e5dfd5] bg-[#faf8f4] px-3.5 py-2.5 text-sm outline-none focus:border-[#b8864b]" />
            <button disabled={loginBusy} type="submit" className="w-full rounded-xl bg-[#141618] py-2.5 text-sm font-semibold text-white hover:bg-[#926632] cursor-pointer">
              {loginBusy ? 'Signing in...' : 'Enter Portal'}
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

  const pendingVendorQuotes = activeVendorQuotes.filter((q) => q.status === 'PENDING');
  const openContacts = activeContacts.filter((c) => c.status !== 'RESOLVED');

  const navItems: Array<{ id: TabId; label: string; icon: typeof LayoutDashboard; adminOnly?: boolean; vendorOnly?: boolean; badge?: number }> = [
    { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
    { id: 'products', label: isVendor ? 'My Products' : 'Products & Pricing', icon: Package },
    { id: 'vendor-quotes', label: isVendor ? 'Send / My Quotes' : 'Vendor Quotes', icon: FileCheck2, badge: pendingVendorQuotes.length },
    { id: 'contacts', label: 'Contact Queries', icon: Mail, adminOnly: true, badge: openContacts.length },
    { id: 'users', label: 'Employees & Users', icon: Users, adminOnly: true },
    { id: 'vendors', label: 'Vendors', icon: Building2, adminOnly: true },
    { id: 'discounts', label: 'Discounts & Coupons', icon: Percent, adminOnly: true },
    { id: 'pricing', label: 'Bulk Price Editor', icon: DollarSign, adminOnly: true },
    { id: 'inventory', label: 'Inventory', icon: Boxes },
    { id: 'orders', label: 'Orders & Invoices', icon: ClipboardList },
    { id: 'designer', label: 'Edit Page Content', icon: Palette, adminOnly: true },
    { id: 'settings', label: 'Settings & Logs', icon: Settings, adminOnly: true },
    { id: 'my-profile', label: 'My Credentials', icon: KeyRound, vendorOnly: true }
  ];

  /* ===== Actions ===== */
  const saveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProd?.name || !editingProd?.sku) return toast('Name & SKU required.', 'error');
    const payload = {
      sku: editingProd.sku.trim(), name: editingProd.name.trim(), categoryId: editingProd.categoryId || 'home',
      vendorId: isVendor ? user.vendorId : (editingProd.vendorId || activeVendors[0]?.id || null),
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
        await loadApiData();
      } else {
        const next: Product = { ...(editingProd as Product), ...payload, id: editingProd.id || `prd-${Date.now()}`, rating: editingProd.rating || 4.8, reviewsCount: editingProd.reviewsCount || 0 };
        setLocalProducts((prev) => editingProd.id ? prev.map((p) => (p.id === next.id ? next : p)) : [next, ...prev]);
      }
      toast('Product saved & synced in real time!', 'success');
      setEditingProd(null);
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const inlinePriceUpdate = async (id: string, field: 'mrp' | 'price' | 'costPrice', value: number) => {
    try {
      if (!demoMode) await apiRequest(`/api/products/${id}`, { method: 'PATCH', body: JSON.stringify({ [field]: value }) });
      else setLocalProducts((prev) => prev.map((p) => (p.id === id ? { ...p, [field]: Math.max(0, value) } : p)));
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const deleteProduct = async (id: string) => {
    if (!confirm('Remove this product?')) return;
    try {
      if (!demoMode) { await apiRequest(`/api/products/${id}`, { method: 'DELETE' }); await loadApiData(); }
      else setLocalProducts((prev) => prev.filter((p) => p.id !== id));
      toast('Product removed');
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const adjustStock = async (id: string, delta: number) => {
    try {
      if (!demoMode) { await apiRequest(`/api/products/${id}/stock`, { method: 'PATCH', body: JSON.stringify({ delta }) }); await loadApiData(); }
      else setLocalProducts((prev) => prev.map((p) => (p.id === id ? { ...p, stock: Math.max(0, p.stock + delta) } : p)));
      toast('Stock synced live', 'success');
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const submitVendorQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    const myVendor = activeVendors.find((v) => v.id === user.vendorId);
    const chosenProd = vqForm.productId ? products.find((p) => p.id === vqForm.productId) : null;
    const payload = {
      productId: vqForm.productId || null,
      productName: chosenProd ? chosenProd.name : vqForm.productName.trim(),
      categoryId: chosenProd ? chosenProd.categoryId : vqForm.categoryId,
      size: chosenProd ? chosenProd.size : vqForm.size,
      image: chosenProd ? chosenProd.image : vqForm.image,
      description: vqForm.description,
      unitPrice: Number(vqForm.unitPrice),
      proposedQty: Number(vqForm.proposedQty),
      notes: vqForm.notes
    };
    if (!payload.productName) return toast('Select a product or enter a new product name.', 'error');
    try {
      if (!demoMode) { await apiRequest('/api/vendor-quotes', { method: 'POST', body: JSON.stringify(payload) }); await loadApiData(); }
      else {
        setLocalVendorQuotes((prev) => [{
          id: `vq-${Date.now()}`, quoteNumber: 'VQ-2026-' + Math.floor(200 + Math.random() * 799),
          vendorId: user.vendorId || 'unknown', vendorName: myVendor?.name || user.name,
          ...payload, approvedQty: 0, status: 'PENDING', adminNote: '', createdAt: new Date().toISOString()
        }, ...prev]);
      }
      toast('Quote sent to Admin in real time!', 'success');
      setVqForm({ productId: '', productName: '', categoryId: 'home', size: '20 ft', unitPrice: 240000, proposedQty: 5, image: '/assets/home-container.jpg', description: '', notes: '' });
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const confirmApproveQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approveModal) return;
    const qty = Math.floor(Number(approveModal.qty));
    if (!qty || qty < 1) return toast('Please select at least 1 product to approve.', 'error');
    const q = approveModal.quote;
    try {
      if (!demoMode) {
        await apiRequest(`/api/vendor-quotes/${q.id}/approve`, {
          method: 'POST',
          body: JSON.stringify({ approvedQty: qty, sellingPrice: approveModal.sellingPrice, adminNote: approveModal.adminNote })
        });
        await loadApiData();
      } else {
        setLocalVendorQuotes((prev) => prev.map((x) => x.id === q.id ? { ...x, status: 'APPROVED', approvedQty: qty, adminNote: approveModal.adminNote } : x));
        if (q.productId) {
          setLocalProducts((prev) => prev.map((p) => p.id === q.productId ? { ...p, stock: p.stock + qty, costPrice: q.unitPrice } : p));
        } else {
          const sell = Number(approveModal.sellingPrice || Math.round(q.unitPrice * 1.38));
          setLocalProducts((prev) => [{
            id: `prd-${Date.now()}`, sku: 'AD-VQ-' + Math.floor(100 + Math.random() * 899),
            name: q.productName, categoryId: q.categoryId, vendorId: q.vendorId,
            size: q.size, dimensions: q.size, material: 'Architectural Steel & Timber',
            mrp: Math.round(sell * 1.15), price: sell, costPrice: q.unitPrice, stock: qty,
            lowStockThreshold: 2, status: 'ACTIVE', featured: false, badge: 'New Supply',
            rating: 4.8, reviewsCount: 0, leadTime: '10–14 days', warranty: '10 Years Structural',
            image: q.image || '/assets/home-container.jpg',
            colors: [{ name: 'Matte Charcoal', hex: '#282c30' }], addons: [],
            description: q.description || q.notes || 'Approved vendor supply container.',
            highlights: ['Verified vendor supply']
          }, ...prev]);
        }
        setLocalVendors((prev) => prev.map((v) => v.id === q.vendorId ? { ...v, pendingPayout: v.pendingPayout + q.unitPrice * qty } : v));
      }
      toast(`Approved ${qty} unit(s) of ${q.productName}! Stock & payout synced.`, 'success');
      setApproveModal(null);
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const confirmDenyQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!denyModal) return;
    try {
      if (!demoMode) {
        await apiRequest(`/api/vendor-quotes/${denyModal.quote.id}/deny`, { method: 'POST', body: JSON.stringify({ adminNote: denyModal.adminNote }) });
        await loadApiData();
      } else {
        setLocalVendorQuotes((prev) => prev.map((x) => x.id === denyModal.quote.id ? { ...x, status: 'DENIED', approvedQty: 0, adminNote: denyModal.adminNote } : x));
      }
      toast('Vendor quote denied.');
      setDenyModal(null);
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const saveVendor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVendor?.name || !editingVendor?.email) return toast('Name & email required.', 'error');
    const payload = {
      name: editingVendor.name.trim(), contactPerson: editingVendor.contactPerson || '',
      email: editingVendor.email.trim(), phone: editingVendor.phone || '', city: editingVendor.city || '',
      specialty: editingVendor.specialty || '', commissionPercent: Number(editingVendor.commissionPercent ?? 12),
      status: editingVendor.status || 'ACTIVE', upiRef: editingVendor.upiRef || '', pendingPayout: Number(editingVendor.pendingPayout || 0)
    };
    try {
      if (!demoMode) {
        if (editingVendor.id) await apiRequest(`/api/vendors/${editingVendor.id}`, { method: 'PATCH', body: JSON.stringify(payload) });
        else await apiRequest('/api/vendors', { method: 'POST', body: JSON.stringify(payload) });
        await loadApiData();
      } else {
        const obj: Vendor = { ...(editingVendor as Vendor), ...payload, id: editingVendor.id || `vnd-${Date.now()}`, rating: editingVendor.rating || 4.8, totalPayout: editingVendor.totalPayout || 0 };
        setLocalVendors((prev) => editingVendor.id ? prev.map((v) => (v.id === obj.id ? obj : v)) : [obj, ...prev]);
      }
      toast('Vendor saved & synced!', 'success');
      setEditingVendor(null);
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const deleteVendor = async (id: string) => {
    if (!confirm('Remove this vendor?')) return;
    try {
      if (!demoMode) { await apiRequest(`/api/vendors/${id}`, { method: 'DELETE' }); await loadApiData(); }
      else setLocalVendors((prev) => prev.filter((v) => v.id !== id));
      toast('Vendor removed');
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const createUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (!demoMode) { await apiRequest('/api/users', { method: 'POST', body: JSON.stringify({ ...newUser, vendorId: newUser.vendorId || null }) }); await loadApiData(); }
      else {
        if (localUsers.some((u) => u.email.toLowerCase() === newUser.email.toLowerCase())) return toast('Email already exists.', 'error');
        setLocalUsers((prev) => [{
          id: `usr-${Date.now()}`, name: newUser.name.trim(), email: newUser.email.trim().toLowerCase(),
          password: newUser.password, role: newUser.role, status: 'ACTIVE',
          city: newUser.city, phone: newUser.phone, vendorId: newUser.vendorId || null,
          totalOrders: 0, totalSpent: 0, joinedAt: new Date().toISOString()
        }, ...prev]);
      }
      toast(`Added ${newUser.role}: ${newUser.name}`, 'success');
      setNewUser({ name: '', email: '', password: '', role: 'DESIGNER', city: '', phone: '', vendorId: '' });
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const saveCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCreds) return;
    const patch: any = {
      name: editingCreds.name.trim(), email: editingCreds.email.trim().toLowerCase(),
      role: editingCreds.role, status: editingCreds.status, vendorId: editingCreds.vendorId || null
    };
    if (editingCreds.password.trim()) patch.password = editingCreds.password.trim();
    try {
      if (!demoMode) { await apiRequest(`/api/users/${editingCreds.id}`, { method: 'PATCH', body: JSON.stringify(patch) }); await loadApiData(); }
      else setLocalUsers((prev) => prev.map((u) => (u.id === editingCreds.id ? { ...u, ...patch, password: patch.password || u.password } : u)));
      toast('Employee/user credentials updated live!', 'success');
      setEditingCreds(null);
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const deleteUser = async (id: string) => {
    if (id === user.id) return toast('Cannot delete your own active account.', 'error');
    if (!confirm('Remove this user account?')) return;
    try {
      if (!demoMode) { await apiRequest(`/api/users/${id}`, { method: 'DELETE' }); await loadApiData(); }
      else setLocalUsers((prev) => prev.filter((u) => u.id !== id));
      toast('User removed');
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const changeOwnPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pwForm.newPassword !== pwForm.confirmPassword) return toast('Passwords do not match.', 'error');
    if (pwForm.newPassword.length < 6) return toast('Password must be at least 6 characters.', 'error');
    try {
      if (!demoMode) {
        await apiRequest('/api/auth/change-password', { method: 'PATCH', body: JSON.stringify({ currentPassword: pwForm.currentPassword, newPassword: pwForm.newPassword }) });
      } else {
        const me = localUsers.find((u) => u.id === user.id);
        if (!me || me.password !== pwForm.currentPassword) return toast('Current password is incorrect.', 'error');
        setLocalUsers((prev) => prev.map((u) => u.id === user.id ? { ...u, password: pwForm.newPassword } : u));
      }
      toast('Password updated successfully!', 'success');
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const updateContact = async (id: string, patch: Partial<ContactQuery>) => {
    try {
      if (!demoMode) { await apiRequest(`/api/contacts/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }); await loadApiData(); }
      else setLocalContacts((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
      toast('Inquiry updated', 'success');
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const deleteContact = async (id: string) => {
    try {
      if (!demoMode) { await apiRequest(`/api/contacts/${id}`, { method: 'DELETE' }); await loadApiData(); }
      else setLocalContacts((prev) => prev.filter((c) => c.id !== id));
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const updateOrder = async (id: string, patch: Partial<Order>) => {
    try {
      if (!demoMode) { await apiRequest(`/api/orders/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }); await loadApiData(); }
      else setLocalOrders((prev) => prev.map((o) => (o.id === id ? { ...o, ...patch } : o)));
      toast('Order updated', 'success');
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const applyBulkPrice = async () => {
    const val = Number(bulkVal);
    if (!val) return toast('Enter a non-zero number.', 'error');
    try {
      if (!demoMode) { await apiRequest('/api/products/bulk-price', { method: 'POST', body: JSON.stringify({ scope: bulkScope, type: bulkType, value: val }) }); await loadApiData(); }
      else setLocalProducts((prev) => prev.map((p) => {
        const match = bulkScope === 'all' || (bulkScope.startsWith('cat:') && p.categoryId === bulkScope.slice(4)) || (bulkScope.startsWith('vnd:') && p.vendorId === bulkScope.slice(4));
        if (!match) return p;
        return { ...p, price: Math.max(100, bulkType === 'pct' ? Math.round(p.price * (1 + val / 100)) : Math.round(p.price + val)) };
      }));
      toast('Bulk prices updated live!', 'success');
      setBulkVal('');
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const filteredUsers = activeUsers.filter((u) => {
    if (userFilter === 'employees' && u.role === 'CUSTOMER') return false;
    if (userFilter === 'customers' && u.role !== 'CUSTOMER') return false;
    const q = userSearch.trim().toLowerCase();
    return !q || `${u.name} ${u.email} ${u.role} ${u.city} ${u.phone}`.toLowerCase().includes(q);
  });

  const filteredProds = activeProducts.filter((p) => {
    const q = prodSearch.trim().toLowerCase();
    return !q || `${p.name} ${p.sku} ${p.categoryId}`.toLowerCase().includes(q);
  });

  const filteredContacts = activeContacts.filter((c) => {
    const q = contactSearch.trim().toLowerCase();
    return !q || `${c.name} ${c.email} ${c.subject} ${c.message}`.toLowerCase().includes(q);
  });

  const handleProdFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        const s = Math.min(1, 900 / img.width);
        c.width = img.width * s; c.height = img.height * s;
        c.getContext('2d')?.drawImage(img, 0, 0, c.width, c.height);
        setEditingProd((p) => ({ ...p, image: c.toDataURL('image/jpeg', 0.8) }));
      };
      img.src = String(ev.target?.result || '');
    };
    r.readAsDataURL(f);
  };

  const totalRevenue = activeOrders.filter((o) => o.status !== 'CANCELLED').reduce((s, o) => s + o.total, 0);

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
          {navItems.filter((n) => (!n.adminOnly || isAdmin) && (!n.vendorOnly || isVendor)).map(({ id, label, icon: Icon, badge }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium transition cursor-pointer ${
                tab === id ? 'bg-[#1f2328] text-white border-l-2 border-[#b8864b]' : 'hover:bg-white/5 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5"><Icon className="h-4 w-4 shrink-0" /><span>{label}</span></span>
              {badge && badge > 0 ? <span className="rounded-full bg-[#b8864b] px-1.5 py-0.5 text-[10px] font-bold text-white">{badge}</span> : null}
            </button>
          ))}
        </nav>
        <div className="space-y-2 border-t border-white/10 p-3">
          <Link to="/" className="flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/5 py-2 text-xs font-semibold text-white hover:bg-white/10"><ExternalLink className="h-3.5 w-3.5" /> Live Storefront</Link>
          <button onClick={logout} className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-red-900/30 py-2 text-xs font-semibold text-red-200 hover:bg-red-900/50 cursor-pointer"><LogOut className="h-3.5 w-3.5" /> Sign Out</button>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-[#e5dfd5] bg-white px-6 py-3.5 no-print">
          <div>
            <h1 className="font-display text-2xl font-bold capitalize">{tab.replace('-', ' ')}</h1>
            <p className="flex items-center gap-1.5 text-xs text-[#2e6b4f] font-medium">
              <RefreshCw className="h-3 w-3" /> {demoMode ? 'Real-Time Sync Active (all tabs & roles)' : 'Live MySQL Real-Time Sync'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-[#f5ecdf] px-3 py-1 text-xs font-bold text-[#926632]">{user.name} ({user.role})</span>
            <button onClick={() => setEditingProd({ categoryId: 'home', status: 'ACTIVE', mrp: 380000, price: 325000, costPrice: 210000, stock: 5, lowStockThreshold: 2, image: '/assets/home-container.jpg' })} className="inline-flex items-center gap-1.5 rounded-lg bg-[#b8864b] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#926632] cursor-pointer">
              <Plus className="h-4 w-4" /> List Product
            </button>
          </div>
        </header>

        <main className="p-6 space-y-5">
          {/* OVERVIEW — Operational Tables ONLY (No added snaps clutter!) */}
          {tab === 'dashboard' && (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-xl border border-[#e5dfd5] bg-white p-4"><p className="text-[11px] font-bold uppercase text-[#7a7f84]">Revenue</p><p className="font-display text-3xl font-bold">{formatMoney(totalRevenue, settings.currency)}</p><p className="text-xs text-[#7a7f84]">{activeOrders.length} orders</p></div>
                <div className="rounded-xl border border-[#e5dfd5] bg-white p-4"><p className="text-[11px] font-bold uppercase text-[#7a7f84]">{isVendor ? 'My Products' : 'Products Listed'}</p><p className="font-display text-3xl font-bold">{activeProducts.length}</p><p className="text-xs text-[#2e6b4f] font-semibold">Live pricing active</p></div>
                <div className="rounded-xl border border-[#e5dfd5] bg-white p-4 cursor-pointer hover:border-[#b8864b]" onClick={() => setTab('vendor-quotes')}><p className="text-[11px] font-bold uppercase text-[#7a7f84]">Pending Vendor Quotes</p><p className="font-display text-3xl font-bold text-amber-700">{pendingVendorQuotes.length}</p><p className="text-xs text-[#7a7f84]">Click to review →</p></div>
                <div className="rounded-xl border border-[#e5dfd5] bg-white p-4 cursor-pointer hover:border-[#b8864b]" onClick={() => isAdmin && setTab('contacts')}><p className="text-[11px] font-bold uppercase text-[#7a7f84]">{isVendor ? 'Approved Stock Qty' : 'Open Contact Queries'}</p><p className="font-display text-3xl font-bold">{isVendor ? activeVendorQuotes.filter((q) => q.status === 'APPROVED').reduce((s, q) => s + q.approvedQty, 0) : openContacts.length}</p><p className="text-xs text-[#7a7f84]">{isVendor ? 'From approved quotes' : 'From Reach Us form'}</p></div>
              </div>

              {/* Product List & Pricing Table */}
              <div className="rounded-xl border border-[#e5dfd5] bg-white overflow-hidden">
                <div className="flex items-center justify-between border-b border-[#e5dfd5] px-5 py-3">
                  <h3 className="text-sm font-bold">Product List & Pricing</h3>
                  <button onClick={() => setTab('products')} className="text-xs font-semibold text-[#926632] hover:underline">Manage All →</button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#faf8f4] text-[10px] uppercase tracking-wider text-[#7a7f84]"><tr><th className="p-3">SKU</th><th className="p-3">Product</th><th className="p-3">Category</th><th className="p-3">MRP</th><th className="p-3">Selling Price</th><th className="p-3">Cost</th><th className="p-3">Stock</th><th className="p-3">Status</th></tr></thead>
                    <tbody className="divide-y divide-[#efeae1]">
                      {activeProducts.slice(0, 8).map((p) => (
                        <tr key={p.id}>
                          <td className="p-3 font-mono text-[11px]">{p.sku}</td>
                          <td className="p-3 font-bold">{p.name}</td>
                          <td className="p-3 uppercase text-[11px]">{p.categoryId}</td>
                          <td className="p-3">{formatMoney(p.mrp, settings.currency)}</td>
                          <td className="p-3 font-bold">{formatMoney(p.price, settings.currency)}</td>
                          <td className="p-3">{formatMoney(p.costPrice || 0, settings.currency)}</td>
                          <td className="p-3 font-bold">{p.stock}</td>
                          <td className="p-3"><Badge value={p.status} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {isAdmin && (
                <div className="grid gap-4 lg:grid-cols-2">
                  {/* Pending Vendor Quotes */}
                  <div className="rounded-xl border border-[#e5dfd5] bg-white overflow-hidden">
                    <div className="flex items-center justify-between border-b border-[#e5dfd5] px-5 py-3">
                      <h3 className="text-sm font-bold">Vendor Quotes Awaiting Approval ({pendingVendorQuotes.length})</h3>
                      <button onClick={() => setTab('vendor-quotes')} className="text-xs font-semibold text-[#926632] hover:underline">Open Queue →</button>
                    </div>
                    <div className="divide-y divide-[#efeae1] text-xs">
                      {pendingVendorQuotes.length === 0 ? <p className="p-4 text-[#7a7f84]">All vendor quotes processed.</p> : pendingVendorQuotes.slice(0, 4).map((q) => (
                        <div key={q.id} className="flex items-center justify-between gap-3 p-3.5">
                          <div><strong>{q.productName}</strong><div className="text-[#7a7f84]">{q.vendorName} • {formatMoney(q.unitPrice, settings.currency)}/unit • Proposed {q.proposedQty}</div></div>
                          <div className="flex gap-1.5">
                            <button onClick={() => setApproveModal({ quote: q, qty: q.proposedQty, sellingPrice: Math.round(q.unitPrice * 1.38), adminNote: '' })} className="rounded-lg bg-emerald-600 px-2.5 py-1 font-semibold text-white">Approve</button>
                            <button onClick={() => setDenyModal({ quote: q, adminNote: '' })} className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 font-semibold text-red-700">Deny</button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Latest Contact / Reach Us Queries */}
                  <div className="rounded-xl border border-[#e5dfd5] bg-white overflow-hidden">
                    <div className="flex items-center justify-between border-b border-[#e5dfd5] px-5 py-3">
                      <h3 className="text-sm font-bold">Contact / Reach Us Queries ({openContacts.length} open)</h3>
                      <button onClick={() => setTab('contacts')} className="text-xs font-semibold text-[#926632] hover:underline">View All →</button>
                    </div>
                    <div className="divide-y divide-[#efeae1] text-xs">
                      {activeContacts.slice(0, 4).map((c) => (
                        <div key={c.id} className="flex items-center justify-between gap-3 p-3.5">
                          <div className="min-w-0"><strong className="truncate block">{c.subject}</strong><div className="text-[#7a7f84]">{c.name} ({c.email})</div></div>
                          <Badge value={c.status} />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {/* PRODUCTS & INLINE PRICING */}
          {tab === 'products' && (
            <div className="rounded-xl border border-[#e5dfd5] bg-white overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5dfd5] px-5 py-3.5">
                <div className="relative">
                  <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[#7a7f84]" />
                  <input value={prodSearch} onChange={(e) => setProdSearch(e.target.value)} placeholder="Search SKU, product..." className="h-8 rounded-lg border border-[#e5dfd5] bg-[#faf8f4] pl-8 pr-3 text-xs" />
                </div>
                <div className="flex gap-2">
                  <button onClick={() => exportCsv(activeProducts, [
                    { label: 'SKU', get: (p) => p.sku }, { label: 'Name', get: (p) => p.name }, { label: 'Category', get: (p) => p.categoryId },
                    { label: 'MRP', get: (p) => p.mrp }, { label: 'Price', get: (p) => p.price }, { label: 'Cost', get: (p) => p.costPrice || 0 }, { label: 'Stock', get: (p) => p.stock }
                  ], 'aditya-decor-products.csv')} className="inline-flex items-center gap-1 rounded-lg border border-[#e5dfd5] px-3 py-1.5 text-xs font-semibold"><Download className="h-3.5 w-3.5" /> CSV</button>
                  <button onClick={() => setEditingProd({ categoryId: 'home', status: 'ACTIVE', mrp: 380000, price: 325000, costPrice: 210000, stock: 5, lowStockThreshold: 2, image: '/assets/home-container.jpg' })} className="rounded-lg bg-[#b8864b] px-3 py-1.5 text-xs font-semibold text-white">+ New Product</button>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#faf8f4] text-[10px] uppercase tracking-wider text-[#7a7f84]"><tr><th className="p-3">SKU / Name</th><th className="p-3">Category</th><th className="p-3">MRP</th><th className="p-3">Price</th><th className="p-3">Cost</th><th className="p-3">Margin</th><th className="p-3">Stock</th><th className="p-3">Status</th><th className="p-3">Actions</th></tr></thead>
                  <tbody className="divide-y divide-[#efeae1]">
                    {filteredProds.map((p) => {
                      const cost = Number(p.costPrice || 0);
                      const margin = p.price > 0 ? Math.round(((p.price - cost) / p.price) * 100) : 0;
                      return (
                        <tr key={p.id}>
                          <td className="p-3"><strong>{p.name}</strong><div className="font-mono text-[10px] text-[#7a7f84]">{p.sku} • {p.size}</div></td>
                          <td className="p-3 uppercase text-[11px]">{p.categoryId}</td>
                          <td className="p-3"><input type="number" defaultValue={p.mrp} onBlur={(e) => inlinePriceUpdate(p.id, 'mrp', Number(e.target.value))} className="w-24 rounded border border-[#e5dfd5] px-2 py-1 text-xs" /></td>
                          <td className="p-3"><input type="number" defaultValue={p.price} onBlur={(e) => inlinePriceUpdate(p.id, 'price', Number(e.target.value))} className="w-24 rounded border border-[#e5dfd5] px-2 py-1 text-xs font-bold" /></td>
                          <td className="p-3"><input type="number" defaultValue={cost} onBlur={(e) => inlinePriceUpdate(p.id, 'costPrice', Number(e.target.value))} className="w-24 rounded border border-[#e5dfd5] px-2 py-1 text-xs" /></td>
                          <td className="p-3"><span className="rounded-full bg-emerald-50 px-2 py-0.5 font-bold text-emerald-700">{margin}%</span></td>
                          <td className="p-3 font-bold">{p.stock}</td>
                          <td className="p-3"><Badge value={p.status} /></td>
                          <td className="p-3 flex gap-1.5">
                            <button onClick={() => setEditingProd(p)} className="rounded border border-[#e5dfd5] p-1.5" aria-label="Edit"><Pencil className="h-3.5 w-3.5" /></button>
                            <button onClick={() => deleteProduct(p.id)} className="rounded border border-red-200 bg-red-50 p-1.5 text-red-700" aria-label="Delete"><Trash2 className="h-3.5 w-3.5" /></button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* VENDOR QUOTES — Vendor submits, Admin Approves (MUST select qty!) / Denies */}
          {tab === 'vendor-quotes' && (
            <div className="space-y-4">
              {isVendor && (
                <form onSubmit={submitVendorQuote} className="rounded-xl border border-[#e5dfd5] bg-white p-5 space-y-3 text-xs">
                  <h3 className="text-sm font-bold">Send Product Supply Quote to Admin</h3>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <select value={vqForm.productId} onChange={(e) => setVqForm({ ...vqForm, productId: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2">
                      <option value="">+ Propose Brand-New Product</option>
                      {activeProducts.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>)}
                    </select>
                    {!vqForm.productId && (
                      <>
                        <input required placeholder="New Product Name *" value={vqForm.productName} onChange={(e) => setVqForm({ ...vqForm, productName: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
                        <select value={vqForm.categoryId} onChange={(e) => setVqForm({ ...vqForm, categoryId: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2">
                          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                      </>
                    )}
                    <input type="number" required min={1} placeholder="Unit Quote Price *" value={vqForm.unitPrice} onChange={(e) => setVqForm({ ...vqForm, unitPrice: Number(e.target.value) })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
                    <input type="number" required min={1} placeholder="Proposed Qty *" value={vqForm.proposedQty} onChange={(e) => setVqForm({ ...vqForm, proposedQty: Number(e.target.value) })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
                    <input placeholder="Size (e.g. 20 ft)" value={vqForm.size} onChange={(e) => setVqForm({ ...vqForm, size: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
                  </div>
                  <input placeholder="Quote notes, delivery timeframe, or batch discount..." value={vqForm.notes} onChange={(e) => setVqForm({ ...vqForm, notes: e.target.value })} className="w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
                  <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-[#b8864b] px-4 py-2 font-semibold text-white cursor-pointer"><Send className="h-3.5 w-3.5" /> Submit Quote to Admin</button>
                </form>
              )}

              <div className="rounded-xl border border-[#e5dfd5] bg-white overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#faf8f4] text-[10px] uppercase tracking-wider text-[#7a7f84]"><tr><th className="p-3">Quote #</th><th className="p-3">Vendor</th><th className="p-3">Product</th><th className="p-3">Unit Price</th><th className="p-3">Proposed / Approved Qty</th><th className="p-3">Notes</th><th className="p-3">Status</th>{isAdmin && <th className="p-3">Action</th>}</tr></thead>
                  <tbody className="divide-y divide-[#efeae1]">
                    {activeVendorQuotes.map((q) => (
                      <tr key={q.id}>
                        <td className="p-3 font-mono font-bold">{q.quoteNumber}<div className="font-sans font-normal text-[10px] text-[#7a7f84]">{formatDate(q.createdAt)}</div></td>
                        <td className="p-3 font-semibold">{q.vendorName}</td>
                        <td className="p-3"><strong>{q.productName}</strong><div className="text-[10px] text-[#7a7f84]">{q.categoryId} • {q.size} {q.productId ? '(Existing)' : '(New Product)'}</div></td>
                        <td className="p-3 font-bold">{formatMoney(q.unitPrice, settings.currency)}</td>
                        <td className="p-3">{q.proposedQty} proposed{q.approvedQty > 0 && <div className="font-bold text-emerald-700">{q.approvedQty} approved</div>}</td>
                        <td className="p-3 max-w-xs">{q.notes}{q.adminNote && <div className="mt-1 font-semibold text-[#926632]">Admin: {q.adminNote}</div>}</td>
                        <td className="p-3"><Badge value={q.status} /></td>
                        {isAdmin && (
                          <td className="p-3">
                            {q.status === 'PENDING' ? (
                              <div className="flex gap-1.5">
                                <button onClick={() => setApproveModal({ quote: q, qty: q.proposedQty, sellingPrice: Math.round(q.unitPrice * 1.38), adminNote: '' })} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 font-semibold text-white cursor-pointer"><CheckCircle2 className="h-3.5 w-3.5" /> Approve</button>
                                <button onClick={() => setDenyModal({ quote: q, adminNote: '' })} className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 font-semibold text-red-700 cursor-pointer"><XCircle className="h-3.5 w-3.5" /> Deny</button>
                              </div>
                            ) : <span className="text-[#7a7f84]">Processed</span>}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* CONTACT / REACH US QUERIES */}
          {tab === 'contacts' && isAdmin && (
            <div className="rounded-xl border border-[#e5dfd5] bg-white overflow-hidden">
              <div className="flex items-center justify-between border-b border-[#e5dfd5] px-5 py-3.5">
                <div className="relative">
                  <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[#7a7f84]" />
                  <input value={contactSearch} onChange={(e) => setContactSearch(e.target.value)} placeholder="Search inquiries..." className="h-8 rounded-lg border border-[#e5dfd5] bg-[#faf8f4] pl-8 pr-3 text-xs" />
                </div>
                <span className="text-xs font-semibold text-[#7a7f84]">{filteredContacts.length} total</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#faf8f4] text-[10px] uppercase tracking-wider text-[#7a7f84]"><tr><th className="p-3">From</th><th className="p-3">Subject & Message</th><th className="p-3">Status</th><th className="p-3">Action</th></tr></thead>
                  <tbody className="divide-y divide-[#efeae1]">
                    {filteredContacts.map((c) => (
                      <tr key={c.id}>
                        <td className="p-3"><strong>{c.name}</strong><div className="text-[#7a7f84]">{c.email}</div><div className="text-[#7a7f84]">{c.phone}</div></td>
                        <td className="p-3 max-w-md"><strong>{c.subject}</strong><p className="text-[#4e5358] mt-0.5">{c.message}</p><span className="text-[10px] text-[#7a7f84]">{formatDate(c.createdAt)}</span></td>
                        <td className="p-3">
                          <select value={c.status} onChange={(e) => updateContact(c.id, { status: e.target.value as ContactQuery['status'] })} className="rounded border border-[#e5dfd5] bg-[#faf8f4] px-2 py-1 text-xs">
                            <option value="NEW">NEW</option><option value="IN_PROGRESS">IN PROGRESS</option><option value="RESOLVED">RESOLVED</option>
                          </select>
                        </td>
                        <td className="p-3"><button onClick={() => deleteContact(c.id)} className="rounded border border-red-200 bg-red-50 p-1.5 text-red-700"><Trash2 className="h-3.5 w-3.5" /></button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* EMPLOYEES, USERS, SEARCH, ROLES & CREDENTIALS */}
          {tab === 'users' && isAdmin && (
            <div className="space-y-4">
              <form onSubmit={createUser} className="rounded-xl border border-[#e5dfd5] bg-white p-5 space-y-3 text-xs">
                <h3 className="text-sm font-bold">Add Employee or User</h3>
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
                  <input required placeholder="Full Name *" value={newUser.name} onChange={(e) => setNewUser({ ...newUser, name: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
                  <input required type="email" placeholder="Email *" value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
                  <input required type="password" minLength={6} placeholder="Password (6+)*" value={newUser.password} onChange={(e) => setNewUser({ ...newUser, password: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
                  <select value={newUser.role} onChange={(e) => setNewUser({ ...newUser, role: e.target.value as UserRole })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 font-semibold">
                    <option value="ADMIN">Admin</option><option value="DESIGNER">Website Designer</option><option value="VENDOR">Vendor</option><option value="CUSTOMER">Customer</option>
                  </select>
                  <select value={newUser.vendorId} onChange={(e) => setNewUser({ ...newUser, vendorId: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2">
                    <option value="">Link Vendor (optional)</option>
                    {activeVendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                  </select>
                  <button type="submit" className="rounded-lg bg-[#b8864b] px-4 py-2 font-semibold text-white cursor-pointer">+ Add</button>
                </div>
              </form>

              <div className="rounded-xl border border-[#e5dfd5] bg-white overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5dfd5] px-5 py-3.5">
                  <div className="flex gap-1.5">
                    {([['all', 'All Users'], ['employees', 'Employees (Staff)'], ['customers', 'Customers']] as const).map(([k, lbl]) => (
                      <button key={k} onClick={() => setUserFilter(k)} className={`rounded-full px-3 py-1 text-xs font-semibold cursor-pointer ${userFilter === k ? 'bg-[#141618] text-white' : 'bg-[#f2eee7] text-[#4e5358]'}`}>{lbl}</button>
                    ))}
                  </div>
                  <div className="relative">
                    <Search className="absolute left-3 top-2 h-3.5 w-3.5 text-[#7a7f84]" />
                    <input value={userSearch} onChange={(e) => setUserSearch(e.target.value)} placeholder="Search name, email, role..." className="h-8 rounded-lg border border-[#e5dfd5] bg-[#faf8f4] pl-8 pr-3 text-xs" />
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#faf8f4] text-[10px] uppercase tracking-wider text-[#7a7f84]"><tr><th className="p-3">Employee / User</th><th className="p-3">Role</th><th className="p-3">Status</th><th className="p-3">City / Linked Vendor</th><th className="p-3">Actions</th></tr></thead>
                    <tbody className="divide-y divide-[#efeae1]">
                      {filteredUsers.map((u) => {
                        const lv = activeVendors.find((v) => v.id === u.vendorId);
                        return (
                          <tr key={u.id}>
                            <td className="p-3"><strong>{u.name}</strong><div className="text-[#7a7f84]">{u.email}</div></td>
                            <td className="p-3"><Badge value={u.role} /></td>
                            <td className="p-3"><Badge value={u.status} /></td>
                            <td className="p-3">{u.city || '—'}{lv && <div className="text-[10px] font-semibold text-[#926632]">Vendor: {lv.name}</div>}</td>
                            <td className="p-3 flex gap-1.5">
                              <button onClick={() => setEditingCreds({ id: u.id, name: u.name, email: u.email, password: '', role: u.role, status: u.status, vendorId: u.vendorId })} className="inline-flex items-center gap-1 rounded-lg border border-[#e5dfd5] px-2.5 py-1 font-semibold hover:bg-[#f2eee7] cursor-pointer">
                                <KeyRound className="h-3 w-3" /> Edit / Reset Creds
                              </button>
                              <button disabled={u.id === user.id} onClick={() => deleteUser(u.id)} className="rounded border border-red-200 bg-red-50 p-1.5 text-red-700 disabled:opacity-40"><Trash2 className="h-3.5 w-3.5" /></button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* VENDORS CRUD */}
          {tab === 'vendors' && isAdmin && (
            <div className="rounded-xl border border-[#e5dfd5] bg-white overflow-hidden">
              <div className="flex items-center justify-between border-b border-[#e5dfd5] px-5 py-3.5">
                <h3 className="text-sm font-bold">Partner Vendors ({activeVendors.length})</h3>
                <button onClick={() => setEditingVendor({ name: '', contactPerson: '', email: '', phone: '', city: '', specialty: '', commissionPercent: 12, status: 'ACTIVE', upiRef: '', pendingPayout: 0 })} className="rounded-lg bg-[#b8864b] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer">+ Create Vendor</button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#faf8f4] text-[10px] uppercase tracking-wider text-[#7a7f84]"><tr><th className="p-3">Vendor</th><th className="p-3">Contact</th><th className="p-3">Specialty</th><th className="p-3">Comm %</th><th className="p-3">Pending</th><th className="p-3">Status</th><th className="p-3">Actions</th></tr></thead>
                  <tbody className="divide-y divide-[#efeae1]">
                    {activeVendors.map((v) => (
                      <tr key={v.id}>
                        <td className="p-3"><strong>{v.name}</strong><div className="text-[#7a7f84]">{v.city}</div></td>
                        <td className="p-3">{v.contactPerson}<div className="text-[#7a7f84]">{v.email} • {v.phone}</div></td>
                        <td className="p-3">{v.specialty}</td>
                        <td className="p-3">{v.commissionPercent}%</td>
                        <td className="p-3 font-bold">{formatMoney(v.pendingPayout, settings.currency)}</td>
                        <td className="p-3"><Badge value={v.status} /></td>
                        <td className="p-3 flex gap-1.5">
                          <button onClick={() => setEditingVendor(v)} className="rounded border border-[#e5dfd5] p-1.5" aria-label="Edit vendor"><Pencil className="h-3.5 w-3.5" /></button>
                          <button onClick={() => deleteVendor(v.id)} className="rounded border border-red-200 bg-red-50 p-1.5 text-red-700" aria-label="Delete vendor"><Trash2 className="h-3.5 w-3.5" /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* DISCOUNTS & COUPONS */}
          {tab === 'discounts' && isAdmin && (
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-xl border border-[#e5dfd5] bg-white p-5 space-y-4">
                <h3 className="text-sm font-bold">Storewide Discount (%)</h3>
                <div className="flex items-center gap-3">
                  <input type="range" min={0} max={40} value={settingsDraft.globalDiscountPercent} onChange={(e) => setSettingsDraft({ ...settingsDraft, globalDiscountPercent: Number(e.target.value) })} className="flex-1" />
                  <strong className="text-lg">{settingsDraft.globalDiscountPercent}%</strong>
                  <button onClick={async () => { if (!demoMode) await apiRequest('/api/store/settings', { method: 'PATCH', body: JSON.stringify(settingsDraft) }); setLocalSettings(settingsDraft); toast('Discount saved live!', 'success'); }} className="rounded-lg bg-[#b8864b] px-3 py-1.5 text-xs font-semibold text-white">Apply</button>
                </div>
                <form onSubmit={async (e) => {
                  e.preventDefault();
                  if (!demoMode) { await apiRequest('/api/coupons', { method: 'POST', body: JSON.stringify(newCoupon) }); await loadApiData(); }
                  else setLocalCoupons((p) => [{ id: `cpn-${Date.now()}`, ...newCoupon, code: newCoupon.code.toUpperCase(), description: '', maxDiscount: 50000, usageLimit: 100, usedCount: 0, expiresAt: '2027-06-30', active: true }, ...p]);
                  toast('Coupon added!', 'success');
                  setNewCoupon({ code: '', type: 'PERCENT', value: 10, minOrder: 50000, categoryScope: 'all' });
                }} className="border-t border-[#e5dfd5] pt-4 space-y-2.5 text-xs">
                  <div className="grid grid-cols-2 gap-2">
                    <input required placeholder="CODE" value={newCoupon.code} onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 uppercase" />
                    <select value={newCoupon.categoryScope} onChange={(e) => setNewCoupon({ ...newCoupon, categoryScope: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2"><option value="all">All Categories</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <select value={newCoupon.type} onChange={(e) => setNewCoupon({ ...newCoupon, type: e.target.value as 'PERCENT' | 'FIXED' })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-2 py-2"><option value="PERCENT">Percent %</option><option value="FIXED">Fixed</option></select>
                    <input type="number" value={newCoupon.value} onChange={(e) => setNewCoupon({ ...newCoupon, value: Number(e.target.value) })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
                    <input type="number" value={newCoupon.minOrder} onChange={(e) => setNewCoupon({ ...newCoupon, minOrder: Number(e.target.value) })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
                  </div>
                  <button type="submit" className="w-full rounded-lg bg-[#141618] py-2 font-semibold text-white">Create Coupon</button>
                </form>
              </div>
              <div className="rounded-xl border border-[#e5dfd5] bg-white p-5 space-y-2">
                {activeCoupons.map((c) => (
                  <div key={c.id} className="flex items-center justify-between rounded-xl border border-[#e5dfd5] bg-[#faf8f4] p-3 text-xs">
                    <div><strong className="text-[#926632]">{c.code}</strong> • {c.type === 'PERCENT' ? `${c.value}%` : formatMoney(c.value, settings.currency)} off ({c.categoryScope})</div>
                    <button onClick={() => setLocalCoupons((p) => p.map((x) => x.id === c.id ? { ...x, active: !x.active } : x))} className="text-xs font-semibold"><Badge value={c.active ? 'ACTIVE' : 'DRAFT'} /></button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* BULK PRICE EDITOR */}
          {tab === 'pricing' && isAdmin && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#e5dfd5] bg-white p-5">
                <h3 className="mb-3 text-sm font-bold">Bulk Price Adjuster</h3>
                <div className="flex flex-wrap gap-2.5">
                  <select value={bulkScope} onChange={(e) => setBulkScope(e.target.value)} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 text-xs">
                    <option value="all">All Products</option>
                    {categories.map((c) => <option key={c.id} value={`cat:${c.id}`}>Category: {c.name}</option>)}
                    {activeVendors.map((v) => <option key={v.id} value={`vnd:${v.id}`}>Vendor: {v.name}</option>)}
                  </select>
                  <select value={bulkType} onChange={(e) => setBulkType(e.target.value as 'pct' | 'flat')} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 text-xs"><option value="pct">Adjust by %</option><option value="flat">Flat Amount</option></select>
                  <input type="number" value={bulkVal} onChange={(e) => setBulkVal(e.target.value)} placeholder="-5 or 10" className="w-36 rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 text-xs" />
                  <button onClick={applyBulkPrice} className="rounded-lg bg-[#b8864b] px-4 py-2 text-xs font-semibold text-white cursor-pointer">Apply Live</button>
                </div>
              </div>
              <div className="rounded-xl border border-[#e5dfd5] bg-white overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#faf8f4] text-[10px] uppercase tracking-wider text-[#7a7f84]"><tr><th className="p-3">Product</th><th className="p-3">Base Price</th><th className="p-3">Effective Sale Price</th><th className="p-3">Cost</th><th className="p-3">Profit</th></tr></thead>
                  <tbody className="divide-y divide-[#efeae1]">
                    {activeProducts.map((p) => {
                      const eff = getEffectivePrice(p, categories, settings);
                      return <tr key={p.id}><td className="p-3 font-bold">{p.name}</td><td className="p-3">{formatMoney(p.price, settings.currency)}</td><td className="p-3 font-bold">{formatMoney(eff.finalPrice, settings.currency)}</td><td className="p-3">{formatMoney(p.costPrice || 0, settings.currency)}</td><td className="p-3 font-bold text-emerald-700">{formatMoney(eff.finalPrice - (p.costPrice || 0), settings.currency)}</td></tr>;
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* INVENTORY */}
          {tab === 'inventory' && (
            <div className="rounded-xl border border-[#e5dfd5] bg-white overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#faf8f4] text-[10px] uppercase tracking-wider text-[#7a7f84]"><tr><th className="p-3">Product</th><th className="p-3">SKU</th><th className="p-3">Stock</th><th className="p-3">Adjust</th></tr></thead>
                <tbody className="divide-y divide-[#efeae1]">
                  {activeProducts.map((p) => (
                    <tr key={p.id}>
                      <td className="p-3 font-bold">{p.name}</td><td className="p-3 font-mono">{p.sku}</td><td className="p-3 font-bold text-sm">{p.stock}</td>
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

          {/* ORDERS */}
          {tab === 'orders' && (
            <div className="rounded-xl border border-[#e5dfd5] bg-white overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#faf8f4] text-[10px] uppercase tracking-wider text-[#7a7f84]"><tr><th className="p-3">Order</th><th className="p-3">Customer</th><th className="p-3">Total</th><th className="p-3">Payment</th><th className="p-3">Status</th><th className="p-3">Invoice</th></tr></thead>
                <tbody className="divide-y divide-[#efeae1]">
                  {activeOrders.map((o) => (
                    <tr key={o.id}>
                      <td className="p-3"><strong>{o.orderNumber}</strong><div className="text-[#7a7f84]">{formatDate(o.createdAt)}</div></td>
                      <td className="p-3"><strong>{o.customerName}</strong><div className="text-[#7a7f84]">{o.customerEmail}</div></td>
                      <td className="p-3 font-bold">{formatMoney(o.total, settings.currency)}</td>
                      <td className="p-3"><select value={o.paymentStatus} onChange={(e) => updateOrder(o.id, { paymentStatus: e.target.value as Order['paymentStatus'] })} className="rounded border border-[#e5dfd5] bg-[#faf8f4] px-2 py-1 text-xs">{['PENDING', 'PARTIAL', 'PAID', 'REFUNDED'].map((s) => <option key={s}>{s}</option>)}</select></td>
                      <td className="p-3"><select value={o.status} onChange={(e) => updateOrder(o.id, { status: e.target.value as Order['status'] })} className="rounded border border-[#e5dfd5] bg-[#faf8f4] px-2 py-1 text-xs">{['PENDING', 'CONFIRMED', 'MANUFACTURING', 'SHIPPED', 'DELIVERED', 'CANCELLED'].map((s) => <option key={s}>{s}</option>)}</select></td>
                      <td className="p-3"><button onClick={() => setInvoiceOrder(o)} className="inline-flex items-center gap-1 rounded border border-[#e5dfd5] px-2.5 py-1 font-semibold"><Printer className="h-3.5 w-3.5" /> Invoice</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'designer' && isAdmin && <PageDesignerEditor />}

          {tab === 'settings' && isAdmin && (
            <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
              <form onSubmit={async (e) => { e.preventDefault(); if (!demoMode) await apiRequest('/api/store/settings', { method: 'PATCH', body: JSON.stringify(settingsDraft) }); setLocalSettings(settingsDraft); toast('Settings saved live!', 'success'); }} className="rounded-xl border border-[#e5dfd5] bg-white p-5 space-y-3 text-xs">
                <h3 className="text-sm font-bold">Store Settings</h3>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block"><span className="font-bold text-[#7a7f84]">Store Name</span><input value={settingsDraft.storeName} onChange={(e) => setSettingsDraft({ ...settingsDraft, storeName: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
                  <label className="block"><span className="font-bold text-[#7a7f84]">GST / Tax (%)</span><input type="number" value={settingsDraft.taxRate} onChange={(e) => setSettingsDraft({ ...settingsDraft, taxRate: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block"><span className="font-bold text-[#7a7f84]">Shipping Fee</span><input type="number" value={settingsDraft.shippingFee} onChange={(e) => setSettingsDraft({ ...settingsDraft, shippingFee: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
                  <label className="block"><span className="font-bold text-[#7a7f84]">Free Ship Above</span><input type="number" value={settingsDraft.freeShippingThreshold} onChange={(e) => setSettingsDraft({ ...settingsDraft, freeShippingThreshold: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
                </div>
                <div className="flex gap-2">
                  <button type="submit" className="rounded-lg bg-[#b8864b] px-5 py-2 font-semibold text-white">Save Settings</button>
                  {demoMode && <button type="button" onClick={resetDemoDatabase} className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 font-semibold text-red-700">Reset Demo Data</button>}
                </div>
              </form>
              <div className="rounded-xl border border-[#e5dfd5] bg-white p-5">
                <h3 className="mb-3 text-sm font-bold">Audit Log</h3>
                <div className="max-h-72 space-y-2 overflow-y-auto text-xs">{auditLogs.map((l) => <div key={l.id} className="border-b border-[#efeae1] pb-2"><strong>{l.actor}</strong>: {l.action}<div className="text-[10px] text-[#7a7f84]">{formatDate(l.createdAt)}</div></div>)}</div>
              </div>
            </div>
          )}

          {tab === 'my-profile' && isVendor && (
            <form onSubmit={changeOwnPassword} className="max-w-md rounded-xl border border-[#e5dfd5] bg-white p-5 space-y-3 text-xs">
              <h3 className="text-sm font-bold">Change My Vendor Password</h3>
              <p className="text-[#7a7f84]">Account: <strong>{user.email}</strong></p>
              <input required type="password" placeholder="Current Password" value={pwForm.currentPassword} onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })} className="w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
              <input required type="password" minLength={6} placeholder="New Password (min 6)" value={pwForm.newPassword} onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })} className="w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
              <input required type="password" minLength={6} placeholder="Confirm New Password" value={pwForm.confirmPassword} onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })} className="w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
              <button type="submit" className="w-full rounded-lg bg-[#141618] py-2 font-semibold text-white">Update Password</button>
            </form>
          )}
        </main>
      </div>

      {/* Product Editor Modal */}
      {editingProd && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4">
          <form onSubmit={saveProduct} className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl space-y-3 text-xs">
            <h3 className="font-display text-2xl font-bold">{editingProd.id ? 'Edit Product' : 'List New Product'}</h3>
            <div className="grid grid-cols-2 gap-3">
              <input required placeholder="Product Name *" value={editingProd.name || ''} onChange={(e) => setEditingProd({ ...editingProd, name: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
              <input required placeholder="SKU *" value={editingProd.sku || ''} onChange={(e) => setEditingProd({ ...editingProd, sku: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <input type="number" placeholder="MRP" value={editingProd.mrp ?? 0} onChange={(e) => setEditingProd({ ...editingProd, mrp: Number(e.target.value) })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
              <input type="number" required placeholder="Selling Price *" value={editingProd.price ?? 0} onChange={(e) => setEditingProd({ ...editingProd, price: Number(e.target.value) })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
              <input type="number" placeholder="Cost Price" value={editingProd.costPrice ?? 0} onChange={(e) => setEditingProd({ ...editingProd, costPrice: Number(e.target.value) })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <select value={editingProd.categoryId || 'home'} onChange={(e) => setEditingProd({ ...editingProd, categoryId: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2">{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
              <input type="number" placeholder="Stock Qty" value={editingProd.stock ?? 0} onChange={(e) => setEditingProd({ ...editingProd, stock: Number(e.target.value) })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
              <select value={editingProd.status || 'ACTIVE'} onChange={(e) => setEditingProd({ ...editingProd, status: e.target.value as Product['status'] })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2"><option value="ACTIVE">ACTIVE</option><option value="DRAFT">DRAFT</option></select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input placeholder="Size (e.g. 20 ft)" value={editingProd.size || ''} onChange={(e) => setEditingProd({ ...editingProd, size: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
              <input placeholder="Material" value={editingProd.material || ''} onChange={(e) => setEditingProd({ ...editingProd, material: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
            </div>
            <div className="flex gap-2">
              <input placeholder="Image URL" value={editingProd.image || ''} onChange={(e) => setEditingProd({ ...editingProd, image: e.target.value })} className="flex-1 rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
              <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#e5dfd5] px-3 py-2 font-semibold"><Upload className="h-3.5 w-3.5" /> Upload<input type="file" accept="image/*" hidden onChange={handleProdFile} /></label>
            </div>
            <textarea rows={3} placeholder="Description" value={editingProd.description || ''} onChange={(e) => setEditingProd({ ...editingProd, description: e.target.value })} className="w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setEditingProd(null)} className="rounded-lg border border-[#e5dfd5] px-4 py-2 font-semibold">Cancel</button><button type="submit" className="rounded-lg bg-[#b8864b] px-4 py-2 font-semibold text-white">Save Product</button></div>
          </form>
        </div>
      )}

      {/* Approve Vendor Quote Modal — MUST select Number of Products */}
      {approveModal && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4">
          <form onSubmit={confirmApproveQuote} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-3 text-xs">
            <h3 className="font-display text-2xl font-bold text-emerald-700">Approve Vendor Quote</h3>
            <div className="rounded-xl bg-[#faf8f4] border border-[#e5dfd5] p-3">
              <strong>{approveModal.quote.productName}</strong><br />
              Vendor: {approveModal.quote.vendorName} • Unit Quote: <strong>{formatMoney(approveModal.quote.unitPrice, settings.currency)}</strong> (Proposed: {approveModal.quote.proposedQty})
            </div>
            <label className="block">
              <span className="font-bold text-[#141618]">Number of Products to Approve *</span>
              <input required type="number" min={1} max={1000} value={approveModal.qty} onChange={(e) => setApproveModal({ ...approveModal, qty: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-emerald-400 bg-white px-3 py-2 text-sm font-bold" />
              <span className="mt-1 block text-[11px] text-[#7a7f84]">Total Vendor Payout Added: <strong>{formatMoney(approveModal.quote.unitPrice * Math.max(0, approveModal.qty), settings.currency)}</strong></span>
            </label>
            {!approveModal.quote.productId && (
              <label className="block">
                <span className="font-bold text-[#7a7f84]">Customer Selling Price (new product)</span>
                <input required type="number" min={1} value={approveModal.sellingPrice} onChange={(e) => setApproveModal({ ...approveModal, sellingPrice: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] px-3 py-2" />
              </label>
            )}
            <textarea rows={2} placeholder="Admin note (optional)" value={approveModal.adminNote} onChange={(e) => setApproveModal({ ...approveModal, adminNote: e.target.value })} className="w-full rounded-lg border border-[#e5dfd5] px-3 py-2" />
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setApproveModal(null)} className="rounded-lg border border-[#e5dfd5] px-4 py-2 font-semibold">Cancel</button><button type="submit" className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white">Confirm Approval (+{approveModal.qty} Units)</button></div>
          </form>
        </div>
      )}

      {/* Deny Quote Modal */}
      {denyModal && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4">
          <form onSubmit={confirmDenyQuote} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-3 text-xs">
            <h3 className="font-display text-2xl font-bold text-red-700">Deny Vendor Quote</h3>
            <p><strong>{denyModal.quote.productName}</strong> from {denyModal.quote.vendorName}</p>
            <textarea rows={3} placeholder="Reason for denying (sent to vendor)..." value={denyModal.adminNote} onChange={(e) => setDenyModal({ ...denyModal, adminNote: e.target.value })} className="w-full rounded-lg border border-[#e5dfd5] px-3 py-2" />
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setDenyModal(null)} className="rounded-lg border border-[#e5dfd5] px-4 py-2 font-semibold">Cancel</button><button type="submit" className="rounded-lg bg-red-600 px-4 py-2 font-semibold text-white">Deny Quote</button></div>
          </form>
        </div>
      )}

      {/* Edit Credentials / Role Modal */}
      {editingCreds && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4">
          <form onSubmit={saveCredentials} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-3 text-xs">
            <h3 className="font-display text-2xl font-bold">Manage Employee / User Credentials</h3>
            <input required placeholder="Name" value={editingCreds.name} onChange={(e) => setEditingCreds({ ...editingCreds, name: e.target.value })} className="w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
            <input required type="email" placeholder="Login Email" value={editingCreds.email} onChange={(e) => setEditingCreds({ ...editingCreds, email: e.target.value })} className="w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
            <input type="password" placeholder="New Password (leave blank to keep current)" minLength={6} value={editingCreds.password} onChange={(e) => setEditingCreds({ ...editingCreds, password: e.target.value })} className="w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
            <div className="grid grid-cols-2 gap-2">
              <select value={editingCreds.role} onChange={(e) => setEditingCreds({ ...editingCreds, role: e.target.value as UserRole })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 font-semibold">
                <option value="ADMIN">ADMIN</option><option value="DESIGNER">DESIGNER</option><option value="VENDOR">VENDOR</option><option value="CUSTOMER">CUSTOMER</option>
              </select>
              <select value={editingCreds.status} onChange={(e) => setEditingCreds({ ...editingCreds, status: e.target.value as User['status'] })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2">
                <option value="ACTIVE">ACTIVE</option><option value="VIP">VIP</option><option value="BLOCKED">BLOCKED</option>
              </select>
            </div>
            <select value={editingCreds.vendorId || ''} onChange={(e) => setEditingCreds({ ...editingCreds, vendorId: e.target.value || null })} className="w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2">
              <option value="">No Linked Vendor</option>{activeVendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </select>
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setEditingCreds(null)} className="rounded-lg border border-[#e5dfd5] px-4 py-2 font-semibold">Cancel</button><button type="submit" className="rounded-lg bg-[#b8864b] px-4 py-2 font-semibold text-white">Save Credentials</button></div>
          </form>
        </div>
      )}

      {/* Create / Edit Vendor Modal */}
      {editingVendor && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4">
          <form onSubmit={saveVendor} className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl space-y-3 text-xs">
            <h3 className="font-display text-2xl font-bold">{editingVendor.id ? 'Edit Vendor' : 'Create Vendor'}</h3>
            <div className="grid grid-cols-2 gap-3">
              <input required placeholder="Company Name *" value={editingVendor.name || ''} onChange={(e) => setEditingVendor({ ...editingVendor, name: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
              <input placeholder="Contact Person" value={editingVendor.contactPerson || ''} onChange={(e) => setEditingVendor({ ...editingVendor, contactPerson: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
              <input required type="email" placeholder="Email *" value={editingVendor.email || ''} onChange={(e) => setEditingVendor({ ...editingVendor, email: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
              <input placeholder="Phone" value={editingVendor.phone || ''} onChange={(e) => setEditingVendor({ ...editingVendor, phone: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
              <input placeholder="City" value={editingVendor.city || ''} onChange={(e) => setEditingVendor({ ...editingVendor, city: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
              <input placeholder="Specialty" value={editingVendor.specialty || ''} onChange={(e) => setEditingVendor({ ...editingVendor, specialty: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
              <input type="number" placeholder="Commission %" value={editingVendor.commissionPercent ?? 12} onChange={(e) => setEditingVendor({ ...editingVendor, commissionPercent: Number(e.target.value) })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
              <select value={editingVendor.status || 'ACTIVE'} onChange={(e) => setEditingVendor({ ...editingVendor, status: e.target.value as Vendor['status'] })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2"><option value="ACTIVE">ACTIVE</option><option value="PENDING">PENDING</option><option value="PAUSED">PAUSED</option></select>
            </div>
            <input placeholder="UPI / Bank Reference" value={editingVendor.upiRef || ''} onChange={(e) => setEditingVendor({ ...editingVendor, upiRef: e.target.value })} className="w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setEditingVendor(null)} className="rounded-lg border border-[#e5dfd5] px-4 py-2 font-semibold">Cancel</button><button type="submit" className="rounded-lg bg-[#b8864b] px-4 py-2 font-semibold text-white">Save Vendor</button></div>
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
            <div className="mt-6 flex justify-end gap-2 no-print"><button onClick={() => setInvoiceOrder(null)} className="rounded-lg border border-[#e5dfd5] px-4 py-2 text-xs font-semibold">Close</button><button onClick={() => window.print()} className="rounded-lg bg-[#141618] px-4 py-2 text-xs font-semibold text-white">Print Invoice</button></div>
          </div>
        </div>
      )}
    </div>
  );
}
