import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import type {
  AuditLog,
  BillingDocument,
  CartItem,
  Category,
  ContactQuery,
  Coupon,
  CurrencyCode,
  EmailLogEntry,
  EmailSettings,
  EmailTriggers,
  InvoiceTemplate,
  Order,
  OtpChallengeInfo,
  PageContent,
  Product,
  Promotion,
  Review,
  RolePermissionsMap,
  StoreSetting,
  User,
  Vendor,
  VendorQuote
} from '../types';
import { apiRequest, getToken, setToken, isApiConfigured } from '../lib/api';
import { DEFAULT_ROLE_PERMISSIONS } from '../lib/permissions';
import { DEFAULT_INVOICE_TEMPLATE } from '../lib/invoiceDefaults';
import { DEFAULT_EMAIL_TEMPLATES, getEmailTemplate, renderEmailTemplate } from '../lib/emailDefaults';
import {
  DEMO_CATEGORIES,
  DEMO_CONTACTS,
  DEMO_COUPONS,
  DEMO_LOGS,
  DEMO_ORDERS,
  DEMO_PAGE_CONTENT,
  DEMO_PRODUCTS,
  DEMO_PROMOTIONS,
  DEMO_REVIEWS,
  DEMO_SETTINGS,
  DEMO_USERS,
  DEMO_VENDORS,
  DEMO_VENDOR_QUOTES
} from '../lib/demoData';

interface ToastItem {
  id: number;
  msg: string;
  type: 'info' | 'success' | 'error';
}

type StoredUser = User & { password?: string };

interface PreviewOtpRecord {
  challengeId: string;
  userId: string;
  email: string;
  name: string;
  role: User['role'];
  purpose: 'staff_login' | 'admin_activation';
  code: string;
  expiresAt: number;
}

export type LoginStepResult =
  | { otpRequired: false; user: User }
  | { otpRequired: true; challenge: OtpChallengeInfo };

interface StoreContextValue {
  loading: boolean;
  demoMode: boolean;
  settings: StoreSetting;
  pageContent: PageContent;
  promotions: Promotion[];
  categories: Category[];
  products: Product[];
  coupons: Coupon[];
  reviews: Review[];
  vendors: Vendor[];
  contacts: ContactQuery[];
  vendorQuotes: VendorQuote[];
  localUsers: StoredUser[];
  rolePermissions: RolePermissionsMap;
  auditLogs: AuditLog[];
  invoiceTemplate: InvoiceTemplate;
  billingDocs: BillingDocument[];
  emailSettings: EmailSettings;
  emailLogs: EmailLogEntry[];
  user: User | null;
  cart: CartItem[];
  wishlist: string[];
  toasts: ToastItem[];
  demoOrders: Order[];
  toast: (msg: string, type?: 'info' | 'success' | 'error') => void;
  setCurrency: (c: CurrencyCode) => void;
  addToCart: (product: Product, color?: string, addonIds?: string[], qty?: number) => void;
  updateCartQty: (key: string, delta: number) => void;
  removeFromCart: (key: string) => void;
  clearCart: () => void;
  toggleWishlist: (productId: string) => void;
  login: (email: string, password: string) => Promise<LoginStepResult>;
  verifyLoginOtp: (challengeId: string, code: string) => Promise<User>;
  resendLoginOtp: (challengeId: string) => Promise<OtpChallengeInfo>;
  sendAccountActivationOtp: (userId: string) => Promise<OtpChallengeInfo>;
  verifyAccountActivationOtp: (userId: string, challengeId: string, code: string) => Promise<User>;
  register: (payload: {
    name: string; email: string; password: string; phone?: string; city?: string;
    companyName?: string; gstin?: string; address?: string; stateName?: string; stateCode?: string; pincode?: string;
  }) => Promise<User>;
  logout: () => void;
  refreshStore: () => Promise<void>;
  savePageContent: (next: PageContent) => Promise<void>;
  saveRolePermissions: (next: RolePermissionsMap) => Promise<void>;
  saveInvoiceTemplate: (next: InvoiceTemplate) => Promise<void>;
  saveEmailSettings: (next: EmailSettings) => Promise<void>;
  sendStatusEmail: (payload: {
    toEmail: string; subject: string; body: string; event: string;
    triggerKey?: keyof EmailTriggers; ccAdmin?: boolean; force?: boolean;
  }) => Promise<void>;
  setBillingDocs: React.Dispatch<React.SetStateAction<BillingDocument[]>>;
  logActivity: (action: string, category?: string, actorOverride?: string) => void;
  recordDemoOrder: (order: Order) => void;
  setLocalProducts: React.Dispatch<React.SetStateAction<Product[]>>;
  setLocalSettings: React.Dispatch<React.SetStateAction<StoreSetting>>;
  setLocalCategories: React.Dispatch<React.SetStateAction<Category[]>>;
  setLocalCoupons: React.Dispatch<React.SetStateAction<Coupon[]>>;
  setLocalReviews: React.Dispatch<React.SetStateAction<Review[]>>;
  setLocalPromotions: React.Dispatch<React.SetStateAction<Promotion[]>>;
  setLocalVendors: React.Dispatch<React.SetStateAction<Vendor[]>>;
  setLocalContacts: React.Dispatch<React.SetStateAction<ContactQuery[]>>;
  setLocalVendorQuotes: React.Dispatch<React.SetStateAction<VendorQuote[]>>;
  setLocalUsers: React.Dispatch<React.SetStateAction<StoredUser[]>>;
  setLocalOrders: React.Dispatch<React.SetStateAction<Order[]>>;
  resetDemoDatabase: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

const CART_KEY = 'aditya_decor_v2_cart';
const WISH_KEY = 'aditya_decor_v2_wish';
const DB_KEY = 'aditya_decor_shared_db_v4';
const RT_CHANNEL = 'aditya_decor_realtime_v4';

const DEFAULT_PASSWORDS: Record<string, string> = {
  'admin@adityadecor.in': 'admin123',
  'manager@adityadecor.in': 'manager123',
  'supervisor@adityadecor.in': 'supervisor123',
  'telecaller@adityadecor.in': 'telecaller123',
  'designer@adityadecor.in': 'designer123',
  'vendor@adityadecor.in': 'vendor123',
  'priya@example.com': 'user123',
  'arjun.m@apexmalls.in': 'user123'
};

const SEEDED_USERS: StoredUser[] = DEMO_USERS.map((u) => ({
  ...u,
  accountActivated: true,
  activatedAt: u.joinedAt || new Date().toISOString(),
  password: DEFAULT_PASSWORDS[u.email.toLowerCase()] || 'user123'
}));

function loadInitialUsers(): StoredUser[] {
  const saved = loadLocal<StoredUser[]>('users', SEEDED_USERS);
  const existingEmails = new Set(saved.map((u) => u.email.toLowerCase()));
  const missing = SEEDED_USERS.filter((u) => !existingEmails.has(u.email.toLowerCase()));
  return missing.length > 0 ? [...saved, ...missing] : saved;
}

function loadInitialRolePerms(): RolePermissionsMap {
  const saved = loadLocal<Partial<RolePermissionsMap>>('rolePermissions', DEFAULT_ROLE_PERMISSIONS);
  return { ...DEFAULT_ROLE_PERMISSIONS, ...saved };
}

function pruneOldLogs(list: AuditLog[]): AuditLog[] {
  const cutoff = Date.now() - 45 * 86400000; // retain minimum 30+ days (45 days buffer)
  return list
    .filter((l) => {
      const ts = new Date(l.createdAt).getTime();
      return Number.isNaN(ts) || ts >= cutoff;
    })
    .slice(0, 500);
}

const DEFAULT_EMAIL_SETTINGS: EmailSettings = {
  senderName: 'Aditya Decor',
  fromEmail: 'orders@adityadecor.in',
  replyToEmail: 'hello@adityadecor.in',
  adminNotifyEmail: 'admin@adityadecor.in',
  ccAdminOnOrders: true,
  smtpHost: '',
  smtpPort: 587,
  smtpUser: '',
  provider: 'preview',
  autoSendEnabled: true,
  emailActivated: false,
  requireStaffOtp: true,
  requireAdminActivationOtp: true,
  triggers: {
    orderPlaced: true,
    orderStatusChanged: true,
    paymentStatusChanged: true,
    invoiceGenerated: true,
    customerSignup: true,
    vendorQuoteDecision: true,
    vendorPayoutSettled: true,
    contactUpdates: true
  },
  templates: DEFAULT_EMAIL_TEMPLATES,
  signature: 'Warm regards,\nAditya Decor Team\nhello@adityadecor.in • +91 98200 44120'
};

function loadInitialLogs(): AuditLog[] {
  const saved = loadLocal<AuditLog[] | null>('auditLogs', null);
  if (!saved || !Array.isArray(saved) || saved.length === 0) return DEMO_LOGS;
  return pruneOldLogs(saved);
}

function loadLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed[key] !== undefined ? (parsed[key] as T) : fallback;
  } catch {
    return fallback;
  }
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [demoMode, setDemoMode] = useState(!isApiConfigured());
  const [settings, setSettings] = useState<StoreSetting>(() => loadLocal('settings', DEMO_SETTINGS));
  const [pageContent, setPageContent] = useState<PageContent>(() => loadLocal('pageContent', DEMO_PAGE_CONTENT));
  const [promotions, setPromotions] = useState<Promotion[]>(() => loadLocal('promotions', DEMO_PROMOTIONS));
  const [categories, setCategories] = useState<Category[]>(() => loadLocal('categories', DEMO_CATEGORIES));
  const [products, setProducts] = useState<Product[]>(() => loadLocal('products', DEMO_PRODUCTS));
  const [coupons, setCoupons] = useState<Coupon[]>(() => loadLocal('coupons', DEMO_COUPONS));
  const [reviews, setReviews] = useState<Review[]>(() => loadLocal('reviews', DEMO_REVIEWS));
  const [vendors, setVendors] = useState<Vendor[]>(() => loadLocal('vendors', DEMO_VENDORS));
  const [contacts, setContacts] = useState<ContactQuery[]>(() => loadLocal('contacts', DEMO_CONTACTS));
  const [vendorQuotes, setVendorQuotes] = useState<VendorQuote[]>(() => loadLocal('vendorQuotes', DEMO_VENDOR_QUOTES));
  const [localUsers, setLocalUsers] = useState<StoredUser[]>(() => loadInitialUsers());
  const [rolePermissions, setRolePermissions] = useState<RolePermissionsMap>(() => loadInitialRolePerms());
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(() => loadInitialLogs());
  const [invoiceTemplate, setInvoiceTemplate] = useState<InvoiceTemplate>(() => ({
    ...DEFAULT_INVOICE_TEMPLATE,
    ...loadLocal<Partial<InvoiceTemplate>>('invoiceTemplate', {})
  }));
  const [billingDocs, setBillingDocs] = useState<BillingDocument[]>(() => loadLocal<BillingDocument[]>('billingDocs', []));
  const [emailSettings, setEmailSettings] = useState<EmailSettings>(() => {
    const saved = loadLocal<Partial<EmailSettings>>('emailSettings', {});
    return {
      ...DEFAULT_EMAIL_SETTINGS,
      ...saved,
      triggers: { ...DEFAULT_EMAIL_SETTINGS.triggers, ...(saved.triggers || {}) },
      templates: { ...DEFAULT_EMAIL_TEMPLATES, ...(saved.templates || {}) }
    };
  });
  const [emailLogs, setEmailLogs] = useState<EmailLogEntry[]>(() => loadLocal<EmailLogEntry[]>('emailLogs', []));
  const [demoOrders, setDemoOrders] = useState<Order[]>(() => loadLocal('orders', DEMO_ORDERS));
  const [user, setUser] = useState<User | null>(() => {
    try {
      const saved = localStorage.getItem('aditya_decor_session_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const otpStoreRef = useRef<Record<string, PreviewOtpRecord>>({});

  const [cart, setCart] = useState<CartItem[]>(() => {
    try { return JSON.parse(localStorage.getItem(CART_KEY) || '[]'); } catch { return []; }
  });
  const [wishlist, setWishlist] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem(WISH_KEY) || '[]'); } catch { return []; }
  });

  const applyingRemote = useRef(false);
  const channelRef = useRef<BroadcastChannel | null>(null);

  const applySnapshot = useCallback((parsed: any) => {
    applyingRemote.current = true;
    if (parsed.settings) setSettings(parsed.settings);
    if (parsed.pageContent) setPageContent(parsed.pageContent);
    if (parsed.promotions) setPromotions(parsed.promotions);
    if (parsed.categories) setCategories(parsed.categories);
    if (parsed.products) setProducts(parsed.products);
    if (parsed.coupons) setCoupons(parsed.coupons);
    if (parsed.reviews) setReviews(parsed.reviews);
    if (parsed.vendors) setVendors(parsed.vendors);
    if (parsed.contacts) setContacts(parsed.contacts);
    if (parsed.vendorQuotes) setVendorQuotes(parsed.vendorQuotes);
    if (parsed.users) setLocalUsers(parsed.users);
    if (parsed.rolePermissions) setRolePermissions({ ...DEFAULT_ROLE_PERMISSIONS, ...parsed.rolePermissions });
    if (parsed.auditLogs) setAuditLogs(pruneOldLogs(parsed.auditLogs));
    if (parsed.invoiceTemplate) setInvoiceTemplate({ ...DEFAULT_INVOICE_TEMPLATE, ...parsed.invoiceTemplate });
    if (parsed.billingDocs) setBillingDocs(parsed.billingDocs);
    if (parsed.emailSettings) setEmailSettings({
      ...DEFAULT_EMAIL_SETTINGS,
      ...parsed.emailSettings,
      triggers: { ...DEFAULT_EMAIL_SETTINGS.triggers, ...(parsed.emailSettings.triggers || {}) },
      templates: { ...DEFAULT_EMAIL_TEMPLATES, ...(parsed.emailSettings.templates || {}) }
    });
    if (parsed.emailLogs) setEmailLogs(parsed.emailLogs);
    if (parsed.orders) setDemoOrders(parsed.orders);
    setTimeout(() => { applyingRemote.current = false; }, 50);
  }, []);

  // BroadcastChannel real-time sync across ALL tabs, windows, and roles
  useEffect(() => {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(RT_CHANNEL);
      channelRef.current = ch;
      ch.onmessage = (ev) => {
        if (ev.data?.type === 'SYNC' && ev.data.payload) {
          applySnapshot(ev.data.payload);
        }
      };
      return () => ch.close();
    }
  }, [applySnapshot]);

  // Persist & broadcast local shared DB on every change
  useEffect(() => {
    if (!demoMode || applyingRemote.current) return;
    const snapshot = {
      settings, pageContent, promotions, categories, products, coupons,
      reviews, vendors, contacts, vendorQuotes, users: localUsers, rolePermissions,
      auditLogs, invoiceTemplate, billingDocs, emailSettings, emailLogs, orders: demoOrders,
      _ts: Date.now()
    };
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(snapshot));
      channelRef.current?.postMessage({ type: 'SYNC', payload: snapshot });
    } catch {
      // ignore quota error
    }
  }, [demoMode, settings, pageContent, promotions, categories, products, coupons, reviews, vendors, contacts, vendorQuotes, localUsers, rolePermissions, auditLogs, invoiceTemplate, billingDocs, emailSettings, emailLogs, demoOrders]);

  // Keep active user's role & customPermissions in sync when Admin edits them live
  useEffect(() => {
    if (!demoMode || !user) return;
    const latest = localUsers.find((u) => u.id === user.id);
    if (!latest) return;
    const { password: _, ...safe } = latest;
    if (
      safe.role !== user.role ||
      safe.status !== user.status ||
      safe.name !== user.name ||
      safe.vendorId !== user.vendorId ||
      (safe.accountActivated !== false) !== (user.accountActivated !== false) ||
      JSON.stringify(safe.customPermissions ?? null) !== JSON.stringify(user.customPermissions ?? null)
    ) {
      setUser(safe);
    }
  }, [demoMode, localUsers, user]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === DB_KEY && e.newValue && demoMode) {
        try { applySnapshot(JSON.parse(e.newValue)); } catch { /* ignore */ }
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [demoMode, applySnapshot]);

  useEffect(() => { localStorage.setItem(CART_KEY, JSON.stringify(cart)); }, [cart]);
  useEffect(() => { localStorage.setItem(WISH_KEY, JSON.stringify(wishlist)); }, [wishlist]);

  useEffect(() => {
    if (user) localStorage.setItem('aditya_decor_session_user', JSON.stringify(user));
    else localStorage.removeItem('aditya_decor_session_user');
  }, [user]);

  useEffect(() => {
    const theme = pageContent.theme || DEMO_PAGE_CONTENT.theme;
    document.documentElement.style.setProperty('--accent-dyn', theme.accentColor || settings.accentColor || '#b8864b');
    document.documentElement.style.setProperty('--canvas-dyn', theme.canvasColor || '#faf8f4');
    document.documentElement.style.setProperty('--ink-dyn', theme.inkColor || '#141618');
    document.documentElement.style.setProperty('--font-display-dyn', `"${theme.displayFont || 'Cormorant Garamond'}", Georgia, serif`);
  }, [pageContent.theme, settings.accentColor]);

  useEffect(() => {
    const title = settings.storeName?.trim() || 'Aditya Decor';
    const sub = pageContent.brandSubtext?.trim();
    document.title = sub ? `${title} — ${sub}` : title;
  }, [settings.storeName, pageContent.brandSubtext]);

  useEffect(() => {
    if (!pageContent.brandLogoUrl) return;
    let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    link.href = pageContent.brandLogoUrl;
  }, [pageContent.brandLogoUrl]);

  const toast = useCallback((msg: string, type: 'info' | 'success' | 'error' = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, msg, type }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3200);
  }, []);

  const refreshStore = useCallback(async () => {
    if (!isApiConfigured()) {
      setDemoMode(true);
      setLoading(false);
      return;
    }
    try {
      const data = await apiRequest<{
        settings: StoreSetting;
        categories: Category[];
        products: Product[];
        coupons: Coupon[];
        reviews: Review[];
        pageContent: PageContent | null;
        promotions: Promotion[];
      }>('/api/store/bootstrap');
      if (data.settings) setSettings(data.settings);
      if (data.pageContent) setPageContent({ ...DEMO_PAGE_CONTENT, ...data.pageContent });
      setPromotions(data.promotions || []);
      setCategories(data.categories || []);
      setProducts(data.products || []);
      setCoupons(data.coupons || []);
      setReviews(data.reviews || []);
      setDemoMode(false);
    } catch {
      setDemoMode(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshStore();
    if (isApiConfigured() && getToken()) {
      apiRequest<User>('/api/auth/me').then((u) => {
        setUser(u);
        if (u.role !== 'CUSTOMER') {
          apiRequest<Partial<RolePermissionsMap>>('/api/users/role-permissions')
            .then((rp) => { if (rp) setRolePermissions({ ...DEFAULT_ROLE_PERMISSIONS, ...rp }); })
            .catch(() => {});
          apiRequest<InvoiceTemplate | null>('/api/store/invoice-template')
            .then((tpl) => { if (tpl) setInvoiceTemplate({ ...DEFAULT_INVOICE_TEMPLATE, ...tpl }); })
            .catch(() => {});
          apiRequest<BillingDocument[]>('/api/store/documents')
            .then((docs) => { if (Array.isArray(docs)) setBillingDocs(docs); })
            .catch(() => {});
          apiRequest<Partial<EmailSettings> | null>('/api/email/settings')
            .then((es) => {
              if (es) {
                setEmailSettings({
                  ...DEFAULT_EMAIL_SETTINGS,
                  ...es,
                  triggers: { ...DEFAULT_EMAIL_SETTINGS.triggers, ...(es.triggers || {}) },
                  templates: { ...DEFAULT_EMAIL_TEMPLATES, ...(es.templates || {}) }
                });
              }
            })
            .catch(() => {});
          apiRequest<EmailLogEntry[]>('/api/email/logs')
            .then((logs) => { if (Array.isArray(logs)) setEmailLogs(logs); })
            .catch(() => {});
        }
      }).catch(() => setToken(null));
    }
  }, [refreshStore]);

  // Real-time background sync when connected to MySQL API
  useEffect(() => {
    if (demoMode) return;
    const timer = setInterval(() => { refreshStore(); }, 10000);
    return () => clearInterval(timer);
  }, [demoMode, refreshStore]);

  const setCurrency = (currency: CurrencyCode) => setSettings((prev) => ({ ...prev, currency }));

  const addToCart = (product: Product, color?: string, addonIds: string[] = [], qty = 1) => {
    if (settings.storeStatus === 'paused') {
      toast('Store checkout is paused right now.', 'error');
      return;
    }
    if (product.stock <= 0) {
      toast('This item is currently out of stock.', 'error');
      return;
    }
    const cat = categories.find((c) => c.id === product.categoryId);
    const disc = Math.max(Number(cat?.discountPercent || 0), Number(settings.globalDiscountPercent || 0));
    const basePrice = disc > 0 ? Math.round(product.price * (1 - disc / 100)) : product.price;
    const chosenAddons = (product.addons || []).filter((a) => addonIds.includes(a.id));
    const addonSum = chosenAddons.reduce((s, a) => s + a.price, 0);
    const chosenColor = color || product.colors?.[0]?.name || 'Standard';
    const key = `${product.id}::${chosenColor}::${addonIds.slice().sort().join('|')}`;

    setCart((prev) => {
      const idx = prev.findIndex((i) => i.key === key);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], qty: Math.min(product.stock, copy[idx].qty + qty) };
        return copy;
      }
      return [
        ...prev,
        {
          key, productId: product.id, name: product.name, image: product.image,
          color: chosenColor, addonIds: chosenAddons.map((a) => a.id), addonNames: chosenAddons.map((a) => a.name),
          unitPrice: basePrice + addonSum, qty: Math.min(product.stock, qty)
        }
      ];
    });
    toast(`${product.name} added to cart`, 'success');
  };

  const updateCartQty = (key: string, delta: number) => {
    setCart((prev) =>
      prev.map((it) => {
        if (it.key !== key) return it;
        const prod = products.find((p) => p.id === it.productId);
        const next = it.qty + delta;
        if (next <= 0) return null;
        return { ...it, qty: Math.min(prod?.stock ?? 99, next) };
      }).filter(Boolean) as CartItem[]
    );
  };

  const removeFromCart = (key: string) => setCart((prev) => prev.filter((i) => i.key !== key));
  const clearCart = () => setCart([]);

  const toggleWishlist = (productId: string) => {
    setWishlist((prev) => {
      const exists = prev.includes(productId);
      toast(exists ? 'Removed from saved designs' : 'Saved to wishlist', exists ? 'info' : 'success');
      return exists ? prev.filter((id) => id !== productId) : [...prev, productId];
    });
  };

  const appendOtpLog = useCallback((toEmail: string, subject: string, body: string, event: string, ccEmail = '') => {
    const entry: EmailLogEntry = {
      id: `eml-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      fromEmail: emailSettings.fromEmail,
      toEmail,
      ccEmail,
      subject,
      body,
      event,
      status: 'LOGGED',
      createdAt: new Date().toISOString()
    };
    setEmailLogs((prev) => [entry, ...prev].slice(0, 200));
  }, [emailSettings.fromEmail]);

  const makePreviewOtp = useCallback((target: StoredUser, purpose: 'staff_login' | 'admin_activation'): OtpChallengeInfo => {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    const challengeId = `otp-${Date.now()}-${Math.floor(Math.random() * 9999)}`;
    const expiresAt = Date.now() + 10 * 60 * 1000;
    otpStoreRef.current[challengeId] = {
      challengeId,
      userId: target.id,
      email: target.email,
      name: target.name,
      role: target.role,
      purpose,
      code,
      expiresAt
    };
    if (purpose === 'staff_login') {
      appendOtpLog(
        target.email,
        `Login OTP: ${code} | ${emailSettings.senderName}`,
        `Hi ${target.name},\n\nYour 6-digit login verification OTP for ${emailSettings.senderName} (${target.role} portal) is:\n\n${code}\n\nThis code expires in 10 minutes. Do not share this code with anyone.`,
        'staff_login_otp'
      );
    } else {
      appendOtpLog(
        target.email,
        `Account Activation OTP: ${code} (${target.name}) | ${emailSettings.senderName}`,
        `Hello,\n\nAn Admin activation OTP was requested for:\n• Name: ${target.name}\n• Email: ${target.email}\n• Role: ${target.role}\n\n6-Digit Activation OTP: ${code}\n\nEnter this OTP in Admin Console to unlock and activate this account. Expires in 10 minutes.`,
        'account_activation_otp',
        emailSettings.adminNotifyEmail
      );
    }
    return {
      challengeId,
      email: target.email,
      name: target.name,
      role: target.role,
      purpose,
      expiresAt,
      previewOtp: code
    };
  }, [appendOtpLog, emailSettings.senderName, emailSettings.adminNotifyEmail]);

  const login = async (email: string, password: string): Promise<LoginStepResult> => {
    if (!demoMode && isApiConfigured()) {
      const res = await apiRequest<any>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      });
      if (res.otpRequired) {
        return {
          otpRequired: true,
          challenge: {
            challengeId: res.challengeId,
            email: res.email,
            name: res.name,
            role: res.role,
            purpose: 'staff_login',
            expiresAt: res.expiresAt
          }
        };
      }
      setToken(res.token);
      setUser(res.user);
      return { otpRequired: false, user: res.user };
    }
    const clean = email.trim().toLowerCase();
    const match = localUsers.find((u) => u.email.toLowerCase() === clean);
    if (!match || (match.password || DEFAULT_PASSWORDS[clean]) !== password) {
      throw new Error('Invalid email or password.');
    }
    if (match.status === 'BLOCKED') {
      throw new Error('This account has been suspended by Admin.');
    }
    // Enforce Email OTP for ALL staff / created roles once Company Email is activated!
    if (emailSettings.emailActivated && emailSettings.requireStaffOtp !== false && match.role !== 'CUSTOMER') {
      const challenge = makePreviewOtp(match, 'staff_login');
      logActivity(`Login OTP sent to ${match.email} (${match.role})`, 'security', match.name);
      return { otpRequired: true, challenge };
    }
    const { password: _, ...safe } = match;
    setUser(safe);
    return { otpRequired: false, user: safe };
  };

  const verifyLoginOtp = async (challengeId: string, code: string): Promise<User> => {
    if (!demoMode && isApiConfigured()) {
      const res = await apiRequest<{ token: string; user: User }>('/api/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ challengeId, code })
      });
      setToken(res.token);
      setUser(res.user);
      return res.user;
    }
    const rec = otpStoreRef.current[challengeId];
    if (!rec || rec.purpose !== 'staff_login') {
      throw new Error('Invalid or expired OTP session. Please sign in again.');
    }
    if (Date.now() > rec.expiresAt) {
      throw new Error('OTP expired. Please click Resend OTP.');
    }
    if (rec.code !== code.trim()) {
      throw new Error('Incorrect 6-digit OTP code. Please try again.');
    }
    const match = localUsers.find((u) => u.id === rec.userId);
    if (!match) throw new Error('Account not found.');
    if (match.status === 'BLOCKED') throw new Error('This account has been suspended by Admin.');
    delete otpStoreRef.current[challengeId];
    const { password: _, ...safe } = match;
    setUser(safe);
    logActivity(`Verified Email OTP login for ${safe.email} (${safe.role})`, 'security', safe.name);
    return safe;
  };

  const resendLoginOtp = async (challengeId: string): Promise<OtpChallengeInfo> => {
    if (!demoMode && isApiConfigured()) {
      const res = await apiRequest<any>('/api/auth/resend-otp', {
        method: 'POST',
        body: JSON.stringify({ challengeId })
      });
      return {
        challengeId: res.challengeId,
        email: res.email,
        name: res.name,
        role: res.role,
        purpose: 'staff_login',
        expiresAt: res.expiresAt
      };
    }
    const old = otpStoreRef.current[challengeId];
    if (!old) throw new Error('OTP session expired. Please sign in again.');
    const match = localUsers.find((u) => u.id === old.userId);
    if (!match) throw new Error('Account not found.');
    delete otpStoreRef.current[challengeId];
    return makePreviewOtp(match, 'staff_login');
  };

  const sendAccountActivationOtp = async (userId: string): Promise<OtpChallengeInfo> => {
    if (!demoMode && isApiConfigured()) {
      const res = await apiRequest<any>(`/api/users/${userId}/send-activation-otp`, {
        method: 'POST'
      });
      return {
        challengeId: res.challengeId,
        email: res.email,
        name: res.name,
        role: res.role,
        purpose: 'admin_activation',
        expiresAt: res.expiresAt
      };
    }
    const target = localUsers.find((u) => u.id === userId);
    if (!target) throw new Error('User not found.');
    const ch = makePreviewOtp(target, 'admin_activation');
    logActivity(`Sent Account Activation OTP for ${target.email} (${target.role})`, 'security');
    return ch;
  };

  const verifyAccountActivationOtp = async (userId: string, challengeId: string, code: string): Promise<User> => {
    if (!demoMode && isApiConfigured()) {
      const updated = await apiRequest<User>(`/api/users/${userId}/activate-with-otp`, {
        method: 'POST',
        body: JSON.stringify({ challengeId, code })
      });
      setLocalUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, ...updated } : u)));
      return updated;
    }
    const rec = otpStoreRef.current[challengeId];
    if (!rec || rec.userId !== userId || rec.purpose !== 'admin_activation') {
      throw new Error('Invalid or expired activation OTP. Click Resend.');
    }
    if (Date.now() > rec.expiresAt) {
      throw new Error('Activation OTP expired. Click Resend.');
    }
    if (rec.code !== code.trim()) {
      throw new Error('Incorrect 6-digit activation OTP.');
    }
    delete otpStoreRef.current[challengeId];
    const activatedAt = new Date().toISOString();
    let updatedSafe: User | null = null;
    setLocalUsers((prev) =>
      prev.map((u) => {
        if (u.id !== userId) return u;
        const next = { ...u, accountActivated: true, activatedAt };
        const { password: _, ...safe } = next;
        updatedSafe = safe;
        return next;
      })
    );
    const target = updatedSafe as User | null;
    if (!target) throw new Error('User not found.');
    appendOtpLog(
      target.email,
      `Your Account Is Now Activated | ${emailSettings.senderName}`,
      `Hi ${target.name},\n\nYour ${emailSettings.senderName} account (${target.role}) has been verified and activated by Admin via Email OTP. All features are now unlocked!`,
      'account_activated'
    );
    logActivity(`Activated account ${target.email} (${target.role}) via Email OTP`, 'security');
    toast(`Account ${target.email} activated & unlocked live!`, 'success');
    return target;
  };

  const saveEmailSettings = async (next: EmailSettings) => {
    if (!demoMode && isApiConfigured()) {
      await apiRequest('/api/email/settings', { method: 'PUT', body: JSON.stringify(next) });
    }
    setEmailSettings(next);
    logActivity(`Updated company email settings (${next.fromEmail})`, 'email');
  };

  const sendStatusEmail = useCallback(async (payload: {
    toEmail: string; subject: string; body: string; event: string;
    triggerKey?: keyof EmailTriggers; ccAdmin?: boolean; force?: boolean;
  }) => {
    if (!payload.toEmail || payload.toEmail.endsWith('@adityadecor.local')) return;
    if (!payload.force) {
      if (!emailSettings.autoSendEnabled) return;
      if (payload.triggerKey && !emailSettings.triggers[payload.triggerKey]) return;
    }
    const ccEmail = payload.ccAdmin && emailSettings.ccAdminOnOrders ? emailSettings.adminNotifyEmail : '';
    let status: EmailLogEntry['status'] = 'LOGGED';
    if (!demoMode && isApiConfigured()) {
      try {
        const res = await apiRequest<EmailLogEntry>('/api/email/send', {
          method: 'POST',
          body: JSON.stringify({
            fromEmail: emailSettings.fromEmail,
            toEmail: payload.toEmail,
            ccEmail,
            subject: payload.subject,
            body: payload.body,
            event: payload.event
          })
        });
        status = res.status;
      } catch {
        status = 'FAILED';
      }
    }
    const entry: EmailLogEntry = {
      id: `eml-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      fromEmail: emailSettings.fromEmail,
      toEmail: payload.toEmail,
      ccEmail,
      subject: payload.subject,
      body: payload.body,
      event: payload.event,
      status,
      createdAt: new Date().toISOString()
    };
    setEmailLogs((prev) => [entry, ...prev].slice(0, 200));
  }, [demoMode, emailSettings]);

  const register = async (payload: {
    name: string; email: string; password: string; phone?: string; city?: string;
    companyName?: string; gstin?: string; address?: string; stateName?: string; stateCode?: string; pincode?: string;
  }): Promise<User> => {
    if (!demoMode && isApiConfigured()) {
      const res = await apiRequest<{ token: string; user: User }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      setToken(res.token);
      setUser(res.user);
      const rendered = renderEmailTemplate(getEmailTemplate(emailSettings, 'customerSignup'), {
        customer_name: res.user.name,
        email: res.user.email,
        gstin: res.user.gstin || 'Not provided',
        company_name: settings.storeName,
        signature: emailSettings.signature
      });
      sendStatusEmail({
        toEmail: res.user.email,
        subject: rendered.subject,
        body: rendered.body,
        event: 'customer_signup',
        triggerKey: 'customerSignup'
      });
      return res.user;
    }
    const clean = payload.email.trim().toLowerCase();
    if (localUsers.some((u) => u.email.toLowerCase() === clean)) {
      throw new Error('An account with this email already exists.');
    }
    const created: StoredUser = {
      id: `usr-${Date.now()}`, name: payload.name.trim(), email: clean, password: payload.password,
      role: 'CUSTOMER', status: 'ACTIVE', phone: payload.phone || '', city: payload.city || '',
      companyName: payload.companyName?.trim() || '',
      gstin: (payload.gstin || '').trim().toUpperCase(),
      address: payload.address?.trim() || '',
      stateName: payload.stateName?.trim() || '',
      stateCode: payload.stateCode?.trim() || '',
      pincode: payload.pincode?.trim() || '',
      source: 'ONLINE',
      accountActivated: false,
      activatedAt: null,
      vendorId: null, totalOrders: 0, totalSpent: 0, joinedAt: new Date().toISOString()
    };
    setLocalUsers((prev) => [created, ...prev]);
    const { password: _, ...safe } = created;
    setUser(safe);
    logActivity(`New customer registered (pending Admin OTP activation): ${safe.name} (${safe.email})`, 'users', safe.name);
    const rendered = renderEmailTemplate(getEmailTemplate(emailSettings, 'customerSignup'), {
      customer_name: safe.name,
      email: safe.email,
      gstin: safe.gstin || 'Not provided',
      company_name: settings.storeName,
      signature: emailSettings.signature
    });
    sendStatusEmail({
      toEmail: safe.email,
      subject: rendered.subject,
      body: rendered.body,
      event: 'customer_signup',
      triggerKey: 'customerSignup'
    });
    return safe;
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    toast('Signed out');
  };

  const savePageContent = async (next: PageContent) => {
    if (!demoMode && isApiConfigured()) {
      const saved = await apiRequest<PageContent>('/api/store/content', {
        method: 'PUT',
        body: JSON.stringify(next)
      });
      setPageContent(saved);
      return;
    }
    setPageContent(next);
  };

  const saveRolePermissions = async (next: RolePermissionsMap) => {
    if (!demoMode && isApiConfigured()) {
      await apiRequest('/api/users/role-permissions', {
        method: 'PUT',
        body: JSON.stringify(next)
      });
    }
    setRolePermissions(next);
  };

  const logActivity = useCallback((action: string, category = 'general', actorOverride?: string) => {
    const actor = actorOverride || user?.name || 'System';
    const entry: AuditLog = {
      id: `log-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      actor,
      action,
      category,
      createdAt: new Date().toISOString()
    };
    setAuditLogs((prev) => pruneOldLogs([entry, ...prev]));
  }, [user?.name]);

  const saveInvoiceTemplate = async (next: InvoiceTemplate) => {
    if (!demoMode && isApiConfigured()) {
      await apiRequest('/api/store/invoice-template', {
        method: 'PUT',
        body: JSON.stringify(next)
      });
    }
    setInvoiceTemplate(next);
    logActivity(`Updated Invoice & E-Way Bill template (${next.companyName})`, 'billing');
  };

  const recordDemoOrder = (order: Order) => {
    setDemoOrders((prev) => [order, ...prev]);
    setProducts((prev) =>
      prev.map((p) => {
        const line = order.items.find((i) => i.productId === p.id);
        return line ? { ...p, stock: Math.max(0, p.stock - line.qty) } : p;
      })
    );
  };

  const resetDemoDatabase = () => {
    localStorage.removeItem(DB_KEY);
    setSettings(DEMO_SETTINGS);
    setPageContent(DEMO_PAGE_CONTENT);
    setPromotions(DEMO_PROMOTIONS);
    setCategories(DEMO_CATEGORIES);
    setProducts(DEMO_PRODUCTS);
    setCoupons(DEMO_COUPONS);
    setReviews(DEMO_REVIEWS);
    setVendors(DEMO_VENDORS);
    setContacts(DEMO_CONTACTS);
    setVendorQuotes(DEMO_VENDOR_QUOTES);
    setLocalUsers(SEEDED_USERS);
    setRolePermissions(DEFAULT_ROLE_PERMISSIONS);
    setAuditLogs(DEMO_LOGS);
    setInvoiceTemplate(DEFAULT_INVOICE_TEMPLATE);
    setBillingDocs([]);
    setEmailSettings(DEFAULT_EMAIL_SETTINGS);
    setEmailLogs([]);
    setDemoOrders(DEMO_ORDERS);
    toast('Database reset to defaults', 'success');
  };

  return (
    <StoreContext.Provider
      value={{
        loading, demoMode, settings, pageContent, promotions, categories, products, coupons, reviews,
        vendors, contacts, vendorQuotes, localUsers, rolePermissions, auditLogs, invoiceTemplate, billingDocs,
        emailSettings, emailLogs,
        user, cart, wishlist, toasts, demoOrders,
        toast, setCurrency, addToCart, updateCartQty, removeFromCart, clearCart, toggleWishlist,
        login, verifyLoginOtp, resendLoginOtp, sendAccountActivationOtp, verifyAccountActivationOtp,
        register, logout, refreshStore, savePageContent, saveRolePermissions, saveInvoiceTemplate, saveEmailSettings, sendStatusEmail, setBillingDocs, logActivity, recordDemoOrder,
        setLocalProducts: setProducts, setLocalSettings: setSettings,
        setLocalCategories: setCategories, setLocalCoupons: setCoupons,
        setLocalReviews: setReviews, setLocalPromotions: setPromotions,
        setLocalVendors: setVendors, setLocalContacts: setContacts,
        setLocalVendorQuotes: setVendorQuotes, setLocalUsers,
        setLocalOrders: setDemoOrders,
        resetDemoDatabase
      }}
    >
      {children}
      <div className="fixed bottom-5 right-5 z-[300] flex flex-col gap-2 no-print">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`rounded-xl bg-[#141618] px-4 py-2.5 text-sm font-medium text-white shadow-xl border-l-4 ${
              t.type === 'success' ? 'border-emerald-500' : t.type === 'error' ? 'border-red-500' : 'border-[#b8864b]'
            }`}
          >
            {t.msg}
          </div>
        ))}
      </div>
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
