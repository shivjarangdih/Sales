import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type {
  CartItem,
  Category,
  Coupon,
  CurrencyCode,
  Order,
  Product,
  Review,
  StoreSetting,
  User
} from '../types';
import { apiRequest, getToken, setToken, isApiConfigured } from '../lib/api';
import {
  DEMO_CATEGORIES,
  DEMO_COUPONS,
  DEMO_ORDERS,
  DEMO_PRODUCTS,
  DEMO_REVIEWS,
  DEMO_SETTINGS,
  DEMO_USERS
} from '../lib/demoData';

interface ToastItem {
  id: number;
  msg: string;
  type: 'info' | 'success' | 'error';
}

interface StoreContextValue {
  loading: boolean;
  demoMode: boolean;
  settings: StoreSetting;
  categories: Category[];
  products: Product[];
  coupons: Coupon[];
  reviews: Review[];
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
  login: (email: string, password: string) => Promise<User>;
  register: (payload: { name: string; email: string; password: string; phone?: string; city?: string }) => Promise<User>;
  logout: () => void;
  refreshStore: () => Promise<void>;
  recordDemoOrder: (order: Order) => void;
  setLocalProducts: React.Dispatch<React.SetStateAction<Product[]>>;
  setLocalSettings: React.Dispatch<React.SetStateAction<StoreSetting>>;
  setLocalCategories: React.Dispatch<React.SetStateAction<Category[]>>;
  setLocalCoupons: React.Dispatch<React.SetStateAction<Coupon[]>>;
  setLocalReviews: React.Dispatch<React.SetStateAction<Review[]>>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

const CART_KEY = 'aditya_decor_v2_cart';
const WISH_KEY = 'aditya_decor_v2_wish';

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [demoMode, setDemoMode] = useState(!isApiConfigured());
  const [settings, setSettings] = useState<StoreSetting>(DEMO_SETTINGS);
  const [categories, setCategories] = useState<Category[]>(DEMO_CATEGORIES);
  const [products, setProducts] = useState<Product[]>(DEMO_PRODUCTS);
  const [coupons, setCoupons] = useState<Coupon[]>(DEMO_COUPONS);
  const [reviews, setReviews] = useState<Review[]>(DEMO_REVIEWS);
  const [demoOrders, setDemoOrders] = useState<Order[]>(DEMO_ORDERS);
  const [user, setUser] = useState<User | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(CART_KEY) || '[]');
    } catch {
      return [];
    }
  });
  const [wishlist, setWishlist] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(WISH_KEY) || '["prd-1","prd-6"]');
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    localStorage.setItem(WISH_KEY, JSON.stringify(wishlist));
  }, [wishlist]);

  useEffect(() => {
    if (settings.accentColor) {
      document.documentElement.style.setProperty('--accent-dyn', settings.accentColor);
    }
  }, [settings.accentColor]);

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
      }>('/api/store/bootstrap');
      if (data.settings) setSettings(data.settings);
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
      apiRequest<User>('/api/auth/me')
        .then((u) => setUser(u))
        .catch(() => setToken(null));
    }
  }, [refreshStore]);

  const setCurrency = (currency: CurrencyCode) => {
    setSettings((prev) => ({ ...prev, currency }));
  };

  const addToCart = (product: Product, color?: string, addonIds: string[] = [], qty = 1) => {
    if (settings.storeStatus === 'paused') {
      toast('Store checkout is paused right now. Please submit a custom quote.', 'error');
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
          key,
          productId: product.id,
          name: product.name,
          image: product.image,
          color: chosenColor,
          addonIds: chosenAddons.map((a) => a.id),
          addonNames: chosenAddons.map((a) => a.name),
          unitPrice: basePrice + addonSum,
          qty: Math.min(product.stock, qty)
        }
      ];
    });
    toast(`${product.name} added to cart`, 'success');
  };

  const updateCartQty = (key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((it) => {
          if (it.key !== key) return it;
          const prod = products.find((p) => p.id === it.productId);
          const next = it.qty + delta;
          if (next <= 0) return null;
          return { ...it, qty: Math.min(prod?.stock ?? 99, next) };
        })
        .filter(Boolean) as CartItem[]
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

  const login = async (email: string, password: string): Promise<User> => {
    if (!demoMode && isApiConfigured()) {
      const res = await apiRequest<{ token: string; user: User }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      });
      setToken(res.token);
      setUser(res.user);
      return res.user;
    }
    const clean = email.trim().toLowerCase();
    const demoPass: Record<string, string> = {
      'admin@Aditya Decor.in': 'admin123',
      'vendor@Aditya Decor.in': 'vendor123',
      'priya@example.com': 'user123'
    };
    const match = DEMO_USERS.find((u) => u.email.toLowerCase() === clean);
    if (!match || demoPass[clean] !== password) {
      throw new Error('Invalid email or password.');
    }
    setUser(match);
    return match;
  };

  const register = async (payload: { name: string; email: string; password: string; phone?: string; city?: string }): Promise<User> => {
    if (!demoMode && isApiConfigured()) {
      const res = await apiRequest<{ token: string; user: User }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      setToken(res.token);
      setUser(res.user);
      return res.user;
    }
    const created: User = {
      id: `usr-${Date.now()}`,
      name: payload.name,
      email: payload.email.toLowerCase(),
      role: 'CUSTOMER',
      status: 'ACTIVE',
      phone: payload.phone || '',
      city: payload.city || '',
      vendorId: null,
      totalOrders: 0,
      totalSpent: 0
    };
    setUser(created);
    return created;
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    toast('Signed out');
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

  return (
    <StoreContext.Provider
      value={{
        loading,
        demoMode,
        settings,
        categories,
        products,
        coupons,
        reviews,
        user,
        cart,
        wishlist,
        toasts,
        demoOrders,
        toast,
        setCurrency,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        toggleWishlist,
        login,
        register,
        logout,
        refreshStore,
        recordDemoOrder,
        setLocalProducts: setProducts,
        setLocalSettings: setSettings,
        setLocalCategories: setCategories,
        setLocalCoupons: setCoupons,
        setLocalReviews: setReviews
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
