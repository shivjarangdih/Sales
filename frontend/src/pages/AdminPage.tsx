import { useEffect, useState, useCallback, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Package, DollarSign, Percent, Boxes, ClipboardList,
  Building2, Users, Settings, LogOut, Plus, Trash2, Pencil, Printer,
  Download, ExternalLink, Palette, Mail, FileCheck2, Search, KeyRound,
  CheckCircle2, XCircle, Send, Upload, RefreshCw, ChevronDown, ChevronRight,
  Menu, X, ShieldCheck, Wallet, History, UserPlus, ShoppingBag, FileText, Copy, Truck, MapPin
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiRequest } from '../lib/api';
import { exportCsv, formatDate, formatDateTime, formatMoney, getEffectivePrice } from '../lib/format';
import {
  ALL_PERMISSIONS, getUserPermissions, hasPerm, isStaffRole, ROLE_META, STAFF_ROLES
} from '../lib/permissions';
import { ALL_DOC_TYPES, DOC_TYPE_META, generateDocNumber, orderToBillingDoc, vendorToBillingDoc } from '../lib/invoiceDefaults';
import { getEmailTemplate, renderEmailTemplate } from '../lib/emailDefaults';
import { getLatestTrackingEvent, getOrderStatusMeta, isActiveOrder, isCompletedOrder, ORDER_STATUSES } from '../lib/orderStatus';
import type {
  AuditLog, BillingDocument, ContactQuery, Coupon, Order, OrderSource, OrderTrackingEvent, OtpChallengeInfo, PermissionKey, Product, Review, RolePermissionsMap, User, UserRole, Vendor, VendorQuote
} from '../types';
import PageDesignerEditor from '../components/PageDesignerEditor';
import OfflineOrderModal from '../components/OfflineOrderModal';
import RoleRightsPanel from '../components/RoleRightsPanel';
import InvoiceDesignerPanel from '../components/InvoiceDesignerPanel';
import DocumentModal from '../components/DocumentModal';
import EmailSettingsPanel from '../components/EmailSettingsPanel';
import OrderTrackingModal from '../components/OrderTrackingModal';
import OtpVerifyForm from '../components/OtpVerifyForm';
import PendingActivationBanner from '../components/PendingActivationBanner';
import ActivateUserOtpModal from '../components/ActivateUserOtpModal';

type ViewId =
  | 'dashboard'
  | 'products-list' | 'product-post' | 'inventory' | 'pricing' | 'discounts'
  | 'vendors-list' | 'vendor-items' | 'vendor-quotes' | 'vendor-quote-new'
  | 'staff-list' | 'user-roles' | 'customers-list'
  | 'orders' | 'order-tracking' | 'documents' | 'invoice-designer' | 'contacts' | 'payouts'
  | 'designer' | 'categories' | 'reviews'
  | 'settings' | 'email-settings' | 'audit-logs' | 'my-profile';

interface SidebarGroup {
  id: string;
  label: string;
  icon: typeof LayoutDashboard;
  children: Array<{ id: ViewId; label: string; badge?: number }>;
}

const STATUS_CLS: Record<string, string> = {
  ACTIVE: 'bg-emerald-50 text-emerald-700', DELIVERED: 'bg-emerald-50 text-emerald-700', PAID: 'bg-emerald-50 text-emerald-700',
  APPROVED: 'bg-emerald-50 text-emerald-700', RESOLVED: 'bg-emerald-50 text-emerald-700', VIP: 'bg-amber-50 text-amber-800',
  SHIPPED: 'bg-blue-50 text-blue-700', MANUFACTURING: 'bg-blue-50 text-blue-700', CONFIRMED: 'bg-blue-50 text-blue-700',
  IN_PROGRESS: 'bg-blue-50 text-blue-700', PENDING: 'bg-amber-50 text-amber-700', PARTIAL: 'bg-amber-50 text-amber-700',
  NEW: 'bg-amber-50 text-amber-700', PAUSED: 'bg-amber-50 text-amber-700', CANCELLED: 'bg-red-50 text-red-700',
  BLOCKED: 'bg-red-50 text-red-700', DENIED: 'bg-red-50 text-red-700', REFUNDED: 'bg-red-50 text-red-700',
  DRAFT: 'bg-stone-100 text-stone-600', HIDDEN: 'bg-stone-100 text-stone-600',
  ADMIN: 'bg-amber-50 text-amber-800', MANAGER: 'bg-indigo-50 text-indigo-700', SUPERVISOR: 'bg-teal-50 text-teal-700',
  TELECALLER: 'bg-sky-50 text-sky-700', DESIGNER: 'bg-purple-50 text-purple-700', VENDOR: 'bg-blue-50 text-blue-700',
  CUSTOMER: 'bg-stone-100 text-stone-600',
  ONLINE: 'bg-blue-50 text-blue-700', OFFLINE_STORE: 'bg-amber-50 text-amber-800', PHONE_CALL: 'bg-teal-50 text-teal-700',
  WHATSAPP: 'bg-emerald-50 text-emerald-700', REFERRAL: 'bg-purple-50 text-purple-700', OTHER: 'bg-stone-100 text-stone-600'
};

const Badge = ({ value }: { value: string }) => (
  <span className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${STATUS_CLS[value] || 'bg-stone-100 text-stone-600'}`}>
    {value.replace('_', ' ')}
  </span>
);

const EMPTY_PROD_FORM = {
  id: '', name: '', sku: '', categoryId: 'home', vendorId: '', size: '20 ft',
  dimensions: '20 × 8 × 8.6 ft', material: 'Insulated Corten Steel',
  mrp: 380000, price: 325000, costPrice: 210000, stock: 5, lowStockThreshold: 2,
  status: 'ACTIVE' as Product['status'], badge: 'New', leadTime: '14–18 days',
  warranty: '10 Years Structural', image: '/assets/home-container.jpg',
  description: '', colorsText: 'Matte Charcoal|#282c30\nSage Matte|#7a8f7c',
  addonsText: 'Split AC (1.5T)|32000\nLED Cove Pack|18000', highlightsText: 'Weatherproof insulated shell\nPre-wired LED lighting',
  featured: false
};

export default function AdminPage({ defaultMode = 'admin' }: { defaultMode?: 'admin' | 'vendor' }) {
  const {
    user, demoMode, settings, pageContent, categories, products, coupons, reviews, demoOrders,
    vendors: storeVendors, contacts: storeContacts, vendorQuotes: storeVendorQuotes, localUsers, rolePermissions,
    auditLogs: storeAuditLogs, invoiceTemplate, billingDocs, emailSettings, emailLogs,
    login, verifyLoginOtp, resendLoginOtp, sendAccountActivationOtp, verifyAccountActivationOtp,
    logout, toast, saveRolePermissions, sendStatusEmail, setBillingDocs, logActivity,
    setLocalProducts, setLocalSettings, setLocalCategories, setLocalCoupons,
    setLocalReviews, setLocalVendors, setLocalContacts, setLocalVendorQuotes, setLocalUsers, setLocalOrders, resetDemoDatabase
  } = useStore();
  const navigate = useNavigate();

  const [view, setView] = useState<ViewId>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    products: true, vendors: true, staff: true, orders: true, pages: true, system: false,
    vproducts: true, vquotes: true, vorders: true, vaccount: false
  });

  const [loginEmail, setLoginEmail] = useState(defaultMode === 'vendor' ? 'vendor@adityadecor.in' : 'admin@adityadecor.in');
  const [loginPass, setLoginPass] = useState(defaultMode === 'vendor' ? 'vendor123' : 'admin123');
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginOtpChallenge, setLoginOtpChallenge] = useState<OtpChallengeInfo | null>(null);
  const [activatingUser, setActivatingUser] = useState<User | null>(null);

  // Live API-backed lists (used when VITE_API_URL is connected)
  const [apiProducts, setApiProducts] = useState<Product[]>(products);
  const [apiOrders, setApiOrders] = useState<Order[]>(demoOrders);
  const [apiVendors, setApiVendors] = useState<Vendor[]>(storeVendors);
  const [apiUsers, setApiUsers] = useState<Array<User & { password?: string }>>(localUsers);
  const [apiCoupons, setApiCoupons] = useState<Coupon[]>(coupons);
  const [apiContacts, setApiContacts] = useState<ContactQuery[]>(storeContacts);
  const [apiVendorQuotes, setApiVendorQuotes] = useState<VendorQuote[]>(storeVendorQuotes);
  const [apiReviews, setApiReviews] = useState<Review[]>(reviews);
  const [apiAuditLogs, setApiAuditLogs] = useState<AuditLog[]>(storeAuditLogs);
  const auditLogs = demoMode ? storeAuditLogs : apiAuditLogs;

  const isAdmin = user?.role === 'ADMIN';
  const isVendor = user?.role === 'VENDOR';
  const can = useCallback((perm: PermissionKey) => hasPerm(user, rolePermissions, perm), [user, rolePermissions]);

  const allProducts = demoMode ? products : apiProducts;
  const activeProducts = useMemo(() => (isVendor ? allProducts.filter((p) => p.vendorId === user?.vendorId) : allProducts), [allProducts, isVendor, user]);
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
  const activeReviews = demoMode ? reviews : apiReviews;
  const activeVendorQuotes = useMemo(() => {
    const base = demoMode ? storeVendorQuotes : apiVendorQuotes;
    return isVendor ? base.filter((q) => q.vendorId === user?.vendorId) : base;
  }, [demoMode, storeVendorQuotes, apiVendorQuotes, isVendor, user]);

  // Filters & search
  const [prodSearch, setProdSearch] = useState('');
  const [invSearch, setInvSearch] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const [contactSearch, setContactSearch] = useState('');
  const [orderSearch, setOrderSearch] = useState('');
  const [orderSourceFilter, setOrderSourceFilter] = useState('all');
  const [trackSearch, setTrackSearch] = useState('');
  const [trackStatusFilter, setTrackStatusFilter] = useState<'all' | 'active' | 'completed' | 'cancelled'>('all');
  const [trackingOrder, setTrackingOrder] = useState<Order | null>(null);
  const [docSearch, setDocSearch] = useState('');
  const [docTypeFilter, setDocTypeFilter] = useState('all');
  const [logSearch, setLogSearch] = useState('');
  const [logCategoryFilter, setLogCategoryFilter] = useState('all');
  const [logRange, setLogRange] = useState<'all' | 'today' | 'yesterday' | '7d' | '30d'>('all');
  const [selectedVendorFilter, setSelectedVendorFilter] = useState('all');

  // Forms & modals
  const [prodForm, setProdForm] = useState({ ...EMPTY_PROD_FORM });
  const [editingVendor, setEditingVendor] = useState<Partial<Vendor> | null>(null);
  const [editingContact, setEditingContact] = useState<Partial<ContactQuery> | null>(null);
  const [editingCustomer, setEditingCustomer] = useState<(Partial<User> & { password?: string }) | null>(null);
  const [showOfflineOrder, setShowOfflineOrder] = useState(false);
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [editingInvItem, setEditingInvItem] = useState<{
    id?: string; name: string; sku: string; categoryId: string; price: number; costPrice: number;
    stock: number; lowStockThreshold: number; status: Product['status']; size: string;
  } | null>(null);
  const [activeDoc, setActiveDoc] = useState<BillingDocument | null>(null);
  const [editingCreds, setEditingCreds] = useState<{
    id: string; name: string; email: string; password: string; role: UserRole; status: User['status'];
    vendorId: string | null; useCustomRights: boolean; customPermissions: PermissionKey[];
  } | null>(null);
  const [approveModal, setApproveModal] = useState<{ quote: VendorQuote; qty: number; sellingPrice: number; adminNote: string } | null>(null);
  const [denyModal, setDenyModal] = useState<{ quote: VendorQuote; adminNote: string } | null>(null);

  const [newUser, setNewUser] = useState({ name: '', email: '', password: '', role: 'DESIGNER' as UserRole, city: '', phone: '', vendorId: '' });
  const [newCoupon, setNewCoupon] = useState({ code: '', type: 'PERCENT' as 'PERCENT' | 'FIXED', value: 10, minOrder: 50000, categoryScope: 'all' });
  const [newCat, setNewCat] = useState({ name: '', description: '', discountPercent: 0, image: '/assets/home-container.jpg' });
  const [bulkScope, setBulkScope] = useState('all');
  const [bulkType, setBulkType] = useState<'pct' | 'flat'>('pct');
  const [bulkVal, setBulkVal] = useState('');
  const [vqForm, setVqForm] = useState({ productId: '', productName: '', categoryId: 'home', size: '20 ft', unitPrice: 240000, proposedQty: 5, image: '/assets/home-container.jpg', description: '', notes: '' });
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [settingsDraft, setSettingsDraft] = useState(settings);

  useEffect(() => { setSettingsDraft(settings); }, [settings]);

  const loadApiData = useCallback(async () => {
    if (demoMode || !user || !isStaffRole(user.role)) return;
    try {
      const [prods, ords, vnds, vqs] = await Promise.all([
        apiRequest<Product[]>('/api/products').catch(() => []),
        apiRequest<Order[]>('/api/orders').catch(() => []),
        apiRequest<Vendor[]>('/api/vendors').catch(() => []),
        apiRequest<VendorQuote[]>('/api/vendor-quotes').catch(() => [])
      ]);
      if (prods.length) setApiProducts(prods);
      if (ords.length) setApiOrders(ords);
      if (vnds.length) setApiVendors(vnds);
      if (vqs.length) setApiVendorQuotes(vqs);
      if (user.role !== 'VENDOR') {
        const [uList, cList, ctList, rList, ov] = await Promise.all([
          apiRequest<User[]>('/api/users').catch(() => []),
          apiRequest<Coupon[]>('/api/coupons').catch(() => []),
          apiRequest<ContactQuery[]>('/api/contacts').catch(() => []),
          apiRequest<Review[]>('/api/reviews').catch(() => []),
          apiRequest<{ auditLogs: AuditLog[] }>('/api/analytics/overview').catch(() => ({ auditLogs: [] }))
        ]);
        if (uList.length) setApiUsers(uList);
        if (cList.length) setApiCoupons(cList);
        if (ctList.length) setApiContacts(ctList);
        if (rList.length) setApiReviews(rList);
        if (ov.auditLogs?.length) setApiAuditLogs(ov.auditLogs);
      }
    } catch (err: any) { toast(err.message || 'Sync error', 'error'); }
  }, [demoMode, user, toast]);

  useEffect(() => {
    loadApiData();
    if (!demoMode && user) {
      const id = setInterval(loadApiData, 8000);
      return () => clearInterval(id);
    }
  }, [loadApiData, demoMode, user]);

  const finishPortalLogin = (u: User) => {
    if (u.role === 'CUSTOMER') {
      logout();
      toast('Staff, Designer, or Vendor account required.', 'error');
      return;
    }
    setLoginOtpChallenge(null);
    if (u.role === 'DESIGNER' && !Array.isArray(u.customPermissions)) { navigate('/designer'); return; }
    setView('dashboard');
    toast(
      u.accountActivated === false
        ? `Signed in as ${u.name} (Pending Admin OTP Activation — dimmed until activated)`
        : `Welcome, ${u.name}!`,
      u.accountActivated === false ? 'info' : 'success'
    );
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginBusy(true);
    try {
      const res = await login(loginEmail, loginPass);
      if (res.otpRequired) {
        setLoginOtpChallenge(res.challenge);
        toast(`6-digit OTP sent to ${res.challenge.email}`, 'info');
        return;
      }
      finishPortalLogin(res.user);
    } catch (err: any) { toast(err.message, 'error'); } finally { setLoginBusy(false); }
  };

  const handleVerifyLoginOtp = async (code: string) => {
    if (!loginOtpChallenge) return;
    setLoginBusy(true);
    try {
      const u = await verifyLoginOtp(loginOtpChallenge.challengeId, code);
      finishPortalLogin(u);
    } catch (err: any) { toast(err.message, 'error'); } finally { setLoginBusy(false); }
  };

  const handleResendLoginOtp = async () => {
    if (!loginOtpChallenge) return;
    const next = await resendLoginOtp(loginOtpChallenge.challengeId);
    setLoginOtpChallenge(next);
    toast(`New OTP sent to ${next.email}`, 'info');
  };

  if (!user || !isStaffRole(user.role)) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#111315] p-6">
        <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-2xl">
          <div className="mb-5 flex items-center gap-3">
            {pageContent.brandLogoUrl ? (
              <img src={pageContent.brandLogoUrl} alt={settings.storeName} className="h-10 w-10 rounded-xl border border-[#e5dfd5] bg-white object-contain p-0.5" />
            ) : (
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#141618] font-display text-xl font-bold text-[#e4c192]">{pageContent.brandLogoLetter || 'A'}</div>
            )}
            <div>
              <p className="font-bold leading-tight">{settings.storeName}</p>
              <p className="text-[11px] uppercase tracking-widest text-[#7a7f84]">{defaultMode === 'vendor' ? 'Vendor Portal' : 'Staff & Admin Console'}</p>
            </div>
          </div>
          <h1 className="font-display text-3xl font-bold">
            {loginOtpChallenge ? 'Verify Email OTP' : defaultMode === 'vendor' ? 'Vendor Sign In' : 'Staff Sign In'}
          </h1>
          {loginOtpChallenge ? (
            <div className="mt-5">
              <OtpVerifyForm
                challenge={loginOtpChallenge}
                busy={loginBusy}
                onVerify={handleVerifyLoginOtp}
                onResend={handleResendLoginOtp}
                onCancel={() => setLoginOtpChallenge(null)}
              />
            </div>
          ) : (
            <>
              <form onSubmit={handleLogin} className="mt-5 space-y-3">
                <input required type="email" value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} placeholder="Email" className="w-full rounded-xl border border-[#e5dfd5] bg-[#faf8f4] px-3.5 py-2.5 text-sm outline-none focus:border-[#b8864b]" />
                <input required type="password" value={loginPass} onChange={(e) => setLoginPass(e.target.value)} placeholder="Password" className="w-full rounded-xl border border-[#e5dfd5] bg-[#faf8f4] px-3.5 py-2.5 text-sm outline-none focus:border-[#b8864b]" />
                <button disabled={loginBusy} type="submit" className="w-full rounded-xl bg-[#141618] py-2.5 text-sm font-semibold text-white hover:bg-[#926632] cursor-pointer">
                  {loginBusy ? 'Signing in...' : 'Enter Portal'}
                </button>
              </form>
              <div className="mt-4 rounded-xl border border-[#e2d1b6] bg-[#f5ecdf] p-3 text-xs">
                <strong>Demo Staff Access (click to fill):</strong>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <button type="button" onClick={() => { setLoginEmail('admin@adityadecor.in'); setLoginPass('admin123'); }} className="rounded-lg border border-[#b8864b] bg-white px-2.5 py-1 font-semibold cursor-pointer">Admin</button>
                  <button type="button" onClick={() => { setLoginEmail('manager@adityadecor.in'); setLoginPass('manager123'); }} className="rounded-lg border border-[#b8864b] bg-white px-2.5 py-1 font-semibold cursor-pointer">Manager</button>
                  <button type="button" onClick={() => { setLoginEmail('supervisor@adityadecor.in'); setLoginPass('supervisor123'); }} className="rounded-lg border border-[#b8864b] bg-white px-2.5 py-1 font-semibold cursor-pointer">Supervisor</button>
                  <button type="button" onClick={() => { setLoginEmail('telecaller@adityadecor.in'); setLoginPass('telecaller123'); }} className="rounded-lg border border-[#b8864b] bg-white px-2.5 py-1 font-semibold cursor-pointer">Telecaller</button>
                  <button type="button" onClick={() => { setLoginEmail('designer@adityadecor.in'); setLoginPass('designer123'); }} className="rounded-lg border border-[#b8864b] bg-white px-2.5 py-1 font-semibold cursor-pointer">Designer</button>
                  <button type="button" onClick={() => { setLoginEmail('vendor@adityadecor.in'); setLoginPass('vendor123'); }} className="rounded-lg border border-[#b8864b] bg-white px-2.5 py-1 font-semibold cursor-pointer">Vendor</button>
                  <Link to="/" className="ml-auto self-center font-semibold text-[#926632] hover:underline">← Storefront</Link>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  const isPendingActivation = user.accountActivated === false;

  const pendingVendorQuotes = activeVendorQuotes.filter((q) => q.status === 'PENDING');
  const openContacts = activeContacts.filter((c) => c.status !== 'RESOLVED');
  const myVendorObj = activeVendors.find((v) => v.id === user.vendorId);

  const openCredsModal = (u: User) => {
    setEditingCreds({
      id: u.id,
      name: u.name,
      email: u.email,
      password: '',
      role: u.role,
      status: u.status,
      vendorId: u.vendorId,
      useCustomRights: Array.isArray(u.customPermissions),
      customPermissions: Array.isArray(u.customPermissions)
        ? [...u.customPermissions]
        : [...getUserPermissions(u, rolePermissions)]
    });
  };

  const staffGroups: SidebarGroup[] = ([
    {
      id: 'products', label: 'Product Management', icon: Package,
      children: [
        ...(can('products.view') ? [{ id: 'products-list' as ViewId, label: 'All Products & Pricing' }] : []),
        ...(can('products.manage') ? [{ id: 'product-post' as ViewId, label: 'Product Listing (Add New)' }] : []),
        ...(can('inventory.manage') ? [{ id: 'inventory' as ViewId, label: 'Inventory & Stock' }] : []),
        ...(can('pricing.manage') ? [{ id: 'pricing' as ViewId, label: 'Bulk Price Editor' }] : []),
        ...(can('discounts.manage') ? [{ id: 'discounts' as ViewId, label: 'Discounts & Coupons' }] : [])
      ]
    },
    {
      id: 'vendors', label: 'Vendor Management', icon: Building2,
      children: [
        ...(can('vendors.manage') ? [{ id: 'vendors-list' as ViewId, label: 'All Vendors (CRUD)' }] : []),
        ...(can('vendors.manage') ? [{ id: 'vendor-items' as ViewId, label: 'Vendor Listed Items' }] : []),
        ...(can('vendor_quotes.view') || can('vendor_quotes.approve') ? [{ id: 'vendor-quotes' as ViewId, label: 'Vendor Quotes', badge: pendingVendorQuotes.length }] : [])
      ]
    },
    {
      id: 'staff', label: 'Staff & User Roles', icon: Users,
      children: [
        ...(can('staff.manage') ? [{ id: 'staff-list' as ViewId, label: 'Staff Management' }] : []),
        ...(can('roles.manage') ? [{ id: 'user-roles' as ViewId, label: 'Roles & Rights Matrix' }] : []),
        ...(can('customers.view') || can('customers.create') ? [{ id: 'customers-list' as ViewId, label: 'Customers List' }] : [])
      ]
    },
    {
      id: 'orders', label: 'Orders & Inquiries', icon: ClipboardList,
      children: [
        ...(can('orders.view') || can('orders.create') ? [{ id: 'orders' as ViewId, label: 'Orders & Invoices' }] : []),
        ...(can('orders.view') || can('orders.manage') ? [{ id: 'order-tracking' as ViewId, label: 'Order Tracking', badge: activeOrders.filter((o) => isActiveOrder(o.status)).length || undefined }] : []),
        ...(can('orders.view') || can('orders.create') ? [{ id: 'documents' as ViewId, label: 'Documents & E-Way Bills', badge: billingDocs.length || undefined }] : []),
        ...(can('settings.manage') || can('orders.manage') ? [{ id: 'invoice-designer' as ViewId, label: 'Invoice Designer' }] : []),
        ...(can('contacts.manage') ? [{ id: 'contacts' as ViewId, label: 'Contact / Reach Us', badge: openContacts.length }] : [])
      ]
    },
    {
      id: 'pages', label: 'Page Management', icon: Palette,
      children: [
        ...(can('designer.edit') ? [{ id: 'designer' as ViewId, label: 'Edit Page Content' }] : []),
        ...(can('categories.manage') ? [{ id: 'categories' as ViewId, label: 'Categories & Menus' }] : []),
        ...(can('reviews.manage') ? [{ id: 'reviews' as ViewId, label: 'Reviews Moderation' }] : [])
      ]
    },
    {
      id: 'system', label: 'System & Logs', icon: Settings,
      children: [
        ...(can('settings.manage') ? [{ id: 'settings' as ViewId, label: 'Store Settings' }] : []),
        ...(can('settings.manage') ? [{ id: 'email-settings' as ViewId, label: 'Company Email & Alerts', badge: emailLogs.length || undefined }] : []),
        ...(can('audit.view') ? [{ id: 'audit-logs' as ViewId, label: 'Audit Logs' }] : []),
        { id: 'my-profile' as ViewId, label: 'My Credentials' }
      ]
    }
  ] as SidebarGroup[]).filter((g) => g.children.length > 0);

  const vendorGroups: SidebarGroup[] = ([
    {
      id: 'vproducts', label: 'Product Listing', icon: Package,
      children: [
        ...(can('products.view') ? [{ id: 'products-list' as ViewId, label: 'My Listed Products' }] : []),
        ...(can('products.manage') ? [{ id: 'product-post' as ViewId, label: 'Post New Product' }] : []),
        ...(can('inventory.manage') ? [{ id: 'inventory' as ViewId, label: 'My Stock & Inventory' }] : [])
      ]
    },
    {
      id: 'vquotes', label: 'Quotes to Admin', icon: FileCheck2,
      children: [
        ...(can('vendor_quotes.view') ? [{ id: 'vendor-quote-new' as ViewId, label: 'Send Quote to Admin' }, { id: 'vendor-quotes' as ViewId, label: 'Quote Status History', badge: pendingVendorQuotes.length }] : [])
      ]
    },
    {
      id: 'vorders', label: 'Orders & Payouts', icon: Wallet,
      children: [
        ...(can('orders.view') ? [{ id: 'orders' as ViewId, label: 'My Orders' }, { id: 'order-tracking' as ViewId, label: 'Order Tracking' }] : []),
        ...(can('payouts.view') ? [{ id: 'payouts' as ViewId, label: 'Payout Summary' }] : [])
      ]
    },
    {
      id: 'vaccount', label: 'Account', icon: KeyRound,
      children: [
        { id: 'my-profile' as ViewId, label: 'My Credentials' }
      ]
    }
  ] as SidebarGroup[]).filter((g) => g.children.length > 0);

  const groups = isVendor ? vendorGroups : staffGroups;
  const selectView = (id: ViewId) => {
    if (id === 'product-post' && view !== 'product-post') setProdForm({ ...EMPTY_PROD_FORM, vendorId: isVendor ? (user.vendorId || '') : (activeVendors[0]?.id || '') });
    setView(id);
    setSidebarOpen(false);
  };

  /* ===== Actions ===== */
  const openEditProduct = (p: Product) => {
    setProdForm({
      id: p.id, name: p.name, sku: p.sku, categoryId: p.categoryId, vendorId: p.vendorId || '',
      size: p.size, dimensions: p.dimensions, material: p.material,
      mrp: p.mrp, price: p.price, costPrice: p.costPrice || 0, stock: p.stock,
      lowStockThreshold: p.lowStockThreshold || 2, status: p.status, badge: p.badge || '',
      leadTime: p.leadTime || '14–18 days', warranty: p.warranty || '10 Years Structural',
      image: p.image, description: p.description || '',
      colorsText: (p.colors || []).map((c) => `${c.name}|${c.hex}`).join('\n'),
      addonsText: (p.addons || []).map((a) => `${a.name}|${a.price}`).join('\n'),
      highlightsText: (p.highlights || []).join('\n'),
      featured: Boolean(p.featured)
    });
    setView('product-post');
  };

  const saveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prodForm.name.trim() || !prodForm.sku.trim()) return toast('Product Name & SKU required.', 'error');
    const colors = prodForm.colorsText.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
      const [n, hex] = l.split('|'); return { name: (n || 'Standard').trim(), hex: (hex || '#282c30').trim() };
    });
    const addons = prodForm.addonsText.split('\n').map((l) => l.trim()).filter(Boolean).map((l, i) => {
      const [n, pr] = l.split('|'); return { id: `ad-${Date.now()}-${i}`, name: (n || 'Upgrade').trim(), price: Math.max(0, Number(pr || 0)) };
    });
    const highlights = prodForm.highlightsText.split('\n').map((l) => l.trim()).filter(Boolean);

    const payload = {
      sku: prodForm.sku.trim(), name: prodForm.name.trim(), categoryId: prodForm.categoryId,
      vendorId: isVendor ? user.vendorId : (prodForm.vendorId || activeVendors[0]?.id || null),
      size: prodForm.size, dimensions: prodForm.dimensions, material: prodForm.material,
      mrp: Number(prodForm.mrp || 0), price: Number(prodForm.price || 0), costPrice: Number(prodForm.costPrice || 0),
      stock: Number(prodForm.stock || 0), lowStockThreshold: Number(prodForm.lowStockThreshold || 2),
      status: prodForm.status, featured: prodForm.featured, badge: prodForm.badge,
      leadTime: prodForm.leadTime, warranty: prodForm.warranty, image: prodForm.image || '/assets/home-container.jpg',
      colors, addons, description: prodForm.description, highlights
    };

    try {
      if (!demoMode) {
        if (prodForm.id) await apiRequest(`/api/products/${prodForm.id}`, { method: 'PATCH', body: JSON.stringify(payload) });
        else await apiRequest('/api/products', { method: 'POST', body: JSON.stringify(payload) });
        await loadApiData();
      } else {
        const next: Product = {
          ...payload, id: prodForm.id || `prd-${Date.now()}`, rating: 4.8, reviewsCount: 0,
          vendor: activeVendors.find((v) => v.id === payload.vendorId) ? { id: payload.vendorId!, name: activeVendors.find((v) => v.id === payload.vendorId)!.name, city: activeVendors.find((v) => v.id === payload.vendorId)!.city } : null
        };
        setLocalProducts((prev) => prodForm.id ? prev.map((p) => (p.id === next.id ? next : p)) : [next, ...prev]);
      }
      toast(prodForm.id ? 'Product updated in real time!' : 'Product listed live on storefront!', 'success');
      setProdForm({ ...EMPTY_PROD_FORM });
      setView('products-list');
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
      toast('Stock updated live', 'success');
    } catch (err: any) { toast(err.message, 'error'); }
  };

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
        setProdForm((p) => ({ ...p, image: c.toDataURL('image/jpeg', 0.8) }));
      };
      img.src = String(ev.target?.result || '');
    };
    r.readAsDataURL(f);
  };

  const submitVendorQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosenProd = vqForm.productId ? allProducts.find((p) => p.id === vqForm.productId) : null;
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
      else setLocalVendorQuotes((prev) => [{
        id: `vq-${Date.now()}`, quoteNumber: 'VQ-2026-' + Math.floor(200 + Math.random() * 799),
        vendorId: user.vendorId || 'unknown', vendorName: myVendorObj?.name || user.name,
        ...payload, approvedQty: 0, status: 'PENDING', adminNote: '', createdAt: new Date().toISOString()
      }, ...prev]);
      toast('Quote sent to Admin in real time!', 'success');
      setVqForm({ productId: '', productName: '', categoryId: 'home', size: '20 ft', unitPrice: 240000, proposedQty: 5, image: '/assets/home-container.jpg', description: '', notes: '' });
      setView('vendor-quotes');
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const confirmApproveQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approveModal) return;
    const qty = Math.floor(Number(approveModal.qty));
    if (!qty || qty < 1) return toast('Select at least 1 product to approve.', 'error');
    const q = approveModal.quote;
    try {
      if (!demoMode) {
        await apiRequest(`/api/vendor-quotes/${q.id}/approve`, { method: 'POST', body: JSON.stringify({ approvedQty: qty, sellingPrice: approveModal.sellingPrice, adminNote: approveModal.adminNote }) });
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
            image: q.image || '/assets/home-container.jpg', colors: [{ name: 'Matte Charcoal', hex: '#282c30' }],
            addons: [], description: q.description || q.notes || 'Approved vendor supply container.', highlights: ['Verified vendor supply']
          }, ...prev]);
        }
        setLocalVendors((prev) => prev.map((v) => v.id === q.vendorId ? { ...v, pendingPayout: v.pendingPayout + q.unitPrice * qty } : v));
      }
      const vObj = activeVendors.find((v) => v.id === q.vendorId);
      if (vObj?.email) {
        const rendered = renderEmailTemplate(getEmailTemplate(emailSettings, 'vendorQuoteDecision'), {
          vendor_name: vObj.contactPerson || vObj.name,
          quote_number: q.quoteNumber,
          product_name: q.productName,
          decision: 'APPROVED',
          qty,
          amount: formatMoney(q.unitPrice * qty, settings.currency),
          note: approveModal.adminNote || 'Approved for supply',
          company_name: settings.storeName,
          signature: emailSettings.signature
        });
        sendStatusEmail({
          toEmail: vObj.email,
          subject: rendered.subject,
          body: rendered.body,
          event: 'vendor_quote_approved',
          triggerKey: 'vendorQuoteDecision'
        });
      }
      logActivity(`Approved vendor quote ${q.quoteNumber} (${qty} units)`, 'quotes');
      toast(`Approved ${qty} unit(s)! Stock, payout & vendor email synced.`, 'success');
      setApproveModal(null);
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const confirmDenyQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!denyModal) return;
    try {
      if (!demoMode) { await apiRequest(`/api/vendor-quotes/${denyModal.quote.id}/deny`, { method: 'POST', body: JSON.stringify({ adminNote: denyModal.adminNote }) }); await loadApiData(); }
      else setLocalVendorQuotes((prev) => prev.map((x) => x.id === denyModal.quote.id ? { ...x, status: 'DENIED', approvedQty: 0, adminNote: denyModal.adminNote } : x));
      const vObj = activeVendors.find((v) => v.id === denyModal.quote.vendorId);
      if (vObj?.email) {
        const rendered = renderEmailTemplate(getEmailTemplate(emailSettings, 'vendorQuoteDecision'), {
          vendor_name: vObj.contactPerson || vObj.name,
          quote_number: denyModal.quote.quoteNumber,
          product_name: denyModal.quote.productName,
          decision: 'DENIED',
          qty: 0,
          amount: formatMoney(0, settings.currency),
          note: denyModal.adminNote || 'Not approved at this time',
          company_name: settings.storeName,
          signature: emailSettings.signature
        });
        sendStatusEmail({
          toEmail: vObj.email,
          subject: rendered.subject,
          body: rendered.body,
          event: 'vendor_quote_denied',
          triggerKey: 'vendorQuoteDecision'
        });
      }
      logActivity(`Denied vendor quote ${denyModal.quote.quoteNumber}`, 'quotes');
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
      address: (editingVendor.address || '').trim(),
      gstin: (editingVendor.gstin || '').trim().toUpperCase(),
      pan: (editingVendor.pan || '').trim().toUpperCase(),
      stateName: (editingVendor.stateName || '').trim(),
      stateCode: (editingVendor.stateCode || '').trim(),
      pincode: (editingVendor.pincode || '').trim(),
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
      toast('Vendor saved live!', 'success');
      setEditingVendor(null);
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const settleVendor = async (id: string) => {
    try {
      const target = activeVendors.find((v) => v.id === id);
      const settledAmt = target?.pendingPayout || 0;
      if (!demoMode) { await apiRequest(`/api/vendors/${id}/settle`, { method: 'POST' }); await loadApiData(); }
      else setLocalVendors((prev) => prev.map((v) => v.id === id ? { ...v, totalPayout: v.totalPayout + v.pendingPayout, pendingPayout: 0 } : v));
      if (target?.email && settledAmt > 0) {
        const rendered = renderEmailTemplate(getEmailTemplate(emailSettings, 'vendorPayoutSettled'), {
          vendor_name: target.contactPerson || target.name,
          amount: formatMoney(settledAmt, settings.currency),
          upi_ref: target.upiRef || 'Bank Transfer',
          company_name: settings.storeName,
          signature: emailSettings.signature
        });
        sendStatusEmail({
          toEmail: target.email,
          subject: rendered.subject,
          body: rendered.body,
          event: 'vendor_payout',
          triggerKey: 'vendorPayoutSettled'
        });
      }
      logActivity(`Settled vendor payout for ${target?.name || id} (${formatMoney(settledAmt, settings.currency)})`, 'vendors');
      toast('Vendor payout settled!', 'success');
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

  const saveContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingContact?.name?.trim() || !editingContact?.email?.trim() || !editingContact?.message?.trim()) {
      return toast('Name, email, and message are required.', 'error');
    }
    const payload = {
      name: editingContact.name.trim(),
      email: editingContact.email.trim(),
      phone: (editingContact.phone || '').trim(),
      subject: (editingContact.subject || 'General Inquiry').trim(),
      message: editingContact.message.trim(),
      status: (editingContact.status || 'NEW') as ContactQuery['status'],
      adminNote: (editingContact.adminNote || '').trim()
    };
    try {
      if (!demoMode) {
        if (editingContact.id) {
          await apiRequest(`/api/contacts/${editingContact.id}`, { method: 'PATCH', body: JSON.stringify(payload) });
        } else {
          const created = await apiRequest<ContactQuery>('/api/contacts', {
            method: 'POST',
            body: JSON.stringify({
              name: payload.name, email: payload.email, phone: payload.phone,
              subject: payload.subject, message: payload.message
            })
          });
          if (payload.status !== 'NEW' || payload.adminNote) {
            await apiRequest(`/api/contacts/${created.id}`, {
              method: 'PATCH',
              body: JSON.stringify({ status: payload.status, adminNote: payload.adminNote })
            });
          }
        }
        await loadApiData();
      } else {
        if (editingContact.id) {
          setLocalContacts((prev) => prev.map((x) => x.id === editingContact.id ? { ...x, ...payload } : x));
        } else {
          setLocalContacts((prev) => [{
            id: `ct-${Date.now()}`,
            ...payload,
            createdAt: new Date().toISOString()
          }, ...prev]);
        }
      }
      if (payload.email) {
        const rendered = renderEmailTemplate(getEmailTemplate(emailSettings, 'contactUpdates'), {
          customer_name: payload.name,
          subject: payload.subject,
          status: payload.status,
          note: payload.adminNote || 'Inquiry received and logged by our team.',
          company_name: settings.storeName,
          signature: emailSettings.signature
        });
        sendStatusEmail({
          toEmail: payload.email,
          subject: rendered.subject,
          body: rendered.body,
          event: 'contact_update',
          triggerKey: 'contactUpdates'
        });
      }
      logActivity(`${editingContact.id ? 'Updated' : 'Added'} contact query from ${payload.name} (${payload.status})`, 'contacts');
      toast(editingContact.id ? 'Contact updated live!' : 'Contact added live!', 'success');
      setEditingContact(null);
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
          password: newUser.password, role: newUser.role, status: 'ACTIVE', city: newUser.city, phone: newUser.phone,
          vendorId: newUser.vendorId || null, totalOrders: 0, totalSpent: 0,
          accountActivated: false, activatedAt: null, joinedAt: new Date().toISOString()
        }, ...prev]);
      }
      logActivity(`Created staff ${newUser.role}: ${newUser.email} (pending Admin OTP activation)`, 'security');
      toast(`Added ${newUser.role}: ${newUser.name} (Pending Email OTP Activation)`, 'success');
      setNewUser({ name: '', email: '', password: '', role: 'DESIGNER', city: '', phone: '', vendorId: '' });
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const saveCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCreds) return;
    const patch: any = {
      name: editingCreds.name.trim(),
      email: editingCreds.email.trim().toLowerCase(),
      role: editingCreds.role,
      status: editingCreds.status,
      vendorId: editingCreds.vendorId || null,
      customPermissions: editingCreds.role === 'ADMIN' ? null : (editingCreds.useCustomRights ? editingCreds.customPermissions : null)
    };
    if (editingCreds.password.trim()) patch.password = editingCreds.password.trim();
    try {
      if (!demoMode) { await apiRequest(`/api/users/${editingCreds.id}`, { method: 'PATCH', body: JSON.stringify(patch) }); await loadApiData(); }
      else setLocalUsers((prev) => prev.map((u) => u.id === editingCreds.id ? { ...u, ...patch, password: patch.password || u.password } : u));
      toast('Credentials & rights updated live!', 'success');
      setEditingCreds(null);
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const saveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCustomer?.name?.trim() || !editingCustomer?.phone?.trim()) {
      return toast('Customer name and phone are required.', 'error');
    }
    const cleanEmail = editingCustomer.email?.trim()
      ? editingCustomer.email.trim().toLowerCase()
      : `offline-${editingCustomer.phone.replace(/\D/g, '') || Date.now()}@adityadecor.local`;
    const payload: any = {
      name: editingCustomer.name.trim(),
      email: cleanEmail,
      phone: editingCustomer.phone.trim(),
      city: (editingCustomer.city || '').trim(),
      address: (editingCustomer.address || '').trim(),
      companyName: (editingCustomer.companyName || '').trim(),
      gstin: (editingCustomer.gstin || '').trim().toUpperCase(),
      pan: (editingCustomer.pan || '').trim().toUpperCase(),
      stateName: (editingCustomer.stateName || '').trim(),
      stateCode: (editingCustomer.stateCode || '').trim(),
      pincode: (editingCustomer.pincode || '').trim(),
      source: editingCustomer.source || 'OFFLINE_STORE',
      notes: (editingCustomer.notes || '').trim(),
      status: editingCustomer.status || 'ACTIVE',
      role: 'CUSTOMER' as UserRole,
      vendorId: null
    };
    if (editingCustomer.password?.trim()) payload.password = editingCustomer.password.trim();
    try {
      if (!demoMode) {
        if (editingCustomer.id) await apiRequest(`/api/users/${editingCustomer.id}`, { method: 'PATCH', body: JSON.stringify(payload) });
        else await apiRequest('/api/users', { method: 'POST', body: JSON.stringify(payload) });
        await loadApiData();
      } else {
        if (editingCustomer.id) {
          setLocalUsers((prev) => prev.map((u) => u.id === editingCustomer.id ? { ...u, ...payload, password: payload.password || u.password } : u));
        } else {
          if (localUsers.some((u) => u.email.toLowerCase() === cleanEmail)) {
            return toast('A customer with this email already exists.', 'error');
          }
          setLocalUsers((prev) => [{
            id: `usr-${Date.now()}`,
            ...payload,
            password: payload.password || 'user123',
            totalOrders: 0,
            totalSpent: 0,
            accountActivated: false,
            activatedAt: null,
            joinedAt: new Date().toISOString()
          }, ...prev]);
        }
      }
      logActivity(`${editingCustomer.id ? 'Updated' : 'Added'} customer ${payload.name}${payload.gstin ? ` (GST: ${payload.gstin})` : ''}`, 'users');
      if (!editingCustomer.id && !cleanEmail.endsWith('@adityadecor.local')) {
        const rendered = renderEmailTemplate(getEmailTemplate(emailSettings, 'customerSignup'), {
          customer_name: payload.name,
          email: cleanEmail,
          gstin: payload.gstin || 'Not provided',
          company_name: settings.storeName,
          signature: emailSettings.signature
        });
        sendStatusEmail({
          toEmail: cleanEmail,
          subject: rendered.subject,
          body: rendered.body,
          event: 'customer_signup',
          triggerKey: 'customerSignup'
        });
      }
      toast(editingCustomer.id ? 'Customer updated live!' : 'Offline customer added live!', 'success');
      setEditingCustomer(null);
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const handleCreateOfflineOrder = async (payload: {
    id?: string; userId: string | null; saveCustomer: boolean; customerName: string; customerEmail: string;
    customerPhone: string; customerGstin: string; customerCity: string; shippingAddress: string; orderSource: OrderSource;
    paymentMethod: string; paymentStatus: Order['paymentStatus']; status: Order['status'];
    discount: number; shipping: number; taxRate: number; couponCode: string; notes: string;
    items: Array<{ productId: string; name: string; color: string; unitPrice: number; qty: number }>;
    subtotal: number; tax: number; total: number;
  }) => {
    const email = payload.customerEmail || `offline-${payload.customerPhone.replace(/\D/g, '') || Date.now()}@adityadecor.local`;
    try {
      if (payload.id) {
        if (!demoMode) {
          await apiRequest(`/api/orders/${payload.id}`, {
            method: 'PATCH',
            body: JSON.stringify({
              customerName: payload.customerName, customerEmail: email, customerPhone: payload.customerPhone,
              customerGstin: payload.customerGstin, shippingAddress: payload.shippingAddress,
              orderSource: payload.orderSource, paymentMethod: payload.paymentMethod,
              paymentStatus: payload.paymentStatus, status: payload.status,
              discount: payload.discount, shipping: payload.shipping, tax: payload.tax,
              subtotal: payload.subtotal, total: payload.total, notes: payload.notes
            })
          });
          await loadApiData();
        } else {
          setLocalOrders((prev) => prev.map((o) => o.id === payload.id ? {
            ...o,
            customerName: payload.customerName, customerEmail: email, customerPhone: payload.customerPhone,
            customerGstin: payload.customerGstin, shippingAddress: payload.shippingAddress,
            orderSource: payload.orderSource, paymentMethod: payload.paymentMethod,
            paymentStatus: payload.paymentStatus, status: payload.status,
            discount: payload.discount, shipping: payload.shipping, tax: payload.tax,
            subtotal: payload.subtotal, total: payload.total, couponCode: payload.couponCode, notes: payload.notes,
            items: payload.items.map((i) => ({ productId: i.productId, name: i.name, color: i.color, addons: [], unitPrice: i.unitPrice, qty: i.qty }))
          } : o));
        }
        logActivity(`Modified order for ${payload.customerName} (${payload.orderSource})`, 'orders');
        toast('Order updated live!', 'success');
        setEditingOrder(null);
        return;
      }

      let linkedUserId = payload.userId;
      if (!demoMode) {
        if (!linkedUserId && payload.saveCustomer) {
          try {
            const c = await apiRequest<User>('/api/users', {
              method: 'POST',
              body: JSON.stringify({
                name: payload.customerName, email, phone: payload.customerPhone,
                city: payload.customerCity, address: payload.shippingAddress,
                source: payload.orderSource, role: 'CUSTOMER', status: 'ACTIVE'
              })
            });
            linkedUserId = c.id;
          } catch { /* existing email; proceed with order */ }
        }
        await apiRequest('/api/orders/manual', {
          method: 'POST',
          body: JSON.stringify({
            userId: linkedUserId,
            customerName: payload.customerName, customerEmail: email,
            customerPhone: payload.customerPhone, customerGstin: payload.customerGstin,
            shippingAddress: payload.shippingAddress,
            orderSource: payload.orderSource, paymentMethod: payload.paymentMethod,
            paymentStatus: payload.paymentStatus, status: payload.status,
            discount: payload.discount, shipping: payload.shipping, taxRate: payload.taxRate,
            couponCode: payload.couponCode, notes: payload.notes,
            items: payload.items.map((i) => ({ productId: i.productId, color: i.color, unitPrice: i.unitPrice, qty: i.qty }))
          })
        });
        await loadApiData();
      } else {
        if (!linkedUserId && payload.saveCustomer) {
          const existing = localUsers.find((u) => u.email.toLowerCase() === email.toLowerCase());
          if (existing) {
            linkedUserId = existing.id;
          } else {
            const newId = `usr-${Date.now()}`;
            linkedUserId = newId;
            setLocalUsers((prev) => [{
              id: newId, name: payload.customerName, email, password: 'user123',
              role: 'CUSTOMER', status: 'ACTIVE', phone: payload.customerPhone,
              city: payload.customerCity, address: payload.shippingAddress,
              source: payload.orderSource, vendorId: null, totalOrders: 1, totalSpent: payload.total,
              joinedAt: new Date().toISOString()
            }, ...prev]);
          }
        } else if (linkedUserId) {
          setLocalUsers((prev) => prev.map((u) => u.id === linkedUserId ? {
            ...u, totalOrders: (u.totalOrders || 0) + 1, totalSpent: (u.totalSpent || 0) + payload.total
          } : u));
        }

        const newOrder: Order = {
          id: `ord-${Date.now()}`,
          orderNumber: 'ORD-2026-' + Math.floor(4100 + Math.random() * 5800),
          userId: linkedUserId,
          customerName: payload.customerName,
          customerEmail: email,
          customerPhone: payload.customerPhone,
          customerGstin: payload.customerGstin,
          shippingAddress: payload.shippingAddress,
          orderSource: payload.orderSource,
          subtotal: payload.subtotal,
          discount: payload.discount,
          couponCode: payload.couponCode,
          tax: payload.tax,
          shipping: payload.shipping,
          total: payload.total,
          paymentMethod: payload.paymentMethod,
          paymentStatus: payload.paymentStatus,
          status: payload.status,
          notes: payload.notes,
          trackingLocation: payload.orderSource.replace(/_/g, ' '),
          trackingEvents: [{
            id: `trk-${Date.now()}`,
            status: payload.status,
            location: payload.orderSource.replace(/_/g, ' '),
            note: `Order created (${payload.orderSource.replace(/_/g, ' ')}).`,
            timestamp: new Date().toISOString(),
            updatedBy: user.name
          }],
          createdAt: new Date().toISOString(),
          items: payload.items.map((i) => ({
            productId: i.productId, name: i.name, color: i.color, addons: [], unitPrice: i.unitPrice, qty: i.qty
          }))
        };
        setLocalOrders((prev) => [newOrder, ...prev]);
        setLocalProducts((prev) => prev.map((p) => {
          const sold = payload.items.filter((i) => i.productId === p.id).reduce((s, i) => s + i.qty, 0);
          return sold > 0 ? { ...p, stock: Math.max(0, p.stock - sold) } : p;
        }));
      }
      logActivity(`Created ${payload.orderSource} order for ${payload.customerName} (${formatMoney(payload.total, settings.currency)})`, 'orders');
      const renderedOrderEmail = renderEmailTemplate(getEmailTemplate(emailSettings, 'orderPlaced'), {
        customer_name: payload.customerName,
        order_number: 'NEW-ORDER',
        channel: payload.orderSource.replace('_', ' '),
        amount: formatMoney(payload.total, settings.currency),
        payment_status: `${payload.paymentStatus} (${payload.paymentMethod})`,
        status: payload.status,
        gstin: payload.customerGstin || '—',
        company_name: settings.storeName,
        signature: emailSettings.signature
      });
      sendStatusEmail({
        toEmail: email,
        subject: renderedOrderEmail.subject,
        body: renderedOrderEmail.body,
        event: 'order_placed',
        triggerKey: 'orderPlaced',
        ccAdmin: true
      });
      toast('Offline order created & stock updated live!', 'success');
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const handleSaveRightsMatrix = async (next: RolePermissionsMap) => {
    try {
      await saveRolePermissions(next);
      logActivity('Updated Role Rights & Permissions Matrix', 'roles');
      toast('Role rights & permissions updated live!', 'success');
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const updateUserRoleQuick = async (id: string, role: UserRole) => {
    try {
      if (!demoMode) { await apiRequest(`/api/users/${id}`, { method: 'PATCH', body: JSON.stringify({ role }) }); await loadApiData(); }
      else setLocalUsers((prev) => prev.map((u) => u.id === id ? { ...u, role } : u));
      toast(`Role changed to ${role}`, 'success');
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const deleteUser = async (id: string) => {
    if (id === user.id) return toast('Cannot delete your active account.', 'error');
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
    if (pwForm.newPassword.length < 6) return toast('Minimum 6 characters.', 'error');
    try {
      if (!demoMode) await apiRequest('/api/auth/change-password', { method: 'PATCH', body: JSON.stringify({ currentPassword: pwForm.currentPassword, newPassword: pwForm.newPassword }) });
      else {
        const me = localUsers.find((u) => u.id === user.id);
        if (!me || me.password !== pwForm.currentPassword) return toast('Current password incorrect.', 'error');
        setLocalUsers((prev) => prev.map((u) => u.id === user.id ? { ...u, password: pwForm.newPassword } : u));
      }
      toast('Password updated!', 'success');
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const staffList = activeUsers.filter((u) => u.role !== 'CUSTOMER');
  const customerList = activeUsers.filter((u) => u.role === 'CUSTOMER');
  const filteredCustomers = customerList.filter((u) => !userSearch.trim() || `${u.name} ${u.email} ${u.city} ${u.phone}`.toLowerCase().includes(userSearch.trim().toLowerCase()));
  const filteredStaff = staffList.filter((u) => !userSearch.trim() || `${u.name} ${u.email} ${u.role} ${u.city}`.toLowerCase().includes(userSearch.trim().toLowerCase()));
  const filteredProds = activeProducts.filter((p) => !prodSearch.trim() || `${p.name} ${p.sku} ${p.categoryId}`.toLowerCase().includes(prodSearch.trim().toLowerCase()));
  const filteredContacts = activeContacts.filter((c) => !contactSearch.trim() || `${c.name} ${c.email} ${c.subject} ${c.message}`.toLowerCase().includes(contactSearch.trim().toLowerCase()));
  const vendorListedItems = selectedVendorFilter === 'all' ? allProducts : allProducts.filter((p) => p.vendorId === selectedVendorFilter);
  const totalRevenue = activeOrders.filter((o) => o.status !== 'CANCELLED').reduce((s, o) => s + o.total, 0);

  return (
    <div className="flex min-h-screen bg-[#f4f2ee]">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && <div className="fixed inset-0 z-30 bg-black/50 md:hidden" onClick={() => setSidebarOpen(false)} />}

      {/* Left Sidebar with Grouped Collapsible Sub-Menus (always visible at md: 768px+!) */}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-[252px] shrink-0 flex-col bg-[#111315] text-[#c4c9cf] transition-transform md:sticky md:top-0 md:h-screen md:translate-x-0 no-print ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-4 text-white">
          <div className="flex items-center gap-2.5">
            {pageContent.brandLogoUrl ? (
              <img src={pageContent.brandLogoUrl} alt={settings.storeName} className="h-9 w-9 rounded-lg border border-white/15 bg-white object-contain p-0.5" />
            ) : (
              <div className="grid h-9 w-9 place-items-center rounded-lg border border-[#e4c192]/35 bg-[#1c1f22] font-display text-lg font-bold text-[#e4c192]">{pageContent.brandLogoLetter || 'A'}</div>
            )}
            <div className="leading-tight">
              <strong className="block font-display text-lg">{settings.storeName}</strong>
              <span className="text-[10px] uppercase tracking-widest text-[#e4c192]">{ROLE_META[user.role].label} Menu</span>
            </div>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="rounded p-1 hover:bg-white/10 md:hidden"><X className="h-4 w-4" /></button>
        </div>

        <nav className={`flex-1 overflow-y-auto px-2.5 py-3 space-y-1 ${isPendingActivation ? 'opacity-35 pointer-events-none select-none' : ''}`}>
          <button
            onClick={() => selectView('dashboard')}
            className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-xs font-semibold transition cursor-pointer ${
              view === 'dashboard' ? 'bg-[#b8864b] text-white' : 'hover:bg-white/5 hover:text-white'
            }`}
          >
            <LayoutDashboard className="h-4 w-4" />
            <span>{isVendor ? 'Vendor Dashboard' : 'Dashboard Overview'}</span>
          </button>

          {groups.map((grp) => {
            const Icon = grp.icon;
            const expanded = Boolean(openGroups[grp.id]);
            const hasActiveChild = grp.children.some((c) => c.id === view);
            const totalBadge = grp.children.reduce((s, c) => s + (c.badge || 0), 0);
            return (
              <div key={grp.id} className="pt-1">
                <button
                  onClick={() => setOpenGroups((prev) => ({ ...prev, [grp.id]: !prev[grp.id] }))}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-semibold transition cursor-pointer ${
                    hasActiveChild ? 'bg-white/8 text-white' : 'hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 text-[#e4c192]" />
                    <span>{grp.label}</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    {!expanded && totalBadge > 0 && <span className="rounded-full bg-[#b8864b] px-1.5 py-0.5 text-[9px] font-bold text-white">{totalBadge}</span>}
                    {expanded ? <ChevronDown className="h-3.5 w-3.5 opacity-70" /> : <ChevronRight className="h-3.5 w-3.5 opacity-70" />}
                  </span>
                </button>
                {expanded && (
                  <div className="ml-4 mt-0.5 space-y-0.5 border-l border-white/10 pl-2.5">
                    {grp.children.map((ch) => (
                      <button
                        key={ch.id}
                        onClick={() => selectView(ch.id)}
                        className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-[12px] transition cursor-pointer ${
                          view === ch.id ? 'bg-[#1f2328] font-semibold text-[#e4c192]' : 'text-[#9fa6ae] hover:bg-white/5 hover:text-white'
                        }`}
                      >
                        <span>{ch.label}</span>
                        {ch.badge && ch.badge > 0 ? <span className="rounded-full bg-[#b8864b] px-1.5 py-0.5 text-[9px] font-bold text-white">{ch.badge}</span> : null}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="space-y-2 border-t border-white/10 p-3">
          <Link to="/" className="flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/5 py-2 text-xs font-semibold text-white hover:bg-white/10">
            <ExternalLink className="h-3.5 w-3.5" /> View Storefront
          </Link>
          <button onClick={logout} className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-red-900/30 py-2 text-xs font-semibold text-red-200 hover:bg-red-900/50 cursor-pointer">
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {isPendingActivation && <PendingActivationBanner user={user} onSignOut={logout} />}
        <div className={isPendingActivation ? 'flex min-w-0 flex-1 flex-col opacity-40 grayscale-[40%] pointer-events-none select-none' : 'flex min-w-0 flex-1 flex-col'}>
        <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-[#e5dfd5] bg-white px-5 py-3.5 no-print">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="rounded-lg border border-[#e5dfd5] p-2 md:hidden"><Menu className="h-4 w-4" /></button>
            <div>
              <h1 className="font-display text-2xl font-bold capitalize leading-tight">{view.replace(/-/g, ' ')}</h1>
              <p className="flex items-center gap-1.5 text-[11px] font-medium text-[#2e6b4f]">
                <RefreshCw className="h-3 w-3" /> {demoMode ? 'Real-Time Sync Active (all tabs & roles)' : 'Live MySQL Real-Time Sync'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[#f5ecdf] px-3 py-1 text-xs font-bold text-[#926632]">{user.name} ({ROLE_META[user.role].label})</span>
            {view === 'orders' && can('orders.create') && (
              <button onClick={() => { setEditingOrder(null); setShowOfflineOrder(true); }} className="inline-flex items-center gap-1.5 rounded-lg bg-[#b8864b] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#926632] cursor-pointer">
                <ShoppingBag className="h-3.5 w-3.5" /> Add Offline Order
              </button>
            )}
            {view === 'products-list' && can('products.manage') && (
              <button onClick={() => selectView('product-post')} className="inline-flex items-center gap-1.5 rounded-lg bg-[#b8864b] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#926632] cursor-pointer">
                <Plus className="h-4 w-4" /> Add Product
              </button>
            )}
            {view === 'inventory' && can('inventory.manage') && (
              <button onClick={() => setEditingInvItem({ name: '', sku: '', categoryId: categories[0]?.id || 'home', price: 250000, costPrice: 170000, stock: 5, lowStockThreshold: 2, status: 'ACTIVE', size: '20 ft' })} className="inline-flex items-center gap-1.5 rounded-lg bg-[#b8864b] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#926632] cursor-pointer">
                <Plus className="h-4 w-4" /> Add Inventory Item
              </button>
            )}
            {view === 'documents' && (can('orders.create') || can('orders.manage')) && (
              <button onClick={() => setActiveDoc({
                id: `doc-${Date.now()}`, docNumber: generateDocNumber('TAX_INVOICE'), docType: 'TAX_INVOICE',
                docDate: new Date().toISOString().slice(0, 10), customerName: '', customerEmail: '', customerPhone: '',
                customerAddress: '', customerGstin: '', placeOfSupply: `${invoiceTemplate.stateName} (${invoiceTemplate.stateCode})`,
                orderSource: 'OFFLINE_STORE', taxMode: 'INTRA', paymentTerms: 'Due on Delivery', paymentMethod: 'Bank Transfer / NEFT',
                ewayBillNo: '', ewayValidUntil: '', vehicleNo: '', transporterName: '', transporterId: '', lrNumber: '', distanceKm: '',
                supplyType: 'Outward Supply', items: [{ name: '', hsnCode: '9406', qty: 1, unitPrice: 0, taxPercent: settings.taxRate || 18 }],
                discount: 0, shipping: 0, subtotal: 0, tax: 0, total: 0, notes: '', status: 'DRAFT', createdAt: new Date().toISOString()
              })} className="inline-flex items-center gap-1.5 rounded-lg bg-[#b8864b] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#926632] cursor-pointer">
                <Plus className="h-4 w-4" /> New Document / E-Way
              </button>
            )}
          </div>
        </header>

        <main className="p-5 sm:p-6 space-y-5">
          {/* OVERVIEW */}
          {view === 'dashboard' && (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-xl border border-[#e5dfd5] bg-white p-4"><p className="text-[11px] font-bold uppercase text-[#7a7f84]">Revenue</p><p className="font-display text-3xl font-bold">{formatMoney(totalRevenue, settings.currency)}</p><p className="text-xs text-[#7a7f84]">{activeOrders.length} orders</p></div>
                <div className="rounded-xl border border-[#e5dfd5] bg-white p-4 cursor-pointer hover:border-[#b8864b]" onClick={() => selectView('products-list')}><p className="text-[11px] font-bold uppercase text-[#7a7f84]">{isVendor ? 'My Listed Products' : 'Total Products'}</p><p className="font-display text-3xl font-bold">{activeProducts.length}</p><p className="text-xs text-[#2e6b4f] font-semibold">Manage products →</p></div>
                <div className="rounded-xl border border-[#e5dfd5] bg-white p-4 cursor-pointer hover:border-[#b8864b]" onClick={() => selectView('vendor-quotes')}><p className="text-[11px] font-bold uppercase text-[#7a7f84]">Pending Vendor Quotes</p><p className="font-display text-3xl font-bold text-amber-700">{pendingVendorQuotes.length}</p><p className="text-xs text-[#7a7f84]">Review quotes →</p></div>
                <div className="rounded-xl border border-[#e5dfd5] bg-white p-4 cursor-pointer hover:border-[#b8864b]" onClick={() => selectView(isAdmin ? 'contacts' : 'payouts')}><p className="text-[11px] font-bold uppercase text-[#7a7f84]">{isAdmin ? 'Contact Queries' : 'Pending Payout'}</p><p className="font-display text-3xl font-bold">{isAdmin ? openContacts.length : formatMoney(myVendorObj?.pendingPayout || 0, settings.currency)}</p><p className="text-xs text-[#7a7f84]">{isAdmin ? 'From Reach Us form' : 'Commission & balance'}</p></div>
              </div>

              <div className="rounded-xl border border-[#e5dfd5] bg-white overflow-hidden">
                <div className="flex items-center justify-between border-b border-[#e5dfd5] px-5 py-3">
                  <h3 className="text-sm font-bold">{isVendor ? 'My Listed Products & Pricing' : 'Product List & Pricing'}</h3>
                  <button onClick={() => selectView('products-list')} className="text-xs font-semibold text-[#926632] hover:underline">Manage All →</button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#faf8f4] text-[10px] uppercase tracking-wider text-[#7a7f84]"><tr><th className="p-3">SKU</th><th className="p-3">Product</th><th className="p-3">Category</th><th className="p-3">Price</th><th className="p-3">Cost</th><th className="p-3">Stock</th><th className="p-3">Status</th></tr></thead>
                    <tbody className="divide-y divide-[#efeae1]">
                      {activeProducts.slice(0, 8).map((p) => (
                        <tr key={p.id}><td className="p-3 font-mono">{p.sku}</td><td className="p-3 font-bold">{p.name}</td><td className="p-3 uppercase">{p.categoryId}</td><td className="p-3 font-bold">{formatMoney(p.price, settings.currency)}</td><td className="p-3">{formatMoney(p.costPrice || 0, settings.currency)}</td><td className="p-3 font-bold">{p.stock}</td><td className="p-3"><Badge value={p.status} /></td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {/* ALL PRODUCTS & PRICING */}
          {view === 'products-list' && (
            <div className="rounded-xl border border-[#e5dfd5] bg-white overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5dfd5] px-5 py-3.5">
                <div className="relative"><Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[#7a7f84]" /><input value={prodSearch} onChange={(e) => setProdSearch(e.target.value)} placeholder="Search SKU, product..." className="h-8 rounded-lg border border-[#e5dfd5] bg-[#faf8f4] pl-8 pr-3 text-xs" /></div>
                <div className="flex gap-2">
                  <button onClick={() => exportCsv(activeProducts, [{ label: 'SKU', get: (p) => p.sku }, { label: 'Name', get: (p) => p.name }, { label: 'Category', get: (p) => p.categoryId }, { label: 'Price', get: (p) => p.price }, { label: 'Stock', get: (p) => p.stock }], 'aditya-decor-products.csv')} className="inline-flex items-center gap-1 rounded-lg border border-[#e5dfd5] px-3 py-1.5 text-xs font-semibold"><Download className="h-3.5 w-3.5" /> CSV</button>
                  <button onClick={() => selectView('product-post')} className="rounded-lg bg-[#b8864b] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer">+ Add Product</button>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#faf8f4] text-[10px] uppercase tracking-wider text-[#7a7f84]"><tr><th className="p-3">SKU / Name</th><th className="p-3">Category</th><th className="p-3">MRP</th><th className="p-3">Selling Price</th><th className="p-3">Cost</th><th className="p-3">Margin</th><th className="p-3">Stock</th><th className="p-3">Status</th><th className="p-3">Actions</th></tr></thead>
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
                          <td className="p-3"><input type="number" defaultValue={p.stock} onBlur={(e) => { const n = Math.max(0, Number(e.target.value)); inlinePriceUpdate(p.id, 'stock' as any, n); logActivity(`Updated stock for ${p.name} to ${n}`, 'inventory'); }} className="w-16 rounded border border-[#e5dfd5] px-2 py-1 text-xs font-bold" /></td>
                          <td className="p-3"><Badge value={p.status} /></td>
                          <td className="p-3 flex gap-1.5">
                            <button onClick={() => openEditProduct(p)} className="rounded border border-[#e5dfd5] p-1.5"><Pencil className="h-3.5 w-3.5" /></button>
                            <button onClick={() => deleteProduct(p.id)} className="rounded border border-red-200 bg-red-50 p-1.5 text-red-700"><Trash2 className="h-3.5 w-3.5" /></button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* DEDICATED PRODUCT LISTING / POST PRODUCT PAGE (Admin & Vendor) */}
          {view === 'product-post' && (
            <form onSubmit={saveProduct} className="rounded-xl border border-[#e5dfd5] bg-white p-6 space-y-4 text-xs">
              <div className="flex items-center justify-between border-b border-[#efeae1] pb-3">
                <div><h2 className="font-display text-2xl font-bold">{prodForm.id ? 'Edit Listed Product' : isVendor ? 'Post New Vendor Product' : 'List New Store Product'}</h2><p className="text-[#7a7f84]">Changes publish in real time to the storefront, Admin, and Vendor menus.</p></div>
                {prodForm.id && <button type="button" onClick={() => setProdForm({ ...EMPTY_PROD_FORM })} className="rounded-lg border border-[#e5dfd5] px-3 py-1.5 font-semibold">+ Switch to New</button>}
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <label className="block"><span className="font-bold text-[#7a7f84]">Product Name *</span><input required value={prodForm.name} onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
                <label className="block"><span className="font-bold text-[#7a7f84]">SKU *</span><input required value={prodForm.sku} onChange={(e) => setProdForm({ ...prodForm, sku: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
                <label className="block"><span className="font-bold text-[#7a7f84]">Category</span><select value={prodForm.categoryId} onChange={(e) => setProdForm({ ...prodForm, categoryId: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2">{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
                {isAdmin && (
                  <label className="block"><span className="font-bold text-[#7a7f84]">Assign Vendor</span><select value={prodForm.vendorId} onChange={(e) => setProdForm({ ...prodForm, vendorId: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2">{activeVendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select></label>
                )}
                <label className="block"><span className="font-bold text-[#7a7f84]">MRP</span><input type="number" value={prodForm.mrp} onChange={(e) => setProdForm({ ...prodForm, mrp: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
                <label className="block"><span className="font-bold text-[#7a7f84]">Selling Price *</span><input type="number" required value={prodForm.price} onChange={(e) => setProdForm({ ...prodForm, price: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 font-bold" /></label>
                <label className="block"><span className="font-bold text-[#7a7f84]">Cost Price</span><input type="number" value={prodForm.costPrice} onChange={(e) => setProdForm({ ...prodForm, costPrice: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
                <label className="block"><span className="font-bold text-[#7a7f84]">Stock Qty</span><input type="number" value={prodForm.stock} onChange={(e) => setProdForm({ ...prodForm, stock: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
                <label className="block"><span className="font-bold text-[#7a7f84]">Status</span><select value={prodForm.status} onChange={(e) => setProdForm({ ...prodForm, status: e.target.value as Product['status'] })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2"><option value="ACTIVE">ACTIVE (Live)</option><option value="DRAFT">DRAFT (Hidden)</option></select></label>
                <label className="block"><span className="font-bold text-[#7a7f84]">Size</span><input value={prodForm.size} onChange={(e) => setProdForm({ ...prodForm, size: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
                <label className="block"><span className="font-bold text-[#7a7f84]">Dimensions</span><input value={prodForm.dimensions} onChange={(e) => setProdForm({ ...prodForm, dimensions: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
                <label className="block"><span className="font-bold text-[#7a7f84]">Material</span><input value={prodForm.material} onChange={(e) => setProdForm({ ...prodForm, material: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
                <label className="block"><span className="font-bold text-[#7a7f84]">Lead Time</span><input value={prodForm.leadTime} onChange={(e) => setProdForm({ ...prodForm, leadTime: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
                <label className="block"><span className="font-bold text-[#7a7f84]">Warranty</span><input value={prodForm.warranty} onChange={(e) => setProdForm({ ...prodForm, warranty: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
                <label className="block"><span className="font-bold text-[#7a7f84]">Badge</span><input value={prodForm.badge} onChange={(e) => setProdForm({ ...prodForm, badge: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
              </div>
              <div className="flex gap-2">
                <input value={prodForm.image} onChange={(e) => setProdForm({ ...prodForm, image: e.target.value })} placeholder="Image URL" className="flex-1 rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
                <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#e5dfd5] px-3 py-2 font-semibold hover:bg-[#f2eee7]"><Upload className="h-3.5 w-3.5" /> Upload Image<input type="file" accept="image/*" hidden onChange={handleProdFile} /></label>
              </div>
              <label className="block"><span className="font-bold text-[#7a7f84]">Description</span><textarea rows={3} value={prodForm.description} onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="block"><span className="font-bold text-[#7a7f84]">Colors (Name|#hex per line)</span><textarea rows={3} value={prodForm.colorsText} onChange={(e) => setProdForm({ ...prodForm, colorsText: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
                <label className="block"><span className="font-bold text-[#7a7f84]">Add-ons (Name|price per line)</span><textarea rows={3} value={prodForm.addonsText} onChange={(e) => setProdForm({ ...prodForm, addonsText: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
                <label className="block"><span className="font-bold text-[#7a7f84]">Highlights (one per line)</span><textarea rows={3} value={prodForm.highlightsText} onChange={(e) => setProdForm({ ...prodForm, highlightsText: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
              </div>
              <div className="flex items-center justify-between pt-2">
                <label className="inline-flex items-center gap-2 font-semibold"><input type="checkbox" checked={prodForm.featured} onChange={(e) => setProdForm({ ...prodForm, featured: e.target.checked })} /> Feature at top of storefront</label>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setView('products-list')} className="rounded-lg border border-[#e5dfd5] px-4 py-2 font-semibold">Cancel</button>
                  <button type="submit" className="rounded-lg bg-[#b8864b] px-5 py-2 font-semibold text-white cursor-pointer">{prodForm.id ? 'Save Changes' : 'Publish Product Live'}</button>
                </div>
              </div>
            </form>
          )}

          {/* VENDOR MANAGEMENT (CRUD) */}
          {view === 'vendors-list' && can('vendors.manage') && (
            <div className="rounded-xl border border-[#e5dfd5] bg-white overflow-hidden">
              <div className="flex items-center justify-between border-b border-[#e5dfd5] px-5 py-3.5">
                <h3 className="text-sm font-bold">All Partner Vendors ({activeVendors.length})</h3>
                <button onClick={() => setEditingVendor({ name: '', contactPerson: '', email: '', phone: '', city: '', address: '', gstin: '', pan: '', stateName: '', stateCode: '', pincode: '', specialty: '', commissionPercent: 12, status: 'ACTIVE', upiRef: '', pendingPayout: 0 })} className="rounded-lg bg-[#b8864b] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer">+ Create Vendor</button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#faf8f4] text-[10px] uppercase tracking-wider text-[#7a7f84]"><tr><th className="p-3">Vendor</th><th className="p-3">Contact</th><th className="p-3">Listed Items</th><th className="p-3">Comm %</th><th className="p-3">Pending</th><th className="p-3">Status</th><th className="p-3">Actions</th></tr></thead>
                  <tbody className="divide-y divide-[#efeae1]">
                    {activeVendors.map((v) => {
                      const itemCount = allProducts.filter((p) => p.vendorId === v.id).length;
                      return (
                        <tr key={v.id}>
                          <td className="p-3"><strong>{v.name}</strong><div className="text-[#7a7f84]">{v.city} • {v.specialty}</div>{v.gstin && <div className="font-mono text-[10px] text-[#926632]">GST: {v.gstin}</div>}</td>
                          <td className="p-3">{v.contactPerson}<div className="text-[#7a7f84]">{v.email} • {v.phone}</div></td>
                          <td className="p-3"><button onClick={() => { setSelectedVendorFilter(v.id); setView('vendor-items'); }} className="font-bold text-[#926632] hover:underline">{itemCount} items →</button></td>
                          <td className="p-3">{v.commissionPercent}%</td>
                          <td className="p-3 font-bold">{formatMoney(v.pendingPayout, settings.currency)}</td>
                          <td className="p-3"><Badge value={v.status} /></td>
                          <td className="p-3 flex gap-1.5 flex-wrap">
                            {v.pendingPayout > 0 && <button onClick={() => settleVendor(v.id)} className="rounded bg-emerald-50 border border-emerald-200 px-2 py-1 font-bold text-emerald-700 cursor-pointer">Settle</button>}
                            <button title="Generate Vendor Invoice / Statement" onClick={() => setActiveDoc(vendorToBillingDoc(v, 'TAX_INVOICE', settings.taxRate || 18, invoiceTemplate.stateCode || '06'))} className="inline-flex items-center gap-1 rounded border border-[#e5dfd5] bg-white px-2 py-1 font-semibold hover:bg-[#faf8f4] cursor-pointer"><Printer className="h-3.5 w-3.5" /> Invoice</button>
                            <button onClick={() => setEditingVendor(v)} className="rounded border border-[#e5dfd5] p-1.5 cursor-pointer"><Pencil className="h-3.5 w-3.5" /></button>
                            <button onClick={() => deleteVendor(v.id)} className="rounded border border-red-200 bg-red-50 p-1.5 text-red-700 cursor-pointer"><Trash2 className="h-3.5 w-3.5" /></button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* VENDOR LISTED ITEMS */}
          {view === 'vendor-items' && can('vendors.manage') && (
            <div className="rounded-xl border border-[#e5dfd5] bg-white overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5dfd5] px-5 py-3.5">
                <h3 className="text-sm font-bold">Vendor Listed Items ({vendorListedItems.length})</h3>
                <select value={selectedVendorFilter} onChange={(e) => setSelectedVendorFilter(e.target.value)} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-1.5 text-xs font-semibold">
                  <option value="all">All Vendors</option>
                  {activeVendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                </select>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#faf8f4] text-[10px] uppercase tracking-wider text-[#7a7f84]"><tr><th className="p-3">Vendor</th><th className="p-3">Product / SKU</th><th className="p-3">Category</th><th className="p-3">Price</th><th className="p-3">Vendor Cost</th><th className="p-3">Stock</th><th className="p-3">Action</th></tr></thead>
                  <tbody className="divide-y divide-[#efeae1]">
                    {vendorListedItems.map((p) => {
                      const v = activeVendors.find((x) => x.id === p.vendorId);
                      return (
                        <tr key={p.id}>
                          <td className="p-3 font-semibold">{v ? v.name : 'Unassigned'}</td>
                          <td className="p-3"><strong>{p.name}</strong><div className="font-mono text-[10px] text-[#7a7f84]">{p.sku}</div></td>
                          <td className="p-3 uppercase">{p.categoryId}</td>
                          <td className="p-3 font-bold">{formatMoney(p.price, settings.currency)}</td>
                          <td className="p-3">{formatMoney(p.costPrice || 0, settings.currency)}</td>
                          <td className="p-3"><input type="number" defaultValue={p.stock} onBlur={(e) => { const n = Math.max(0, Number(e.target.value)); inlinePriceUpdate(p.id, 'stock' as any, n); logActivity(`Updated stock for ${p.name} to ${n}`, 'inventory'); }} className="w-16 rounded border border-[#e5dfd5] px-2 py-1 text-xs font-bold" /></td>
                          <td className="p-3"><button onClick={() => openEditProduct(p)} className="rounded border border-[#e5dfd5] px-2.5 py-1 font-semibold">Edit</button></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* SEND NEW VENDOR QUOTE (Vendor) */}
          {view === 'vendor-quote-new' && isVendor && (
            <form onSubmit={submitVendorQuote} className="max-w-3xl rounded-xl border border-[#e5dfd5] bg-white p-6 space-y-4 text-xs">
              <h2 className="font-display text-2xl font-bold">Send Supply Quote to Admin</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block sm:col-span-2"><span className="font-bold text-[#7a7f84]">Choose Existing Product or Propose New</span>
                  <select value={vqForm.productId} onChange={(e) => setVqForm({ ...vqForm, productId: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2">
                    <option value="">+ Propose Brand-New Product</option>
                    {activeProducts.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>)}
                  </select>
                </label>
                {!vqForm.productId && (
                  <>
                    <label className="block"><span className="font-bold text-[#7a7f84]">New Product Name *</span><input required value={vqForm.productName} onChange={(e) => setVqForm({ ...vqForm, productName: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
                    <label className="block"><span className="font-bold text-[#7a7f84]">Category</span><select value={vqForm.categoryId} onChange={(e) => setVqForm({ ...vqForm, categoryId: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2">{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
                  </>
                )}
                <label className="block"><span className="font-bold text-[#7a7f84]">Unit Quote Price *</span><input type="number" required min={1} value={vqForm.unitPrice} onChange={(e) => setVqForm({ ...vqForm, unitPrice: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 font-bold" /></label>
                <label className="block"><span className="font-bold text-[#7a7f84]">Proposed Quantity *</span><input type="number" required min={1} value={vqForm.proposedQty} onChange={(e) => setVqForm({ ...vqForm, proposedQty: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
                <label className="block"><span className="font-bold text-[#7a7f84]">Size</span><input value={vqForm.size} onChange={(e) => setVqForm({ ...vqForm, size: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
                <label className="block"><span className="font-bold text-[#7a7f84]">Image URL</span><input value={vqForm.image} onChange={(e) => setVqForm({ ...vqForm, image: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
              </div>
              <label className="block"><span className="font-bold text-[#7a7f84]">Notes / Terms</span><textarea rows={3} value={vqForm.notes} onChange={(e) => setVqForm({ ...vqForm, notes: e.target.value })} placeholder="Delivery schedule, validity, bulk discount..." className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
              <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-[#b8864b] px-5 py-2.5 font-semibold text-white cursor-pointer"><Send className="h-3.5 w-3.5" /> Submit Quote to Admin</button>
            </form>
          )}

          {/* VENDOR QUOTES LIST */}
          {view === 'vendor-quotes' && (
            <div className="rounded-xl border border-[#e5dfd5] bg-white overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#faf8f4] text-[10px] uppercase tracking-wider text-[#7a7f84]"><tr><th className="p-3">Quote #</th><th className="p-3">Vendor</th><th className="p-3">Product</th><th className="p-3">Unit Price</th><th className="p-3">Qty</th><th className="p-3">Notes</th><th className="p-3">Status</th>{isAdmin && <th className="p-3">Action</th>}</tr></thead>
                <tbody className="divide-y divide-[#efeae1]">
                  {activeVendorQuotes.map((q) => (
                    <tr key={q.id}>
                      <td className="p-3 font-mono font-bold">{q.quoteNumber}</td>
                      <td className="p-3 font-semibold">{q.vendorName}</td>
                      <td className="p-3"><strong>{q.productName}</strong><div className="text-[10px] text-[#7a7f84]">{q.categoryId} • {q.productId ? 'Restock' : 'New Product'}</div></td>
                      <td className="p-3 font-bold">{formatMoney(q.unitPrice, settings.currency)}</td>
                      <td className="p-3">{q.proposedQty} proposed{q.approvedQty > 0 && <div className="font-bold text-emerald-700">{q.approvedQty} approved</div>}</td>
                      <td className="p-3 max-w-xs">{q.notes}{q.adminNote && <div className="font-semibold text-[#926632]">Admin: {q.adminNote}</div>}</td>
                      <td className="p-3"><Badge value={q.status} /></td>
                      {isAdmin && (
                        <td className="p-3">
                          {q.status === 'PENDING' ? (
                            <div className="flex gap-1.5">
                              <button onClick={() => setApproveModal({ quote: q, qty: q.proposedQty, sellingPrice: Math.round(q.unitPrice * 1.38), adminNote: '' })} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 font-semibold text-white cursor-pointer"><CheckCircle2 className="h-3.5 w-3.5" /> Approve</button>
                              <button onClick={() => setDenyModal({ quote: q, adminNote: '' })} className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 font-semibold text-red-700 cursor-pointer"><XCircle className="h-3.5 w-3.5" /> Deny</button>
                            </div>
                          ) : <span className="text-[#7a7f84]">Done</span>}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* STAFF MANAGEMENT (Employees only) */}
          {view === 'staff-list' && can('staff.manage') && (
            <div className="space-y-4">
              <form onSubmit={createUser} className="rounded-xl border border-[#e5dfd5] bg-white p-5 space-y-3 text-xs">
                <h3 className="text-sm font-bold">Add New Employee (Admin / Manager / Supervisor / Telecaller / Designer / Vendor)</h3>
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
                  <input required placeholder="Full Name *" value={newUser.name} onChange={(e) => setNewUser({ ...newUser, name: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
                  <input required type="email" placeholder="Login Email *" value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
                  <input required type="password" minLength={6} placeholder="Password (6+)*" value={newUser.password} onChange={(e) => setNewUser({ ...newUser, password: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
                  <select value={newUser.role} onChange={(e) => setNewUser({ ...newUser, role: e.target.value as UserRole })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 font-semibold">
                    {STAFF_ROLES.map((r) => <option key={r} value={r}>{ROLE_META[r].label}</option>)}
                  </select>
                  <select value={newUser.vendorId} onChange={(e) => setNewUser({ ...newUser, vendorId: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2">
                    <option value="">Link Vendor (optional)</option>{activeVendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                  </select>
                  <button type="submit" className="rounded-lg bg-[#b8864b] px-4 py-2 font-semibold text-white cursor-pointer">+ Add Staff</button>
                </div>
              </form>
              <div className="rounded-xl border border-[#e5dfd5] bg-white overflow-x-auto">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5dfd5] px-5 py-3"><h3 className="text-sm font-bold">All Staff & Employees ({filteredStaff.length})</h3><input value={userSearch} onChange={(e) => setUserSearch(e.target.value)} placeholder="Search staff..." className="h-8 rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 text-xs" /></div>
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#faf8f4] text-[10px] uppercase tracking-wider text-[#7a7f84]"><tr><th className="p-3">Employee</th><th className="p-3">Role</th><th className="p-3">Rights</th><th className="p-3">Status</th><th className="p-3">Linked Vendor</th><th className="p-3">Credentials & Rights</th></tr></thead>
                  <tbody className="divide-y divide-[#efeae1]">
                    {filteredStaff.map((u) => (
                      <tr key={u.id}>
                        <td className="p-3"><strong>{u.name}</strong><div className="text-[#7a7f84]">{u.email}</div></td>
                        <td className="p-3"><Badge value={u.role} /></td>
                        <td className="p-3">
                          {Array.isArray(u.customPermissions)
                            ? <span className="rounded-full bg-purple-50 px-2 py-0.5 text-[10px] font-bold text-purple-700">Custom ({u.customPermissions.length})</span>
                            : <span className="text-[#7a7f84]">Role Default</span>}
                        </td>
                        <td className="p-3">
                          <div className="flex flex-col items-start gap-1">
                            <Badge value={u.status} />
                            {u.accountActivated === false ? (
                              <span className="inline-block rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[9px] font-bold uppercase text-amber-800">Pending OTP Activation</span>
                            ) : (
                              <span className="inline-block rounded-full bg-emerald-50 px-2 py-0.5 text-[9px] font-bold uppercase text-emerald-700">ID Activated</span>
                            )}
                          </div>
                        </td>
                        <td className="p-3">{activeVendors.find((v) => v.id === u.vendorId)?.name || '—'}</td>
                        <td className="p-3 flex flex-wrap gap-1.5">
                          {isAdmin && u.accountActivated === false && (
                            <button
                              onClick={() => setActivatingUser(u)}
                              className="inline-flex items-center gap-1 rounded bg-emerald-700 px-2.5 py-1 font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                            >
                              <ShieldCheck className="h-3 w-3" /> Activate OTP
                            </button>
                          )}
                          <button onClick={() => openCredsModal(u)} className="inline-flex items-center gap-1 rounded border border-[#e5dfd5] px-2.5 py-1 font-semibold hover:bg-[#faf8f4] cursor-pointer"><KeyRound className="h-3 w-3" /> Creds / Rights</button>
                          <button disabled={u.id === user.id} onClick={() => deleteUser(u.id)} className="rounded border border-red-200 bg-red-50 p-1.5 text-red-700 disabled:opacity-40 cursor-pointer"><Trash2 className="h-3.5 w-3.5" /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* MANAGE USER ROLES & PERMISSIONS MATRIX */}
          {view === 'user-roles' && can('roles.manage') && (
            <RoleRightsPanel
              rolePermissions={rolePermissions}
              users={activeUsers}
              currentUserId={user.id}
              onSaveRolePermissions={handleSaveRightsMatrix}
              onChangeUserRole={updateUserRoleQuick}
              onEditUserCreds={openCredsModal}
            />
          )}

          {/* CUSTOMERS LIST & OFFLINE CUSTOMER ENTRY */}
          {view === 'customers-list' && (can('customers.view') || can('customers.create')) && (
            <div className="rounded-xl border border-[#e5dfd5] bg-white overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5dfd5] px-5 py-3.5">
                <h3 className="text-sm font-bold">Customers ({filteredCustomers.length})</h3>
                <div className="flex flex-wrap items-center gap-2">
                  <input value={userSearch} onChange={(e) => setUserSearch(e.target.value)} placeholder="Search customer name, email, city..." className="h-8 w-60 rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 text-xs" />
                  {can('customers.create') && (
                    <button
                      onClick={() => setEditingCustomer({ name: '', email: '', phone: '', city: '', address: '', source: 'OFFLINE_STORE', status: 'ACTIVE', notes: '', password: '' })}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#b8864b] px-3 text-xs font-semibold text-white hover:bg-[#926632] cursor-pointer"
                    >
                      <UserPlus className="h-3.5 w-3.5" /> Add Customer
                    </button>
                  )}
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#faf8f4] text-[10px] uppercase tracking-wider text-[#7a7f84]"><tr><th className="p-3">Customer</th><th className="p-3">City / Phone</th><th className="p-3">Source</th><th className="p-3">Orders / Spend</th><th className="p-3">Status</th><th className="p-3">Action</th></tr></thead>
                  <tbody className="divide-y divide-[#efeae1]">
                    {filteredCustomers.map((u) => (
                      <tr key={u.id}>
                        <td className="p-3"><strong>{u.name}</strong>{u.companyName && <span className="ml-1 text-[#4e5358]">({u.companyName})</span>}<div className="text-[#7a7f84]">{u.email}</div>{u.gstin && <div className="font-mono text-[10px] text-[#926632]">GST: {u.gstin}</div>}{u.notes && <div className="text-[11px] text-[#926632]">{u.notes}</div>}</td>
                        <td className="p-3">{u.city || '—'} • {u.phone || '—'}</td>
                        <td className="p-3"><Badge value={u.source || 'ONLINE'} /></td>
                        <td className="p-3">{u.totalOrders || 0} ({formatMoney(u.totalSpent || 0, settings.currency)})</td>
                        <td className="p-3">
                          <div className="flex flex-col items-start gap-1">
                            <Badge value={u.status} />
                            {u.accountActivated === false ? (
                              <span className="inline-block rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[9px] font-bold uppercase text-amber-800">Pending OTP Activation</span>
                            ) : (
                              <span className="inline-block rounded-full bg-emerald-50 px-2 py-0.5 text-[9px] font-bold uppercase text-emerald-700">ID Activated</span>
                            )}
                          </div>
                        </td>
                        <td className="p-3">
                          <div className="flex flex-wrap gap-1.5">
                            {isAdmin && u.accountActivated === false && (
                              <button
                                onClick={() => setActivatingUser(u)}
                                className="inline-flex items-center gap-1 rounded bg-emerald-700 px-2.5 py-1 font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                              >
                                <ShieldCheck className="h-3 w-3" /> Activate OTP
                              </button>
                            )}
                            {can('customers.manage') && (
                              <button onClick={() => setEditingCustomer({ ...u, password: '' })} className="rounded border border-[#e5dfd5] px-2.5 py-1 font-semibold hover:bg-[#faf8f4] cursor-pointer">Manage</button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* CONTACTS / REACH US */}
          {view === 'contacts' && can('contacts.manage') && (
            <div className="rounded-xl border border-[#e5dfd5] bg-white overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5dfd5] px-5 py-3.5">
                <h3 className="text-sm font-bold">Contact / Reach Us Queries ({filteredContacts.length})</h3>
                <div className="flex flex-wrap items-center gap-2">
                  <input value={contactSearch} onChange={(e) => setContactSearch(e.target.value)} placeholder="Search inquiries..." className="h-8 rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 text-xs" />
                  <button
                    onClick={() => setEditingContact({ name: '', email: '', phone: '', subject: '', message: '', status: 'NEW', adminNote: '' })}
                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#b8864b] px-3 text-xs font-semibold text-white hover:bg-[#926632] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Contact
                  </button>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#faf8f4] text-[10px] uppercase tracking-wider text-[#7a7f84]"><tr><th className="p-3">From</th><th className="p-3">Subject & Message</th><th className="p-3">Status</th><th className="p-3">Action</th></tr></thead>
                  <tbody className="divide-y divide-[#efeae1]">
                    {filteredContacts.map((c) => (
                      <tr key={c.id}>
                        <td className="p-3"><strong>{c.name}</strong><div className="text-[#7a7f84]">{c.email}{c.phone ? ` • ${c.phone}` : ''}</div></td>
                        <td className="p-3 max-w-md">
                          <strong>{c.subject}</strong>
                          <p className="text-[#4e5358]">{c.message}</p>
                          {c.adminNote && <p className="mt-1 rounded bg-[#faf4ea] px-2 py-0.5 text-[11px] font-medium text-[#926632]">Note: {c.adminNote}</p>}
                        </td>
                        <td className="p-3"><select value={c.status} onChange={async (e) => { const st = e.target.value as ContactQuery['status']; if (!demoMode) await apiRequest(`/api/contacts/${c.id}`, { method: 'PATCH', body: JSON.stringify({ status: st }) }); else setLocalContacts((p) => p.map((x) => x.id === c.id ? { ...x, status: st } : x)); toast('Updated', 'success'); }} className="rounded border border-[#e5dfd5] bg-[#faf8f4] px-2 py-1 text-xs"><option value="NEW">NEW</option><option value="IN_PROGRESS">IN PROGRESS</option><option value="RESOLVED">RESOLVED</option></select></td>
                        <td className="p-3">
                          <div className="flex items-center gap-1.5">
                            <button title="Edit contact" onClick={() => setEditingContact(c)} className="inline-flex items-center gap-1 rounded border border-[#e5dfd5] bg-white px-2 py-1.5 text-[#141618] hover:bg-[#faf8f4] cursor-pointer"><Pencil className="h-3.5 w-3.5" /></button>
                            <button title="Delete contact" onClick={async () => { if (!demoMode) await apiRequest(`/api/contacts/${c.id}`, { method: 'DELETE' }); else setLocalContacts((p) => p.filter((x) => x.id !== c.id)); toast('Contact removed'); }} className="rounded border border-red-200 bg-red-50 p-1.5 text-red-700 cursor-pointer"><Trash2 className="h-3.5 w-3.5" /></button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {filteredContacts.length === 0 && (
                      <tr><td colSpan={4} className="p-6 text-center text-[#7a7f84]">No contact queries found.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* INVENTORY — FULL ADD / EDIT / MODIFY / DELETE */}
          {view === 'inventory' && (
            <div className="rounded-xl border border-[#e5dfd5] bg-white overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5dfd5] px-5 py-3.5">
                <h3 className="text-sm font-bold">Inventory & Stock ({activeProducts.filter((p) => !invSearch.trim() || `${p.name} ${p.sku}`.toLowerCase().includes(invSearch.trim().toLowerCase())).length})</h3>
                <div className="flex flex-wrap items-center gap-2">
                  <input value={invSearch} onChange={(e) => setInvSearch(e.target.value)} placeholder="Search SKU or item..." className="h-8 rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 text-xs" />
                  {can('inventory.manage') && (
                    <button
                      onClick={() => setEditingInvItem({ name: '', sku: '', categoryId: categories[0]?.id || 'home', price: 250000, costPrice: 170000, stock: 5, lowStockThreshold: 2, status: 'ACTIVE', size: '20 ft' })}
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#b8864b] px-3 text-xs font-semibold text-white hover:bg-[#926632] cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Inventory Item
                    </button>
                  )}
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#faf8f4] text-[10px] uppercase tracking-wider text-[#7a7f84]"><tr><th className="p-3">Product</th><th className="p-3">SKU</th><th className="p-3">Stock Qty</th><th className="p-3">Low Alert</th><th className="p-3">Quick Adjust</th><th className="p-3">Actions</th></tr></thead>
                  <tbody className="divide-y divide-[#efeae1]">
                    {activeProducts.filter((p) => !invSearch.trim() || `${p.name} ${p.sku}`.toLowerCase().includes(invSearch.trim().toLowerCase())).map((p) => (
                      <tr key={p.id}>
                        <td className="p-3"><strong>{p.name}</strong><div className="text-[10px] uppercase text-[#7a7f84]">{p.categoryId} • {p.size}</div></td>
                        <td className="p-3 font-mono">{p.sku}</td>
                        <td className="p-3">
                          <input
                            type="number"
                            min={0}
                            key={`stk-${p.id}-${p.stock}`}
                            defaultValue={p.stock}
                            onBlur={(e) => {
                              const nextVal = Math.max(0, Number(e.target.value));
                              if (nextVal !== p.stock) {
                                inlinePriceUpdate(p.id, 'stock' as any, nextVal);
                                logActivity(`Set stock for ${p.name} to ${nextVal}`, 'inventory');
                              }
                            }}
                            className={`w-20 rounded border px-2 py-1 text-xs font-bold ${p.stock <= (p.lowStockThreshold || 2) ? 'border-red-300 bg-red-50 text-red-700' : 'border-[#e5dfd5] bg-[#faf8f4]'}`}
                          />
                        </td>
                        <td className="p-3">
                          <input
                            type="number"
                            min={0}
                            key={`thr-${p.id}-${p.lowStockThreshold}`}
                            defaultValue={p.lowStockThreshold || 2}
                            onBlur={(e) => {
                              const nextVal = Math.max(0, Number(e.target.value));
                              if (nextVal !== (p.lowStockThreshold || 2)) {
                                if (!demoMode) apiRequest(`/api/products/${p.id}`, { method: 'PATCH', body: JSON.stringify({ lowStockThreshold: nextVal }) }).catch(() => {});
                                else setLocalProducts((prev) => prev.map((x) => x.id === p.id ? { ...x, lowStockThreshold: nextVal } : x));
                                logActivity(`Updated low-stock alert for ${p.name} to ${nextVal}`, 'inventory');
                                toast('Threshold updated', 'success');
                              }
                            }}
                            className="w-16 rounded border border-[#e5dfd5] bg-[#faf8f4] px-2 py-1 text-xs"
                          />
                        </td>
                        <td className="p-3"><div className="flex gap-1"><button onClick={() => { adjustStock(p.id, -1); logActivity(`Reduced stock (-1) for ${p.name}`, 'inventory'); }} className="rounded border border-[#e5dfd5] px-2 py-1 font-bold cursor-pointer">−1</button><button onClick={() => { adjustStock(p.id, 1); logActivity(`Increased stock (+1) for ${p.name}`, 'inventory'); }} className="rounded border border-[#e5dfd5] px-2 py-1 font-bold cursor-pointer">+1</button><button onClick={() => { adjustStock(p.id, 5); logActivity(`Restocked (+5) for ${p.name}`, 'inventory'); }} className="rounded bg-emerald-50 border border-emerald-200 px-2 py-1 font-bold text-emerald-700 cursor-pointer">+5</button></div></td>
                        <td className="p-3">
                          <div className="flex gap-1.5">
                            <button title="Edit inventory item" onClick={() => setEditingInvItem({ id: p.id, name: p.name, sku: p.sku, categoryId: p.categoryId, price: p.price, costPrice: p.costPrice || 0, stock: p.stock, lowStockThreshold: p.lowStockThreshold || 2, status: p.status, size: p.size })} className="rounded border border-[#e5dfd5] p-1.5 hover:bg-[#faf8f4] cursor-pointer"><Pencil className="h-3.5 w-3.5" /></button>
                            <button title="Delete inventory item" onClick={() => { deleteProduct(p.id); logActivity(`Deleted inventory item ${p.name} (${p.sku})`, 'inventory'); }} className="rounded border border-red-200 bg-red-50 p-1.5 text-red-700 cursor-pointer"><Trash2 className="h-3.5 w-3.5" /></button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* BULK PRICE EDITOR */}
          {view === 'pricing' && can('pricing.manage') && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#e5dfd5] bg-white p-5 flex flex-wrap gap-2.5">
                <select value={bulkScope} onChange={(e) => setBulkScope(e.target.value)} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 text-xs"><option value="all">All Products</option>{categories.map((c) => <option key={c.id} value={`cat:${c.id}`}>Category: {c.name}</option>)}{activeVendors.map((v) => <option key={v.id} value={`vnd:${v.id}`}>Vendor: {v.name}</option>)}</select>
                <select value={bulkType} onChange={(e) => setBulkType(e.target.value as 'pct' | 'flat')} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 text-xs"><option value="pct">Adjust by %</option><option value="flat">Flat Amount</option></select>
                <input type="number" value={bulkVal} onChange={(e) => setBulkVal(e.target.value)} placeholder="-5 or 10" className="w-36 rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 text-xs" />
                <button onClick={async () => {
                  const val = Number(bulkVal); if (!val) return;
                  if (!demoMode) { await apiRequest('/api/products/bulk-price', { method: 'POST', body: JSON.stringify({ scope: bulkScope, type: bulkType, value: val }) }); await loadApiData(); }
                  else setLocalProducts((prev) => prev.map((p) => { const m = bulkScope === 'all' || (bulkScope.startsWith('cat:') && p.categoryId === bulkScope.slice(4)) || (bulkScope.startsWith('vnd:') && p.vendorId === bulkScope.slice(4)); return m ? { ...p, price: Math.max(100, bulkType === 'pct' ? Math.round(p.price * (1 + val / 100)) : Math.round(p.price + val)) } : p; }));
                  toast('Bulk prices updated live!', 'success'); setBulkVal('');
                }} className="rounded-lg bg-[#b8864b] px-4 py-2 text-xs font-semibold text-white cursor-pointer">Apply Live</button>
              </div>
              <div className="rounded-xl border border-[#e5dfd5] bg-white overflow-x-auto"><table className="w-full text-left text-xs"><thead className="bg-[#faf8f4] text-[10px] uppercase tracking-wider text-[#7a7f84]"><tr><th className="p-3">Product</th><th className="p-3">Base</th><th className="p-3">Effective Sale</th><th className="p-3">Cost</th><th className="p-3">Profit</th></tr></thead><tbody className="divide-y divide-[#efeae1]">{activeProducts.map((p) => { const eff = getEffectivePrice(p, categories, settings); return <tr key={p.id}><td className="p-3 font-bold">{p.name}</td><td className="p-3">{formatMoney(p.price, settings.currency)}</td><td className="p-3 font-bold">{formatMoney(eff.finalPrice, settings.currency)}</td><td className="p-3">{formatMoney(p.costPrice || 0, settings.currency)}</td><td className="p-3 font-bold text-emerald-700">{formatMoney(eff.finalPrice - (p.costPrice || 0), settings.currency)}</td></tr>; })}</tbody></table></div>
            </div>
          )}

          {/* DISCOUNTS & COUPONS */}
          {view === 'discounts' && can('discounts.manage') && (
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-xl border border-[#e5dfd5] bg-white p-5 space-y-4 text-xs">
                <h3 className="text-sm font-bold">Storewide Sale (%)</h3>
                <div className="flex items-center gap-3"><input type="range" min={0} max={40} value={settingsDraft.globalDiscountPercent} onChange={(e) => setSettingsDraft({ ...settingsDraft, globalDiscountPercent: Number(e.target.value) })} className="flex-1" /><strong>{settingsDraft.globalDiscountPercent}%</strong><button onClick={async () => { if (!demoMode) await apiRequest('/api/store/settings', { method: 'PATCH', body: JSON.stringify(settingsDraft) }); setLocalSettings(settingsDraft); toast('Sale updated live!', 'success'); }} className="rounded-lg bg-[#b8864b] px-3 py-1.5 font-semibold text-white">Apply</button></div>
                <form onSubmit={async (e) => { e.preventDefault(); if (!demoMode) { await apiRequest('/api/coupons', { method: 'POST', body: JSON.stringify(newCoupon) }); await loadApiData(); } else setLocalCoupons((p) => [{ id: `cpn-${Date.now()}`, ...newCoupon, code: newCoupon.code.toUpperCase(), description: '', maxDiscount: 50000, usageLimit: 100, usedCount: 0, expiresAt: '2027-06-30', active: true }, ...p]); toast('Coupon added!', 'success'); setNewCoupon({ code: '', type: 'PERCENT', value: 10, minOrder: 50000, categoryScope: 'all' }); }} className="border-t border-[#e5dfd5] pt-4 space-y-2">
                  <div className="grid grid-cols-2 gap-2"><input required placeholder="CODE" value={newCoupon.code} onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 uppercase" /><select value={newCoupon.categoryScope} onChange={(e) => setNewCoupon({ ...newCoupon, categoryScope: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2"><option value="all">All Categories</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
                  <div className="grid grid-cols-3 gap-2"><select value={newCoupon.type} onChange={(e) => setNewCoupon({ ...newCoupon, type: e.target.value as 'PERCENT' | 'FIXED' })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-2 py-2"><option value="PERCENT">Percent %</option><option value="FIXED">Fixed</option></select><input type="number" value={newCoupon.value} onChange={(e) => setNewCoupon({ ...newCoupon, value: Number(e.target.value) })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /><input type="number" value={newCoupon.minOrder} onChange={(e) => setNewCoupon({ ...newCoupon, minOrder: Number(e.target.value) })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></div>
                  <button type="submit" className="w-full rounded-lg bg-[#141618] py-2 font-semibold text-white">Create Coupon</button>
                </form>
              </div>
              <div className="rounded-xl border border-[#e5dfd5] bg-white p-5 space-y-2">{activeCoupons.map((c) => <div key={c.id} className="flex items-center justify-between rounded-xl border border-[#e5dfd5] bg-[#faf8f4] p-3 text-xs"><div><strong className="text-[#926632]">{c.code}</strong> • {c.type === 'PERCENT' ? `${c.value}%` : formatMoney(c.value, settings.currency)} off ({c.categoryScope})</div><button onClick={() => setLocalCoupons((p) => p.map((x) => x.id === c.id ? { ...x, active: !x.active } : x))}><Badge value={c.active ? 'ACTIVE' : 'DRAFT'} /></button></div>)}</div>
            </div>
          )}

          {/* ORDERS — FULL ADD / EDIT / DELETE / INVOICE & E-WAY BILL */}
          {view === 'orders' && (() => {
            const visibleOrders = activeOrders.filter((o) => {
              const matchSource = orderSourceFilter === 'all' || (o.orderSource || 'ONLINE') === orderSourceFilter;
              const q = orderSearch.trim().toLowerCase();
              const matchSearch = !q || `${o.orderNumber} ${o.customerName} ${o.customerPhone} ${o.customerEmail}`.toLowerCase().includes(q);
              return matchSource && matchSearch;
            });
            return (
              <div className="rounded-xl border border-[#e5dfd5] bg-white overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5dfd5] px-5 py-3.5">
                  <h3 className="text-sm font-bold">Orders & Invoices ({visibleOrders.length})</h3>
                  <div className="flex flex-wrap items-center gap-2">
                    <input value={orderSearch} onChange={(e) => setOrderSearch(e.target.value)} placeholder="Search order #, customer..." className="h-8 rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 text-xs" />
                    <select value={orderSourceFilter} onChange={(e) => setOrderSourceFilter(e.target.value)} className="h-8 rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-2.5 text-xs font-semibold">
                      <option value="all">All Channels</option>
                      <option value="ONLINE">Online</option>
                      <option value="OFFLINE_STORE">Offline Store</option>
                      <option value="PHONE_CALL">Phone Call</option>
                      <option value="WHATSAPP">WhatsApp</option>
                      <option value="REFERRAL">Referral</option>
                      <option value="OTHER">Other</option>
                    </select>
                    {can('orders.create') && (
                      <button
                        onClick={() => { setEditingOrder(null); setShowOfflineOrder(true); }}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#b8864b] px-3 text-xs font-semibold text-white hover:bg-[#926632] cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" /> Add Offline Order
                      </button>
                    )}
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#faf8f4] text-[10px] uppercase tracking-wider text-[#7a7f84]"><tr><th className="p-3">Order</th><th className="p-3">Channel</th><th className="p-3">Customer</th><th className="p-3">Total</th><th className="p-3">Payment</th><th className="p-3">Status</th><th className="p-3">Actions</th></tr></thead>
                    <tbody className="divide-y divide-[#efeae1]">
                      {visibleOrders.map((o) => (
                        <tr key={o.id}>
                          <td className="p-3"><strong>{o.orderNumber}</strong><div className="text-[#7a7f84]">{formatDate(o.createdAt)}</div></td>
                          <td className="p-3"><Badge value={o.orderSource || 'ONLINE'} /></td>
                          <td className="p-3"><strong>{o.customerName}</strong><div className="text-[#7a7f84]">{o.customerPhone || o.customerEmail}</div>{o.customerGstin && <div className="font-mono text-[10px] text-[#926632]">GST: {o.customerGstin}</div>}</td>
                          <td className="p-3 font-bold">{formatMoney(o.total, settings.currency)}</td>
                          <td className="p-3"><select disabled={!can('orders.manage')} value={o.paymentStatus} onChange={async (e) => { const v = e.target.value as Order['paymentStatus']; if (!demoMode) await apiRequest(`/api/orders/${o.id}`, { method: 'PATCH', body: JSON.stringify({ paymentStatus: v }) }); else setLocalOrders((p) => p.map((x) => x.id === o.id ? { ...x, paymentStatus: v } : x)); logActivity(`Changed payment status of ${o.orderNumber} to ${v}`, 'orders'); const re = renderEmailTemplate(getEmailTemplate(emailSettings, 'paymentStatusChanged'), { customer_name: o.customerName, order_number: o.orderNumber, payment_status: v, amount: formatMoney(o.total, settings.currency), company_name: settings.storeName, signature: emailSettings.signature }); sendStatusEmail({ toEmail: o.customerEmail, subject: re.subject, body: re.body, event: 'payment_status', triggerKey: 'paymentStatusChanged' }); toast('Updated & emailed', 'success'); }} className="rounded border border-[#e5dfd5] bg-[#faf8f4] px-2 py-1 text-xs disabled:opacity-60">{['PENDING', 'PARTIAL', 'PAID', 'REFUNDED'].map((s) => <option key={s}>{s}</option>)}</select></td>
                          <td className="p-3">
                            <select
                              disabled={!can('orders.manage')}
                              value={o.status}
                              onChange={async (e) => {
                                const v = e.target.value as Order['status'];
                                const nextEvents: OrderTrackingEvent[] = [{
                                  id: `trk-${Date.now()}-${Math.floor(Math.random() * 999)}`,
                                  status: v,
                                  location: o.trackingLocation || 'Operations Desk',
                                  note: `Order status updated to ${getOrderStatusMeta(v).label}.`,
                                  timestamp: new Date().toISOString(),
                                  updatedBy: user.name
                                }, ...(o.trackingEvents || [])];
                                if (!demoMode) await apiRequest(`/api/orders/${o.id}`, { method: 'PATCH', body: JSON.stringify({ status: v, trackingEvents: nextEvents }) });
                                else setLocalOrders((p) => p.map((x) => x.id === o.id ? { ...x, status: v, trackingEvents: nextEvents } : x));
                                logActivity(`Changed status of ${o.orderNumber} to ${getOrderStatusMeta(v).label}`, 'orders');
                                const re = renderEmailTemplate(getEmailTemplate(emailSettings, 'orderStatusChanged'), { customer_name: o.customerName, order_number: o.orderNumber, status: getOrderStatusMeta(v).label, company_name: settings.storeName, signature: emailSettings.signature });
                                sendStatusEmail({ toEmail: o.customerEmail, subject: re.subject, body: re.body, event: 'order_status', triggerKey: 'orderStatusChanged' });
                                toast(`Status updated to ${getOrderStatusMeta(v).label} & synced live`, 'success');
                              }}
                              className="rounded border border-[#e5dfd5] bg-[#faf8f4] px-2 py-1 text-xs font-semibold disabled:opacity-60"
                            >
                              {ORDER_STATUSES.map((s) => <option key={s} value={s}>{getOrderStatusMeta(s).label}</option>)}
                            </select>
                            {(o.trackingNumber || o.courierName) && (
                              <div className="mt-1 flex items-center gap-1 text-[10px] text-[#7a7f84]">
                                <Truck className="h-3 w-3 text-[#926632]" />
                                <span className="font-mono font-semibold text-[#4e5358]">{o.trackingNumber || o.courierName}</span>
                              </div>
                            )}
                          </td>
                          <td className="p-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                title="Manage Tracking Status, Courier & Timeline"
                                onClick={() => setTrackingOrder(o)}
                                className="inline-flex items-center gap-1 rounded border border-[#e2d1b6] bg-[#faf4ea] px-2.5 py-1 font-semibold text-[#926632] hover:bg-[#f2e5cf] cursor-pointer"
                              >
                                <Truck className="h-3.5 w-3.5" /> Track
                              </button>
                              <button title="Invoice / E-Way Bill (auto-fills Customer GSTIN & Address)" onClick={() => { const cust = activeUsers.find((u) => u.id === o.userId || u.email.toLowerCase() === o.customerEmail.toLowerCase()); setActiveDoc(orderToBillingDoc(o, 'TAX_INVOICE', settings.taxRate || 18, cust, invoiceTemplate.stateCode || '06')); }} className="inline-flex items-center gap-1 rounded border border-[#e5dfd5] bg-white px-2.5 py-1 font-semibold hover:bg-[#faf8f4] cursor-pointer"><Printer className="h-3.5 w-3.5" /> Invoice / E-Way</button>
                              {can('orders.manage') && (
                                <button title="Edit order" onClick={() => { setEditingOrder(o); setShowOfflineOrder(true); }} className="rounded border border-[#e5dfd5] bg-white p-1.5 hover:bg-[#faf8f4] cursor-pointer"><Pencil className="h-3.5 w-3.5" /></button>
                              )}
                              {can('orders.manage') && (
                                <button title="Delete order" onClick={async () => {
                                  if (!confirm(`Delete order ${o.orderNumber}? Stock will be restored.`)) return;
                                  if (!demoMode) { await apiRequest(`/api/orders/${o.id}`, { method: 'DELETE' }); await loadApiData(); }
                                  else {
                                    if (o.status !== 'CANCELLED') {
                                      setLocalProducts((prev) => prev.map((p) => {
                                        const qty = o.items.filter((i) => i.productId === p.id).reduce((s, i) => s + i.qty, 0);
                                        return qty > 0 ? { ...p, stock: p.stock + qty } : p;
                                      }));
                                    }
                                    setLocalOrders((prev) => prev.filter((x) => x.id !== o.id));
                                  }
                                  logActivity(`Deleted order ${o.orderNumber} (${o.customerName})`, 'orders');
                                  toast(`Deleted ${o.orderNumber}`);
                                }} className="rounded border border-red-200 bg-red-50 p-1.5 text-red-700 cursor-pointer"><Trash2 className="h-3.5 w-3.5" /></button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })()}

          {/* ORDER TRACKING MANAGEMENT */}
          {view === 'order-tracking' && (() => {
            const visibleTrackOrders = activeOrders.filter((o) => {
              const matchStatus =
                trackStatusFilter === 'all' ||
                (trackStatusFilter === 'active' && isActiveOrder(o.status)) ||
                (trackStatusFilter === 'completed' && isCompletedOrder(o.status)) ||
                (trackStatusFilter === 'cancelled' && o.status === 'CANCELLED');
              const q = trackSearch.trim().toLowerCase();
              const matchSearch =
                !q ||
                `${o.orderNumber} ${o.customerName} ${o.customerPhone} ${o.trackingNumber || ''} ${o.courierName || ''} ${o.trackingLocation || ''}`.toLowerCase().includes(q);
              return matchStatus && matchSearch;
            });
            const activeCount = activeOrders.filter((o) => isActiveOrder(o.status)).length;
            const completedCount = activeOrders.filter((o) => isCompletedOrder(o.status)).length;
            const cancelledCount = activeOrders.filter((o) => o.status === 'CANCELLED').length;
            return (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e5dfd5] bg-white px-5 py-3.5">
                  <div>
                    <h3 className="flex items-center gap-1.5 text-sm font-bold">
                      <Truck className="h-4 w-4 text-[#926632]" /> Order Tracking & Dispatch Control ({visibleTrackOrders.length})
                    </h3>
                    <p className="text-[11px] text-[#7a7f84]">
                      Add courier names, tracking/AWB numbers, live hub locations, ETA, and timeline milestones. Updates sync immediately to customer Track Order & My Orders pages.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      value={trackSearch}
                      onChange={(e) => setTrackSearch(e.target.value)}
                      placeholder="Search order #, AWB, courier..."
                      className="h-8 rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 text-xs"
                    />
                    <div className="flex rounded-lg border border-[#e5dfd5] bg-[#faf8f4] p-0.5 text-[11px] font-semibold">
                      {[
                        { id: 'all', label: `All (${activeOrders.length})` },
                        { id: 'active', label: `Active (${activeCount})` },
                        { id: 'completed', label: `Delivered (${completedCount})` },
                        { id: 'cancelled', label: `Cancelled (${cancelledCount})` }
                      ].map((tab) => (
                        <button
                          key={tab.id}
                          onClick={() => setTrackStatusFilter(tab.id as any)}
                          className={`rounded-md px-2.5 py-1 cursor-pointer ${trackStatusFilter === tab.id ? 'bg-[#141618] text-white' : 'text-[#4e5358] hover:text-[#141618]'}`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-[#e5dfd5] bg-white overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#faf8f4] text-[10px] uppercase tracking-wider text-[#7a7f84]">
                      <tr>
                        <th className="p-3">Order & Customer</th>
                        <th className="p-3">Status</th>
                        <th className="p-3">Courier & AWB / Tracking #</th>
                        <th className="p-3">Current Location / ETA</th>
                        <th className="p-3">Latest Milestone</th>
                        <th className="p-3">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#efeae1]">
                      {visibleTrackOrders.map((o) => {
                        const meta = getOrderStatusMeta(o.status);
                        const latest = getLatestTrackingEvent(o);
                        return (
                          <tr key={o.id}>
                            <td className="p-3">
                              <strong className="font-mono">{o.orderNumber}</strong>
                              <div className="font-medium text-[#4e5358]">{o.customerName}</div>
                              <div className="text-[10px] text-[#7a7f84]">{formatDate(o.createdAt)} • {o.items.length} item(s)</div>
                            </td>
                            <td className="p-3">
                              <span className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${meta.badgeCls}`}>
                                {meta.label}
                              </span>
                            </td>
                            <td className="p-3">
                              {o.courierName || o.trackingNumber ? (
                                <div>
                                  <div className="font-semibold">{o.courierName || 'Assigned Carrier'}</div>
                                  {o.trackingNumber && <div className="font-mono text-[11px] text-[#926632]">{o.trackingNumber}</div>}
                                </div>
                              ) : (
                                <span className="text-[#7a7f84] italic">Not added yet</span>
                              )}
                            </td>
                            <td className="p-3">
                              {o.trackingLocation ? (
                                <div className="flex items-center gap-1 font-medium text-[#141618]"><MapPin className="h-3 w-3 text-[#926632]" /> {o.trackingLocation}</div>
                              ) : (
                                <span className="text-[#7a7f84]">—</span>
                              )}
                              {o.estimatedDelivery && <div className="text-[10px] text-[#7a7f84]">ETA: {formatDate(o.estimatedDelivery)}</div>}
                            </td>
                            <td className="p-3 max-w-xs">
                              {latest ? (
                                <div>
                                  <p className="text-[#4e5358] line-clamp-2">{latest.note}</p>
                                  <p className="text-[10px] text-[#7a7f84]">{formatDateTime(latest.timestamp)}</p>
                                </div>
                              ) : (
                                <span className="text-[#7a7f84]">No checkpoints yet</span>
                              )}
                            </td>
                            <td className="p-3">
                              <button
                                onClick={() => setTrackingOrder(o)}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-[#141618] px-3 py-1.5 font-semibold text-white hover:bg-[#926632] cursor-pointer"
                              >
                                <Truck className="h-3.5 w-3.5" /> Manage Tracking
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                      {visibleTrackOrders.length === 0 && (
                        <tr><td colSpan={6} className="p-8 text-center text-[#7a7f84]">No matching orders found to track.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })()}

          {/* BILLING DOCUMENTS & E-WAY BILLS REGISTER */}
          {view === 'documents' && (() => {
            const visibleDocs = billingDocs.filter((d) => {
              const matchType = docTypeFilter === 'all' || d.docType === docTypeFilter;
              const q = docSearch.trim().toLowerCase();
              const matchSearch = !q || `${d.docNumber} ${d.customerName} ${d.ewayBillNo} ${d.linkedOrderNumber || ''}`.toLowerCase().includes(q);
              return matchType && matchSearch;
            });
            return (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e5dfd5] bg-white px-5 py-3.5">
                  <div>
                    <h3 className="text-sm font-bold flex items-center gap-1.5"><FileText className="h-4 w-4 text-[#926632]" /> Invoices, E-Way Bills & Billing Documents ({visibleDocs.length})</h3>
                    <p className="text-[11px] text-[#7a7f84]">Generate, modify, duplicate, and print Tax Invoices, E-Way Bills, Proforma Invoices, Delivery Challans, Credit/Debit Notes & Quotations.</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input value={docSearch} onChange={(e) => setDocSearch(e.target.value)} placeholder="Search doc #, EWB #, customer..." className="h-8 rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 text-xs" />
                    <select value={docTypeFilter} onChange={(e) => setDocTypeFilter(e.target.value)} className="h-8 rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-2.5 text-xs font-semibold">
                      <option value="all">All Types</option>
                      {ALL_DOC_TYPES.map((t) => <option key={t} value={t}>{DOC_TYPE_META[t].label}</option>)}
                    </select>
                    <button onClick={() => setView('invoice-designer')} className="h-8 rounded-lg border border-[#e5dfd5] px-3 text-xs font-semibold hover:bg-[#faf8f4] cursor-pointer">Design Template</button>
                  </div>
                </div>
                <div className="rounded-xl border border-[#e5dfd5] bg-white overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#faf8f4] text-[10px] uppercase tracking-wider text-[#7a7f84]"><tr><th className="p-3">Doc # / Date</th><th className="p-3">Type</th><th className="p-3">Customer / GSTIN</th><th className="p-3">E-Way / Vehicle</th><th className="p-3">Total</th><th className="p-3">Status</th><th className="p-3">Actions</th></tr></thead>
                    <tbody className="divide-y divide-[#efeae1]">
                      {visibleDocs.map((d) => (
                        <tr key={d.id}>
                          <td className="p-3"><strong className="font-mono">{d.docNumber}</strong><div className="text-[#7a7f84]">{formatDate(d.docDate)}</div></td>
                          <td className="p-3"><span className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${DOC_TYPE_META[d.docType].badgeCls}`}>{DOC_TYPE_META[d.docType].shortLabel}</span></td>
                          <td className="p-3"><strong>{d.customerName || '—'}</strong>{d.customerGstin && <div className="font-mono text-[10px] text-[#926632]">GST: {d.customerGstin}</div>}</td>
                          <td className="p-3 font-mono text-[11px]">{d.ewayBillNo || '—'}{d.vehicleNo && <div className="text-[#7a7f84]">{d.vehicleNo}</div>}</td>
                          <td className="p-3 font-bold">{formatMoney(d.total, settings.currency)}</td>
                          <td className="p-3"><Badge value={d.status} /></td>
                          <td className="p-3">
                            <div className="flex gap-1.5">
                              <button title="Edit / Print" onClick={() => setActiveDoc(d)} className="inline-flex items-center gap-1 rounded border border-[#e5dfd5] px-2.5 py-1 font-semibold hover:bg-[#faf8f4] cursor-pointer"><Printer className="h-3.5 w-3.5" /> Open</button>
                              <button title="Duplicate as new" onClick={() => setActiveDoc({ ...d, id: `doc-${Date.now()}`, docNumber: generateDocNumber(d.docType), status: 'DRAFT', createdAt: new Date().toISOString() })} className="rounded border border-[#e5dfd5] p-1.5 hover:bg-[#faf8f4] cursor-pointer"><Copy className="h-3.5 w-3.5" /></button>
                              <button title="Delete document" onClick={async () => {
                                if (!confirm(`Delete ${d.docNumber}?`)) return;
                                if (!demoMode) await apiRequest(`/api/store/documents/${d.id}`, { method: 'DELETE' }).catch(() => {});
                                setBillingDocs((prev) => prev.filter((x) => x.id !== d.id));
                                logActivity(`Deleted ${d.docType} ${d.docNumber}`, 'billing');
                                toast('Document removed');
                              }} className="rounded border border-red-200 bg-red-50 p-1.5 text-red-700 cursor-pointer"><Trash2 className="h-3.5 w-3.5" /></button>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {visibleDocs.length === 0 && (
                        <tr><td colSpan={7} className="p-8 text-center text-[#7a7f84]">No saved documents yet. Open any order → <strong>Invoice / E-Way</strong> or click <strong>+ New Document / E-Way</strong>.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })()}

          {view === 'invoice-designer' && (can('settings.manage') || can('orders.manage')) && <InvoiceDesignerPanel />}

          {/* VENDOR PAYOUT SUMMARY */}
          {view === 'payouts' && isVendor && (
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-[#e5dfd5] bg-white p-5"><p className="text-[11px] font-bold uppercase text-[#7a7f84]">Total Paid Out</p><p className="font-display text-3xl font-bold text-emerald-700">{formatMoney(myVendorObj?.totalPayout || 0, settings.currency)}</p></div>
              <div className="rounded-xl border border-[#e5dfd5] bg-white p-5"><p className="text-[11px] font-bold uppercase text-[#7a7f84]">Pending Payout</p><p className="font-display text-3xl font-bold text-amber-700">{formatMoney(myVendorObj?.pendingPayout || 0, settings.currency)}</p></div>
              <div className="rounded-xl border border-[#e5dfd5] bg-white p-5"><p className="text-[11px] font-bold uppercase text-[#7a7f84]">Commission / UPI</p><p className="text-lg font-bold">{myVendorObj?.commissionPercent || 12}%</p><p className="text-xs text-[#7a7f84]">{myVendorObj?.upiRef || '—'}</p></div>
            </div>
          )}

          {/* CATEGORIES */}
          {view === 'categories' && can('categories.manage') && (
            <div className="space-y-4">
              <form onSubmit={async (e) => {
                e.preventDefault();
                if (!newCat.name.trim()) return;
                const slug = newCat.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
                if (!demoMode) await apiRequest('/api/store/categories', { method: 'POST', body: JSON.stringify({ id: slug, ...newCat }) });
                else setLocalCategories((p) => [...p, { id: slug, slug, ...newCat, active: true }]);
                toast('Category added!', 'success');
                setNewCat({ name: '', description: '', discountPercent: 0, image: '/assets/home-container.jpg' });
              }} className="rounded-xl border border-[#e5dfd5] bg-white p-5 grid gap-2.5 sm:grid-cols-4 text-xs">
                <input required placeholder="Category Name *" value={newCat.name} onChange={(e) => setNewCat({ ...newCat, name: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
                <input placeholder="Description" value={newCat.description} onChange={(e) => setNewCat({ ...newCat, description: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
                <input type="number" placeholder="Sale %" value={newCat.discountPercent} onChange={(e) => setNewCat({ ...newCat, discountPercent: Number(e.target.value) })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
                <button type="submit" className="rounded-lg bg-[#b8864b] px-4 py-2 font-semibold text-white">+ Add Category</button>
              </form>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {categories.map((c) => (
                  <div key={c.id} className="rounded-xl border border-[#e5dfd5] bg-white p-4 text-xs">
                    <div className="flex justify-between"><strong>{c.name}</strong><Badge value={c.active ? 'ACTIVE' : 'DRAFT'} /></div>
                    <p className="mt-1 text-[#7a7f84]">{c.description}</p>
                    <p className="mt-2 font-semibold text-[#926632]">Sale: {c.discountPercent}%</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* REVIEWS */}
          {view === 'reviews' && can('reviews.manage') && (
            <div className="rounded-xl border border-[#e5dfd5] bg-white overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#faf8f4] text-[10px] uppercase tracking-wider text-[#7a7f84]"><tr><th className="p-3">Author</th><th className="p-3">Rating</th><th className="p-3">Comment</th><th className="p-3">Status</th><th className="p-3">Action</th></tr></thead>
                <tbody className="divide-y divide-[#efeae1]">
                  {activeReviews.map((r) => (
                    <tr key={r.id}>
                      <td className="p-3 font-bold">{r.author}</td><td className="p-3 text-amber-500">{'★'.repeat(r.rating)}</td><td className="p-3 max-w-md">{r.comment}</td><td className="p-3"><Badge value={r.status} /></td>
                      <td className="p-3"><button onClick={async () => { const st = r.status === 'APPROVED' ? 'HIDDEN' : 'APPROVED'; if (!demoMode) await apiRequest(`/api/reviews/${r.id}`, { method: 'PATCH', body: JSON.stringify({ status: st }) }); else setLocalReviews((p) => p.map((x) => x.id === r.id ? { ...x, status: st } : x)); }} className="rounded border border-[#e5dfd5] px-2.5 py-1 font-semibold">{r.status === 'APPROVED' ? 'Hide' : 'Approve'}</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {view === 'designer' && can('designer.edit') && <PageDesignerEditor />}

          {view === 'settings' && can('settings.manage') && (
            <form onSubmit={async (e) => { e.preventDefault(); if (!demoMode) await apiRequest('/api/store/settings', { method: 'PATCH', body: JSON.stringify(settingsDraft) }); setLocalSettings(settingsDraft); toast('Settings saved!', 'success'); }} className="max-w-2xl rounded-xl border border-[#e5dfd5] bg-white p-6 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3"><label className="block"><span className="font-bold text-[#7a7f84]">Store Name</span><input value={settingsDraft.storeName} onChange={(e) => setSettingsDraft({ ...settingsDraft, storeName: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label><label className="block"><span className="font-bold text-[#7a7f84]">GST / Tax (%)</span><input type="number" value={settingsDraft.taxRate} onChange={(e) => setSettingsDraft({ ...settingsDraft, taxRate: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label></div>
              <div className="grid grid-cols-2 gap-3"><label className="block"><span className="font-bold text-[#7a7f84]">Shipping Fee</span><input type="number" value={settingsDraft.shippingFee} onChange={(e) => setSettingsDraft({ ...settingsDraft, shippingFee: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label><label className="block"><span className="font-bold text-[#7a7f84]">Free Ship Above</span><input type="number" value={settingsDraft.freeShippingThreshold} onChange={(e) => setSettingsDraft({ ...settingsDraft, freeShippingThreshold: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label></div>
              <div className="flex flex-wrap gap-2"><button type="submit" className="rounded-lg bg-[#b8864b] px-5 py-2 font-semibold text-white cursor-pointer">Save Settings</button><button type="button" onClick={() => setView('email-settings')} className="rounded-lg border border-[#b8864b] bg-white px-4 py-2 font-semibold text-[#926632] cursor-pointer">Configure Company Email & Alerts →</button>{demoMode && <button type="button" onClick={resetDemoDatabase} className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 font-semibold text-red-700 cursor-pointer">Reset Demo Data</button>}</div>
            </form>
          )}

          {view === 'email-settings' && can('settings.manage') && <EmailSettingsPanel />}

          {view === 'audit-logs' && can('audit.view') && (() => {
            const now = Date.now();
            const startOfToday = new Date(); startOfToday.setHours(0, 0, 0, 0);
            const startOfYesterday = startOfToday.getTime() - 86400000;
            const filteredLogs = auditLogs.filter((l) => {
              const ts = new Date(l.createdAt).getTime();
              if (logRange === 'today' && ts < startOfToday.getTime()) return false;
              if (logRange === 'yesterday' && (ts < startOfYesterday || ts >= startOfToday.getTime())) return false;
              if (logRange === '7d' && ts < now - 7 * 86400000) return false;
              if (logRange === '30d' && ts < now - 30 * 86400000) return false;
              if (logCategoryFilter !== 'all' && l.category !== logCategoryFilter) return false;
              const q = logSearch.trim().toLowerCase();
              return !q || `${l.actor} ${l.action} ${l.category}`.toLowerCase().includes(q);
            });
            const categoriesInLogs = Array.from(new Set(auditLogs.map((l) => l.category)));
            return (
              <div className="rounded-xl border border-[#e5dfd5] bg-white overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5dfd5] px-5 py-3.5">
                  <div>
                    <h3 className="flex items-center gap-2 text-sm font-bold"><History className="h-4 w-4 text-[#926632]" /> Activity & Audit Logs ({filteredLogs.length})</h3>
                    <p className="text-[11px] font-medium text-[#2e6b4f]">Minimum 30-day retention active (persisted with 45-day rolling buffer, up to 500 entries).</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input value={logSearch} onChange={(e) => setLogSearch(e.target.value)} placeholder="Search actor or action..." className="h-8 rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 text-xs" />
                    <select value={logRange} onChange={(e) => setLogRange(e.target.value as typeof logRange)} className="h-8 rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-2.5 text-xs font-semibold">
                      <option value="all">All (30+ Days)</option>
                      <option value="today">Today</option>
                      <option value="yesterday">Yesterday</option>
                      <option value="7d">Last 7 Days</option>
                      <option value="30d">Last 30 Days</option>
                    </select>
                    <select value={logCategoryFilter} onChange={(e) => setLogCategoryFilter(e.target.value)} className="h-8 rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-2.5 text-xs">
                      <option value="all">All Categories</option>
                      {categoriesInLogs.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                    <button onClick={() => exportCsv(filteredLogs, [{ label: 'Timestamp', get: (x) => formatDateTime(x.createdAt) }, { label: 'Actor', get: (x) => x.actor }, { label: 'Category', get: (x) => x.category }, { label: 'Action', get: (x) => x.action }], 'aditya-decor-audit-logs.csv')} className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#e5dfd5] px-3 text-xs font-semibold cursor-pointer"><Download className="h-3.5 w-3.5" /> CSV</button>
                  </div>
                </div>
                <div className="divide-y divide-[#efeae1] text-xs">
                  {filteredLogs.map((l) => (
                    <div key={l.id} className="flex flex-wrap items-start justify-between gap-2 px-5 py-3 hover:bg-[#faf8f4]">
                      <div>
                        <strong>{l.actor}</strong>: <span>{l.action}</span>
                        <div className="mt-0.5 text-[10px] text-[#7a7f84]">{formatDateTime(l.createdAt)}</div>
                      </div>
                      <span className="rounded-full bg-[#f5ecdf] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#926632]">{l.category}</span>
                    </div>
                  ))}
                  {filteredLogs.length === 0 && (
                    <div className="p-8 text-center text-[#7a7f84]">No audit logs match this date range or filter.</div>
                  )}
                </div>
              </div>
            );
          })()}

          {view === 'my-profile' && (
            <form onSubmit={changeOwnPassword} className="max-w-md rounded-xl border border-[#e5dfd5] bg-white p-5 space-y-3 text-xs">
              <h3 className="text-sm font-bold">Change My Password</h3>
              <p className="text-[#7a7f84]">Account: <strong>{user.email}</strong></p>
              <input required type="password" placeholder="Current Password" value={pwForm.currentPassword} onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })} className="w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
              <input required type="password" minLength={6} placeholder="New Password (min 6)" value={pwForm.newPassword} onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })} className="w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
              <input required type="password" minLength={6} placeholder="Confirm New Password" value={pwForm.confirmPassword} onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })} className="w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
              <button type="submit" className="w-full rounded-lg bg-[#141618] py-2 font-semibold text-white">Update Password</button>
            </form>
          )}
        </main>
        </div>
      </div>

      {/* Approve Vendor Quote Modal — Requires Quantity */}
      {approveModal && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4">
          <form onSubmit={confirmApproveQuote} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-3 text-xs">
            <h3 className="font-display text-2xl font-bold text-emerald-700">Approve Vendor Quote</h3>
            <div className="rounded-xl bg-[#faf8f4] border border-[#e5dfd5] p-3"><strong>{approveModal.quote.productName}</strong><br />Vendor: {approveModal.quote.vendorName} • Unit: <strong>{formatMoney(approveModal.quote.unitPrice, settings.currency)}</strong> (Proposed: {approveModal.quote.proposedQty})</div>
            <label className="block"><span className="font-bold">Number of Products to Approve *</span><input required type="number" min={1} max={1000} value={approveModal.qty} onChange={(e) => setApproveModal({ ...approveModal, qty: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-emerald-400 px-3 py-2 text-sm font-bold" /><span className="mt-1 block text-[11px] text-[#7a7f84]">Vendor Payout Added: <strong>{formatMoney(approveModal.quote.unitPrice * Math.max(0, approveModal.qty), settings.currency)}</strong></span></label>
            {!approveModal.quote.productId && <label className="block"><span className="font-bold text-[#7a7f84]">Customer Selling Price</span><input required type="number" min={1} value={approveModal.sellingPrice} onChange={(e) => setApproveModal({ ...approveModal, sellingPrice: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] px-3 py-2" /></label>}
            <textarea rows={2} placeholder="Admin note" value={approveModal.adminNote} onChange={(e) => setApproveModal({ ...approveModal, adminNote: e.target.value })} className="w-full rounded-lg border border-[#e5dfd5] px-3 py-2" />
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setApproveModal(null)} className="rounded-lg border border-[#e5dfd5] px-4 py-2 font-semibold">Cancel</button><button type="submit" className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white">Approve (+{approveModal.qty} Units)</button></div>
          </form>
        </div>
      )}

      {denyModal && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4">
          <form onSubmit={confirmDenyQuote} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-3 text-xs">
            <h3 className="font-display text-2xl font-bold text-red-700">Deny Vendor Quote</h3>
            <p><strong>{denyModal.quote.productName}</strong> from {denyModal.quote.vendorName}</p>
            <textarea rows={3} placeholder="Reason for denying..." value={denyModal.adminNote} onChange={(e) => setDenyModal({ ...denyModal, adminNote: e.target.value })} className="w-full rounded-lg border border-[#e5dfd5] px-3 py-2" />
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setDenyModal(null)} className="rounded-lg border border-[#e5dfd5] px-4 py-2 font-semibold">Cancel</button><button type="submit" className="rounded-lg bg-red-600 px-4 py-2 font-semibold text-white">Deny Quote</button></div>
          </form>
        </div>
      )}

      {editingCreds && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4">
          <form onSubmit={saveCredentials} className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl space-y-3 text-xs">
            <h3 className="font-display text-2xl font-bold">Manage Credentials, Role & Rights</h3>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <input required placeholder="Name" value={editingCreds.name} onChange={(e) => setEditingCreds({ ...editingCreds, name: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
              <input required type="email" placeholder="Login Email" value={editingCreds.email} onChange={(e) => setEditingCreds({ ...editingCreds, email: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
              <input type="password" placeholder="New Password (blank keeps current)" minLength={6} value={editingCreds.password} onChange={(e) => setEditingCreds({ ...editingCreds, password: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
              <select value={editingCreds.vendorId || ''} onChange={(e) => setEditingCreds({ ...editingCreds, vendorId: e.target.value || null })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2"><option value="">No Linked Vendor</option>{activeVendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select>
              <select value={editingCreds.role} onChange={(e) => { const nextRole = e.target.value as UserRole; setEditingCreds({ ...editingCreds, role: nextRole, customPermissions: [...(rolePermissions[nextRole] || [])] }); }} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 font-semibold">
                {(['ADMIN', 'MANAGER', 'SUPERVISOR', 'TELECALLER', 'DESIGNER', 'VENDOR', 'CUSTOMER'] as UserRole[]).map((r) => (
                  <option key={r} value={r}>{ROLE_META[r].label.toUpperCase()}</option>
                ))}
              </select>
              <select value={editingCreds.status} onChange={(e) => setEditingCreds({ ...editingCreds, status: e.target.value as User['status'] })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2"><option value="ACTIVE">ACTIVE</option><option value="VIP">VIP</option><option value="BLOCKED">BLOCKED</option></select>
            </div>

            {editingCreds.role !== 'ADMIN' && editingCreds.role !== 'CUSTOMER' && (
              <div className="rounded-xl border border-[#e5dfd5] bg-[#faf8f4] p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-[#926632]" /> Individual User Rights</span>
                  <div className="flex gap-1.5">
                    <button type="button" onClick={() => setEditingCreds({ ...editingCreds, useCustomRights: false })} className={`rounded-full px-3 py-1 font-semibold cursor-pointer ${!editingCreds.useCustomRights ? 'bg-[#141618] text-white' : 'border border-[#e5dfd5] bg-white'}`}>Use Role Default</button>
                    <button type="button" onClick={() => setEditingCreds({ ...editingCreds, useCustomRights: true })} className={`rounded-full px-3 py-1 font-semibold cursor-pointer ${editingCreds.useCustomRights ? 'bg-[#b8864b] text-white' : 'border border-[#e5dfd5] bg-white'}`}>Custom Rights Override</button>
                  </div>
                </div>
                {editingCreds.useCustomRights ? (
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 md:grid-cols-3 pt-1">
                    {ALL_PERMISSIONS.map((perm) => {
                      const checked = editingCreds.customPermissions.includes(perm.key);
                      return (
                        <label key={perm.key} className="flex items-center gap-2 rounded-lg border border-[#e5dfd5] bg-white px-2.5 py-1.5 cursor-pointer hover:border-[#b8864b]">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => {
                              const next = checked
                                ? editingCreds.customPermissions.filter((p) => p !== perm.key)
                                : [...editingCreds.customPermissions, perm.key];
                              setEditingCreds({ ...editingCreds, customPermissions: next });
                            }}
                            className="accent-[#b8864b]"
                          />
                          <span className="font-medium leading-tight">{perm.label}</span>
                        </label>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-[11px] text-[#7a7f84]">Inheriting {(rolePermissions[editingCreds.role] || []).length} rights from the <strong>{ROLE_META[editingCreds.role].label}</strong> role template.</p>
                )}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1"><button type="button" onClick={() => setEditingCreds(null)} className="rounded-lg border border-[#e5dfd5] px-4 py-2 font-semibold cursor-pointer">Cancel</button><button type="submit" className="rounded-lg bg-[#b8864b] px-4 py-2 font-semibold text-white cursor-pointer">Save Credentials & Rights</button></div>
          </form>
        </div>
      )}

      {editingCustomer && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4">
          <form onSubmit={saveCustomer} className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl space-y-3 text-xs">
            <h3 className="font-display text-2xl font-bold">{editingCustomer.id ? 'Edit Customer' : 'Add Offline / Manual Customer'}</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block"><span className="font-bold text-[#7a7f84]">Full Name *</span><input required value={editingCustomer.name || ''} onChange={(e) => setEditingCustomer({ ...editingCustomer, name: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
              <label className="block"><span className="font-bold text-[#7a7f84]">Phone Number *</span><input required value={editingCustomer.phone || ''} onChange={(e) => setEditingCustomer({ ...editingCustomer, phone: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
              <label className="block"><span className="font-bold text-[#7a7f84]">Company / Business Name</span><input placeholder="Optional" value={editingCustomer.companyName || ''} onChange={(e) => setEditingCustomer({ ...editingCustomer, companyName: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
              <label className="block"><span className="font-bold text-[#7a7f84]">GSTIN / GST No.</span><input placeholder="e.g. 06AABCA1234F1Z5" value={editingCustomer.gstin || ''} onChange={(e) => setEditingCustomer({ ...editingCustomer, gstin: e.target.value.toUpperCase() })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 font-mono uppercase" /></label>
              <label className="block"><span className="font-bold text-[#7a7f84]">PAN Number</span><input placeholder="Optional" value={editingCustomer.pan || ''} onChange={(e) => setEditingCustomer({ ...editingCustomer, pan: e.target.value.toUpperCase() })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 font-mono uppercase" /></label>
              <label className="block"><span className="font-bold text-[#7a7f84]">Email (optional)</span><input type="email" placeholder="Auto-generated if blank" value={editingCustomer.email || ''} onChange={(e) => setEditingCustomer({ ...editingCustomer, email: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
              <label className="block"><span className="font-bold text-[#7a7f84]">City</span><input value={editingCustomer.city || ''} onChange={(e) => setEditingCustomer({ ...editingCustomer, city: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
              <label className="block"><span className="font-bold text-[#7a7f84]">State & Code</span><div className="mt-1 flex gap-1.5"><input placeholder="State" value={editingCustomer.stateName || ''} onChange={(e) => setEditingCustomer({ ...editingCustomer, stateName: e.target.value })} className="w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-2.5 py-2" /><input placeholder="06" value={editingCustomer.stateCode || ''} onChange={(e) => setEditingCustomer({ ...editingCustomer, stateCode: e.target.value })} className="w-12 rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-2 py-2 text-center font-mono" /></div></label>
              <label className="block"><span className="font-bold text-[#7a7f84]">Pincode</span><input placeholder="122002" value={editingCustomer.pincode || ''} onChange={(e) => setEditingCustomer({ ...editingCustomer, pincode: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 font-mono" /></label>
              <label className="block"><span className="font-bold text-[#7a7f84]">Acquisition Source</span><select value={editingCustomer.source || 'OFFLINE_STORE'} onChange={(e) => setEditingCustomer({ ...editingCustomer, source: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 font-semibold"><option value="OFFLINE_STORE">Offline / Walk-in</option><option value="PHONE_CALL">Phone Call</option><option value="WHATSAPP">WhatsApp</option><option value="REFERRAL">Referral</option><option value="ONLINE">Website / Online</option><option value="OTHER">Other</option></select></label>
            </div>
            <label className="block"><span className="font-bold text-[#7a7f84]">Billing / Delivery Address</span><input value={editingCustomer.address || ''} onChange={(e) => setEditingCustomer({ ...editingCustomer, address: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block"><span className="font-bold text-[#7a7f84]">Status</span><select value={editingCustomer.status || 'ACTIVE'} onChange={(e) => setEditingCustomer({ ...editingCustomer, status: e.target.value as User['status'] })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2"><option value="ACTIVE">ACTIVE</option><option value="VIP">VIP</option><option value="BLOCKED">BLOCKED</option></select></label>
              <label className="block"><span className="font-bold text-[#7a7f84]">Password (optional, default user123)</span><input type="password" minLength={6} value={editingCustomer.password || ''} onChange={(e) => setEditingCustomer({ ...editingCustomer, password: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
            </div>
            <label className="block"><span className="font-bold text-[#7a7f84]">Notes / Requirements</span><textarea rows={2} value={editingCustomer.notes || ''} onChange={(e) => setEditingCustomer({ ...editingCustomer, notes: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
            <p className="text-[10px] text-[#2e6b4f] font-medium">GSTIN, Company Name, Address, State & Pincode automatically populate on all Invoices & E-Way Bills for this customer.</p>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setEditingCustomer(null)} className="rounded-lg border border-[#e5dfd5] px-4 py-2 font-semibold cursor-pointer">Cancel</button>
              <button type="submit" className="rounded-lg bg-[#b8864b] px-4 py-2 font-semibold text-white hover:bg-[#926632] cursor-pointer">{editingCustomer.id ? 'Save Customer' : 'Add Customer'}</button>
            </div>
          </form>
        </div>
      )}

      <OfflineOrderModal
        key={editingOrder ? `edit-${editingOrder.id}` : 'new-order'}
        open={showOfflineOrder}
        initialOrder={editingOrder}
        products={allProducts}
        customers={customerList}
        settings={settings}
        onClose={() => { setShowOfflineOrder(false); setEditingOrder(null); }}
        onCreate={handleCreateOfflineOrder}
      />

      {editingVendor && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4">
          <form onSubmit={saveVendor} className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl space-y-3 text-xs">
            <h3 className="font-display text-2xl font-bold">{editingVendor.id ? 'Modify Vendor' : 'Create Vendor'}</h3>
            <div className="grid grid-cols-2 gap-3">
              <input required placeholder="Company Name *" value={editingVendor.name || ''} onChange={(e) => setEditingVendor({ ...editingVendor, name: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
              <input placeholder="Contact Person" value={editingVendor.contactPerson || ''} onChange={(e) => setEditingVendor({ ...editingVendor, contactPerson: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
              <input required type="email" placeholder="Email *" value={editingVendor.email || ''} onChange={(e) => setEditingVendor({ ...editingVendor, email: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
              <input placeholder="Phone" value={editingVendor.phone || ''} onChange={(e) => setEditingVendor({ ...editingVendor, phone: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
              <input placeholder="GSTIN / GST No." value={editingVendor.gstin || ''} onChange={(e) => setEditingVendor({ ...editingVendor, gstin: e.target.value.toUpperCase() })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 font-mono uppercase" />
              <input placeholder="PAN Number" value={editingVendor.pan || ''} onChange={(e) => setEditingVendor({ ...editingVendor, pan: e.target.value.toUpperCase() })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 font-mono uppercase" />
              <input placeholder="City" value={editingVendor.city || ''} onChange={(e) => setEditingVendor({ ...editingVendor, city: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
              <div className="flex gap-1.5"><input placeholder="State" value={editingVendor.stateName || ''} onChange={(e) => setEditingVendor({ ...editingVendor, stateName: e.target.value })} className="w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-2.5 py-2" /><input placeholder="Code" value={editingVendor.stateCode || ''} onChange={(e) => setEditingVendor({ ...editingVendor, stateCode: e.target.value })} className="w-14 rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-2 py-2 text-center font-mono" /></div>
              <input placeholder="Pincode" value={editingVendor.pincode || ''} onChange={(e) => setEditingVendor({ ...editingVendor, pincode: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 font-mono" />
              <input placeholder="Specialty" value={editingVendor.specialty || ''} onChange={(e) => setEditingVendor({ ...editingVendor, specialty: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
              <input type="number" placeholder="Commission %" value={editingVendor.commissionPercent ?? 12} onChange={(e) => setEditingVendor({ ...editingVendor, commissionPercent: Number(e.target.value) })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
              <select value={editingVendor.status || 'ACTIVE'} onChange={(e) => setEditingVendor({ ...editingVendor, status: e.target.value as Vendor['status'] })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2"><option value="ACTIVE">ACTIVE</option><option value="PENDING">PENDING</option><option value="PAUSED">PAUSED</option></select>
            </div>
            <input placeholder="Full Billing Address" value={editingVendor.address || ''} onChange={(e) => setEditingVendor({ ...editingVendor, address: e.target.value })} className="w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
            <input placeholder="UPI / Bank Reference" value={editingVendor.upiRef || ''} onChange={(e) => setEditingVendor({ ...editingVendor, upiRef: e.target.value })} className="w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
            <p className="text-[10px] text-[#2e6b4f] font-medium">Vendor GSTIN, Address & State automatically populate when creating a Vendor Invoice / Statement.</p>
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setEditingVendor(null)} className="rounded-lg border border-[#e5dfd5] px-4 py-2 font-semibold cursor-pointer">Cancel</button><button type="submit" className="rounded-lg bg-[#b8864b] px-4 py-2 font-semibold text-white cursor-pointer">Save Vendor</button></div>
          </form>
        </div>
      )}

      {editingContact && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4">
          <form onSubmit={saveContact} className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl space-y-3 text-xs">
            <h3 className="font-display text-2xl font-bold">{editingContact.id ? 'Edit Contact Query' : 'Add Contact Query'}</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block"><span className="font-bold text-[#7a7f84]">Name *</span><input required value={editingContact.name || ''} onChange={(e) => setEditingContact({ ...editingContact, name: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
              <label className="block"><span className="font-bold text-[#7a7f84]">Email *</span><input required type="email" value={editingContact.email || ''} onChange={(e) => setEditingContact({ ...editingContact, email: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
              <label className="block"><span className="font-bold text-[#7a7f84]">Phone</span><input value={editingContact.phone || ''} onChange={(e) => setEditingContact({ ...editingContact, phone: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
              <label className="block"><span className="font-bold text-[#7a7f84]">Status</span><select value={editingContact.status || 'NEW'} onChange={(e) => setEditingContact({ ...editingContact, status: e.target.value as ContactQuery['status'] })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 font-semibold"><option value="NEW">NEW</option><option value="IN_PROGRESS">IN PROGRESS</option><option value="RESOLVED">RESOLVED</option></select></label>
            </div>
            <label className="block"><span className="font-bold text-[#7a7f84]">Subject *</span><input required value={editingContact.subject || ''} onChange={(e) => setEditingContact({ ...editingContact, subject: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
            <label className="block"><span className="font-bold text-[#7a7f84]">Message *</span><textarea required rows={3} value={editingContact.message || ''} onChange={(e) => setEditingContact({ ...editingContact, message: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
            <label className="block"><span className="font-bold text-[#7a7f84]">Admin Follow-up Note</span><textarea rows={2} placeholder="Internal note, callback date, quote sent..." value={editingContact.adminNote || ''} onChange={(e) => setEditingContact({ ...editingContact, adminNote: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setEditingContact(null)} className="rounded-lg border border-[#e5dfd5] px-4 py-2 font-semibold cursor-pointer">Cancel</button>
              <button type="submit" className="rounded-lg bg-[#b8864b] px-4 py-2 font-semibold text-white hover:bg-[#926632] cursor-pointer">{editingContact.id ? 'Save Changes' : 'Add Contact'}</button>
            </div>
          </form>
        </div>
      )}

      {editingInvItem && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!editingInvItem.name.trim() || !editingInvItem.sku.trim()) return toast('Name & SKU required.', 'error');
              const payload = {
                sku: editingInvItem.sku.trim(),
                name: editingInvItem.name.trim(),
                categoryId: editingInvItem.categoryId,
                vendorId: isVendor ? user.vendorId : (activeVendors[0]?.id || null),
                size: editingInvItem.size || '20 ft',
                dimensions: editingInvItem.size || '20 ft',
                material: 'Insulated Architectural Steel',
                mrp: Math.round(editingInvItem.price * 1.15),
                price: Number(editingInvItem.price || 0),
                costPrice: Number(editingInvItem.costPrice || 0),
                stock: Math.max(0, Number(editingInvItem.stock || 0)),
                lowStockThreshold: Math.max(0, Number(editingInvItem.lowStockThreshold || 2)),
                status: editingInvItem.status,
                featured: false,
                badge: editingInvItem.id ? '' : 'New Stock',
                leadTime: '14–18 days',
                warranty: '10 Years Structural',
                image: '/assets/home-container.jpg',
                colors: [{ name: 'Matte Charcoal', hex: '#282c30' }],
                addons: [],
                description: 'Managed via Inventory console.',
                highlights: ['Factory inspected']
              };
              try {
                if (!demoMode) {
                  if (editingInvItem.id) await apiRequest(`/api/products/${editingInvItem.id}`, { method: 'PATCH', body: JSON.stringify({ name: payload.name, sku: payload.sku, categoryId: payload.categoryId, size: payload.size, price: payload.price, costPrice: payload.costPrice, stock: payload.stock, lowStockThreshold: payload.lowStockThreshold, status: payload.status }) });
                  else await apiRequest('/api/products', { method: 'POST', body: JSON.stringify(payload) });
                  await loadApiData();
                } else {
                  if (editingInvItem.id) {
                    setLocalProducts((prev) => prev.map((x) => x.id === editingInvItem.id ? { ...x, name: payload.name, sku: payload.sku, categoryId: payload.categoryId, size: payload.size, price: payload.price, costPrice: payload.costPrice, stock: payload.stock, lowStockThreshold: payload.lowStockThreshold, status: payload.status } : x));
                  } else {
                    setLocalProducts((prev) => [{ ...payload, id: `prd-${Date.now()}`, rating: 4.8, reviewsCount: 0 }, ...prev]);
                  }
                }
                logActivity(`${editingInvItem.id ? 'Updated' : 'Added'} inventory item ${payload.name} (Qty: ${payload.stock})`, 'inventory');
                toast(editingInvItem.id ? 'Inventory item updated!' : 'Inventory item added!', 'success');
                setEditingInvItem(null);
              } catch (err: any) { toast(err.message, 'error'); }
            }}
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl space-y-3 text-xs"
          >
            <h3 className="font-display text-2xl font-bold">{editingInvItem.id ? 'Edit Inventory Item' : 'Add Inventory Item'}</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block sm:col-span-2"><span className="font-bold text-[#7a7f84]">Item / Product Name *</span><input required value={editingInvItem.name} onChange={(e) => setEditingInvItem({ ...editingInvItem, name: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
              <label className="block"><span className="font-bold text-[#7a7f84]">SKU *</span><input required value={editingInvItem.sku} onChange={(e) => setEditingInvItem({ ...editingInvItem, sku: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 font-mono" /></label>
              <label className="block"><span className="font-bold text-[#7a7f84]">Category</span><select value={editingInvItem.categoryId} onChange={(e) => setEditingInvItem({ ...editingInvItem, categoryId: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2">{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
              <label className="block"><span className="font-bold text-[#7a7f84]">Stock Qty *</span><input required type="number" min={0} value={editingInvItem.stock} onChange={(e) => setEditingInvItem({ ...editingInvItem, stock: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 font-bold" /></label>
              <label className="block"><span className="font-bold text-[#7a7f84]">Low Stock Alert</span><input type="number" min={0} value={editingInvItem.lowStockThreshold} onChange={(e) => setEditingInvItem({ ...editingInvItem, lowStockThreshold: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
              <label className="block"><span className="font-bold text-[#7a7f84]">Selling Price</span><input type="number" min={0} value={editingInvItem.price} onChange={(e) => setEditingInvItem({ ...editingInvItem, price: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
              <label className="block"><span className="font-bold text-[#7a7f84]">Cost Price</span><input type="number" min={0} value={editingInvItem.costPrice} onChange={(e) => setEditingInvItem({ ...editingInvItem, costPrice: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
              <label className="block"><span className="font-bold text-[#7a7f84]">Size</span><input value={editingInvItem.size} onChange={(e) => setEditingInvItem({ ...editingInvItem, size: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
              <label className="block"><span className="font-bold text-[#7a7f84]">Status</span><select value={editingInvItem.status} onChange={(e) => setEditingInvItem({ ...editingInvItem, status: e.target.value as Product['status'] })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2"><option value="ACTIVE">ACTIVE</option><option value="DRAFT">DRAFT</option><option value="OUT_OF_STOCK">OUT_OF_STOCK</option></select></label>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setEditingInvItem(null)} className="rounded-lg border border-[#e5dfd5] px-4 py-2 font-semibold cursor-pointer">Cancel</button>
              <button type="submit" className="rounded-lg bg-[#b8864b] px-4 py-2 font-semibold text-white cursor-pointer">{editingInvItem.id ? 'Save Changes' : 'Add Item'}</button>
            </div>
          </form>
        </div>
      )}

      {trackingOrder && (
        <OrderTrackingModal
          order={trackingOrder}
          actorName={user.name}
          onClose={() => setTrackingOrder(null)}
          onSave={async (patch, notifyCustomer) => {
            if (!demoMode) {
              await apiRequest(`/api/orders/${trackingOrder.id}`, {
                method: 'PATCH',
                body: JSON.stringify(patch)
              });
              await loadApiData();
            } else {
              setLocalOrders((prev) =>
                prev.map((x) => (x.id === trackingOrder.id ? { ...x, ...patch } : x))
              );
            }
            const label = getOrderStatusMeta(patch.status).label;
            logActivity(
              `Updated tracking for ${trackingOrder.orderNumber}: ${label}${patch.trackingNumber ? ` (${patch.trackingNumber})` : ''}`,
              'orders'
            );
            if (notifyCustomer && trackingOrder.customerEmail) {
              const latestNote = patch.trackingEvents[0]?.note || '';
              const statusSummary = [
                label,
                patch.courierName ? `Courier: ${patch.courierName}` : '',
                patch.trackingNumber ? `Tracking #: ${patch.trackingNumber}` : '',
                patch.trackingLocation ? `Location: ${patch.trackingLocation}` : '',
                patch.estimatedDelivery ? `ETA: ${patch.estimatedDelivery}` : '',
                latestNote ? `Note: ${latestNote}` : ''
              ].filter(Boolean).join(' • ');
              const re = renderEmailTemplate(getEmailTemplate(emailSettings, 'orderStatusChanged'), {
                customer_name: trackingOrder.customerName,
                order_number: trackingOrder.orderNumber,
                status: statusSummary,
                company_name: settings.storeName,
                signature: emailSettings.signature
              });
              sendStatusEmail({
                toEmail: trackingOrder.customerEmail,
                subject: re.subject,
                body: re.body,
                event: 'order_tracking_updated',
                triggerKey: 'orderStatusChanged'
              });
            }
            toast(`Tracking saved & synced live for ${trackingOrder.orderNumber}!`, 'success');
          }}
        />
      )}

      {activatingUser && (
        <ActivateUserOtpModal
          target={activatingUser}
          onClose={() => setActivatingUser(null)}
          onSendOtp={sendAccountActivationOtp}
          onVerifyOtp={verifyAccountActivationOtp}
        />
      )}

      {activeDoc && (
        <DocumentModal
          key={activeDoc.id}
          doc={activeDoc}
          template={invoiceTemplate}
          currency={settings.currency}
          onClose={() => setActiveDoc(null)}
          onSave={async (saved) => {
            if (!demoMode) {
              await apiRequest('/api/store/documents', { method: 'POST', body: JSON.stringify(saved) }).catch(() => {});
            }
            setBillingDocs((prev) => {
              const exists = prev.some((x) => x.id === saved.id || x.docNumber === saved.docNumber);
              return exists ? prev.map((x) => (x.id === saved.id || x.docNumber === saved.docNumber ? saved : x)) : [saved, ...prev];
            });
            logActivity(`Saved ${DOC_TYPE_META[saved.docType].label} ${saved.docNumber} (${saved.customerName || 'Customer'})`, 'billing');
            if (saved.customerEmail) {
              const rendered = renderEmailTemplate(getEmailTemplate(emailSettings, 'invoiceGenerated'), {
                customer_name: saved.customerName,
                doc_type: DOC_TYPE_META[saved.docType].label,
                doc_number: saved.docNumber,
                amount: formatMoney(saved.total, settings.currency),
                gstin: saved.customerGstin || '—',
                eway_bill_no: saved.ewayBillNo || '—',
                vehicle_no: saved.vehicleNo || '—',
                company_name: settings.storeName,
                signature: emailSettings.signature
              });
              sendStatusEmail({
                toEmail: saved.customerEmail,
                subject: rendered.subject,
                body: rendered.body,
                event: 'invoice_generated',
                triggerKey: 'invoiceGenerated',
                ccAdmin: true
              });
            }
            toast(`${DOC_TYPE_META[saved.docType].label} ${saved.docNumber} saved!`, 'success');
            setActiveDoc(saved);
          }}
        />
      )}
    </div>
  );
}
