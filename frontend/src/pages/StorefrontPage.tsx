import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShoppingCart, Heart, User as UserIcon, Search, Store, X,
  Building2, ShieldCheck, Truck, Sparkles, Tag, Check, Palette, Menu
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatDate, formatMoney, getEffectivePrice } from '../lib/format';
import { apiRequest } from '../lib/api';
import type { CurrencyCode, Product } from '../types';
import CartDrawer from '../components/CartDrawer';
import ProductModal from '../components/ProductModal';
import CheckoutModal from '../components/CheckoutModal';
import TrackOrderModal from '../components/TrackOrderModal';
import AccountModal, { type AccountTabMode } from '../components/AccountModal';

export default function StorefrontPage() {
  const {
    settings, pageContent, promotions, categories, products, coupons, reviews,
    user, cart, wishlist, demoMode, setCurrency, addToCart, toggleWishlist, toast, setLocalReviews
  } = useStore();

  const [activeCat, setActiveCat] = useState('all');
  const [search, setSearch] = useState('');
  const [sizeFilter, setSizeFilter] = useState('all');
  const [sort, setSort] = useState('featured');
  const [mobileMenu, setMobileMenu] = useState(false);

  const [cartOpen, setCartOpen] = useState(false);
  const [wishOpen, setWishOpen] = useState(false);
  const [accountModal, setAccountModal] = useState<{ open: boolean; mode: AccountTabMode }>({ open: false, mode: 'login' });
  const [trackOpen, setTrackOpen] = useState(false);
  const [trackId, setTrackId] = useState('');
  const [reviewOpen, setReviewOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [checkoutState, setCheckoutState] = useState<{ open: boolean; coupon: string; discount: number }>({ open: false, coupon: '', discount: 0 });
  const [preCoupon, setPreCoupon] = useState('');

  const [quote, setQuote] = useState({ name: '', phone: '', email: '', spaceType: 'home', size: '', budget: '', message: '' });
  const [revForm, setRevForm] = useState({ productId: products[0]?.id || '', author: user?.name || '', rating: 5, comment: '' });

  const btnRadiusCls = pageContent.theme?.buttonRadius === 'sharp' ? 'rounded-md' : pageContent.theme?.buttonRadius === 'rounded' ? 'rounded-xl' : 'rounded-full';
  const accent = pageContent.theme?.accentColor || '#b8864b';

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products
      .filter((p) => p.status === 'ACTIVE')
      .filter((p) => activeCat === 'all' || p.categoryId === activeCat)
      .filter((p) => sizeFilter === 'all' || p.size.toLowerCase().includes(sizeFilter.toLowerCase()))
      .filter((p) => !q || `${p.name} ${p.sku} ${p.material} ${p.size} ${p.description}`.toLowerCase().includes(q))
      .sort((a, b) => {
        const pa = getEffectivePrice(a, categories, settings);
        const pb = getEffectivePrice(b, categories, settings);
        if (sort === 'price-asc') return pa.finalPrice - pb.finalPrice;
        if (sort === 'price-desc') return pb.finalPrice - pa.finalPrice;
        if (sort === 'discount') return pb.savingsPercent - pa.savingsPercent;
        if (sort === 'rating') return b.rating - a.rating;
        return Number(b.featured) - Number(a.featured);
      });
  }, [products, categories, settings, activeCat, search, sizeFilter, sort]);

  const submitQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (!demoMode) {
        await apiRequest('/api/quotes', { method: 'POST', body: JSON.stringify(quote) });
      }
      toast('Custom quote request submitted! Our desk will respond shortly.', 'success');
      setQuote({ name: '', phone: '', email: '', spaceType: 'home', size: '', budget: '', message: '' });
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = { ...revForm, productId: revForm.productId || products[0]?.id || '', author: revForm.author || user?.name || 'Customer' };
      if (!demoMode) {
        await apiRequest('/api/reviews', { method: 'POST', body: JSON.stringify(payload) });
      } else {
        setLocalReviews((prev) => [{
          id: `rev-${Date.now()}`,
          productId: payload.productId,
          author: payload.author,
          rating: Number(payload.rating),
          comment: payload.comment,
          status: 'PENDING',
          createdAt: new Date().toISOString()
        }, ...prev]);
      }
      toast('Review submitted for moderation!', 'success');
      setReviewOpen(false);
      setRevForm({ productId: products[0]?.id || '', author: user?.name || '', rating: 5, comment: '' });
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const cartQty = cart.reduce((s, i) => s + i.qty, 0);
  const visibleNav = (pageContent.navItems || []).filter((n) => n.visible !== false);
  const activePromos = (promotions || []).filter((pr) => pr.active && pr.showBanner);
  const pillarIcons = [Building2, Sparkles, ShieldCheck, Truck];

  return (
    <div className="min-h-screen" style={{ background: 'var(--canvas-dyn)', color: 'var(--ink-dyn)' }}>
      {settings.showAnnouncement && settings.announcement && (
        <div className="px-4 py-2 text-center text-xs tracking-wide text-[#f4efe6]" style={{ background: 'var(--ink-dyn)' }}>
          {settings.announcement}
        </div>
      )}

      {/* Navbar — NO Admin button! Clean Login, Sign Up & Vendor Login */}
      <header className="sticky top-0 z-40 border-b border-[#e5dfd5] backdrop-blur-md" style={{ background: 'color-mix(in srgb, var(--canvas-dyn) 92%, transparent)' }}>
        <div className="mx-auto flex h-[74px] max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <a href="#top" className="flex shrink-0 items-center gap-2.5">
            {pageContent.brandLogoUrl ? (
              <img src={pageContent.brandLogoUrl} alt={settings.storeName} className="h-10 w-10 rounded-xl object-cover border border-[#e5dfd5]" />
            ) : (
              <div className="grid h-10 w-10 place-items-center rounded-xl border border-[#e4c192]/40 font-display text-xl font-bold text-[#e4c192]" style={{ background: 'var(--ink-dyn)' }}>
                {pageContent.brandLogoLetter || 'A'}
              </div>
            )}
            <div className="leading-tight">
              <span className="block font-display text-2xl font-bold">{settings.storeName}</span>
              <span className="block text-[10px] uppercase tracking-[0.14em] text-[#7a7f84]">{pageContent.brandSubtext}</span>
            </div>
          </a>

          <nav className="hidden items-center gap-5 text-sm font-medium text-[#4e5358] lg:flex">
            {visibleNav.map((item) => (
              <a key={item.href + item.label} href={item.href} className="hover:opacity-75 whitespace-nowrap">{item.label}</a>
            ))}
            <button onClick={() => setTrackOpen(true)} className="hover:opacity-75 cursor-pointer whitespace-nowrap">Track Order</button>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <select
              value={settings.currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="hidden rounded-full border border-[#e5dfd5] bg-white px-2.5 py-1.5 text-xs font-semibold md:block"
              aria-label="Currency"
            >
              <option value="INR">INR ₹</option>
              <option value="USD">USD $</option>
              <option value="EUR">EUR €</option>
              <option value="GBP">GBP £</option>
            </select>

            <button onClick={() => setWishOpen(true)} className="relative grid h-9 w-9 place-items-center rounded-full border border-[#e5dfd5] bg-white hover:border-[#b8864b] cursor-pointer" aria-label="Wishlist">
              <Heart className="h-4 w-4" />
              <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full px-1 text-[10px] font-bold text-white" style={{ background: accent }}>{wishlist.length}</span>
            </button>

            <button onClick={() => setCartOpen(true)} className="relative grid h-9 w-9 place-items-center rounded-full border border-[#e5dfd5] bg-white hover:border-[#b8864b] cursor-pointer" aria-label="Cart">
              <ShoppingCart className="h-4 w-4" />
              <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full px-1 text-[10px] font-bold text-white" style={{ background: accent }}>{cartQty}</span>
            </button>

            {user ? (
              <div className="flex items-center gap-1.5">
                {user.role === 'VENDOR' && (
                  <Link to="/vendor" className={`hidden items-center gap-1 ${btnRadiusCls} bg-[#141618] px-3 py-1.5 text-xs font-semibold text-white sm:inline-flex`}>
                    <Store className="h-3.5 w-3.5" /> Vendor Portal
                  </Link>
                )}
                {user.role === 'DESIGNER' && (
                  <Link to="/designer" className={`hidden items-center gap-1 ${btnRadiusCls} px-3 py-1.5 text-xs font-semibold text-white sm:inline-flex`} style={{ background: accent }}>
                    <Palette className="h-3.5 w-3.5" /> Edit Pages
                  </Link>
                )}
                <button
                  onClick={() => setAccountModal({ open: true, mode: 'login' })}
                  className={`inline-flex items-center gap-1.5 ${btnRadiusCls} border border-[#e5dfd5] bg-white px-3 py-1.5 text-xs font-semibold hover:border-[#141618] cursor-pointer`}
                >
                  <UserIcon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{user.name.split(' ')[0]}</span>
                </button>
              </div>
            ) : (
              <div className="hidden items-center gap-1.5 sm:flex">
                <button
                  onClick={() => setAccountModal({ open: true, mode: 'login' })}
                  className={`${btnRadiusCls} border border-[#e5dfd5] bg-white px-3.5 py-1.5 text-xs font-semibold hover:border-[#141618] cursor-pointer`}
                >
                  Login
                </button>
                <button
                  onClick={() => setAccountModal({ open: true, mode: 'register' })}
                  className={`${btnRadiusCls} px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer`}
                  style={{ background: accent }}
                >
                  Sign Up
                </button>
                <button
                  onClick={() => setAccountModal({ open: true, mode: 'vendor' })}
                  className={`inline-flex items-center gap-1 ${btnRadiusCls} border border-[#141618] bg-[#141618] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 cursor-pointer`}
                >
                  <Store className="h-3.5 w-3.5" /> Vendor Login
                </button>
              </div>
            )}

            <button onClick={() => setMobileMenu((v) => !v)} className="grid h-9 w-9 place-items-center rounded-full border border-[#e5dfd5] bg-white lg:hidden" aria-label="Menu">
              <Menu className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Mobile Drawer Menu */}
        {mobileMenu && (
          <div className="border-t border-[#e5dfd5] bg-white px-4 py-3 space-y-2 lg:hidden">
            <div className="flex flex-wrap gap-3 text-sm font-medium text-[#4e5358]">
              {visibleNav.map((item) => (
                <a key={item.href + item.label} href={item.href} onClick={() => setMobileMenu(false)}>{item.label}</a>
              ))}
              <button onClick={() => { setMobileMenu(false); setTrackOpen(true); }}>Track Order</button>
            </div>
            {!user && (
              <div className="flex flex-wrap gap-2 border-t border-[#efeae1] pt-2.5">
                <button onClick={() => { setMobileMenu(false); setAccountModal({ open: true, mode: 'login' }); }} className="rounded-full border border-[#e5dfd5] px-4 py-1.5 text-xs font-semibold">Login</button>
                <button onClick={() => { setMobileMenu(false); setAccountModal({ open: true, mode: 'register' }); }} className="rounded-full px-4 py-1.5 text-xs font-semibold text-white" style={{ background: accent }}>Sign Up</button>
                <button onClick={() => { setMobileMenu(false); setAccountModal({ open: true, mode: 'vendor' }); }} className="rounded-full bg-[#141618] px-4 py-1.5 text-xs font-semibold text-white">Vendor Login</button>
              </div>
            )}
          </div>
        )}
      </header>

      {/* Hero — 100% Editable by Website Designer */}
      <section id="top" className="relative flex min-h-[560px] items-end overflow-hidden bg-[#141618]">
        <img src={pageContent.heroImage || '/assets/hero-container.jpg'} alt={pageContent.heroTitle} className="absolute inset-0 h-full w-full object-cover brightness-75" />
        <div className="absolute inset-0 bg-gradient-to-tr from-[#101214]/90 via-[#101214]/45 to-transparent" />
        <div className="relative z-10 mx-auto grid w-full max-w-7xl gap-8 px-4 pb-16 pt-24 text-white sm:px-6 lg:grid-cols-[1.35fr_0.65fr] lg:items-end">
          <div>
            <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#e4c192]/40 bg-black/40 px-3.5 py-1 text-[11px] uppercase tracking-[0.16em] text-[#e4c192]">
              {pageContent.heroEyebrow}
            </span>
            <h1 className="font-display text-5xl font-semibold leading-[1.03] sm:text-6xl lg:text-7xl max-w-[14ch]">{pageContent.heroTitle}</h1>
            <p className="mt-4 max-w-[52ch] text-base text-[#f7f2ea]/85">{pageContent.heroSubtitle}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a href="#catalog" className={`${btnRadiusCls} px-6 py-3 text-sm font-semibold text-white transition hover:opacity-90`} style={{ background: accent }}>{pageContent.heroPrimaryCta}</a>
              <a href="#quote" className={`${btnRadiusCls} border border-white/35 bg-white/15 px-6 py-3 text-sm font-semibold text-white backdrop-blur hover:bg-white/25 transition`}>{pageContent.heroSecondaryCta}</a>
              <button onClick={() => setTrackOpen(true)} className={`${btnRadiusCls} border border-white/35 bg-white/15 px-6 py-3 text-sm font-semibold text-white backdrop-blur hover:bg-white/25 transition cursor-pointer`}>Track Order</button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 rounded-2xl border border-white/15 bg-black/55 p-5 backdrop-blur-md">
            {(pageContent.heroStats || []).map((st, idx) => (
              <div key={idx}>
                <strong className="block font-display text-3xl text-[#e4c192]">{idx === 0 ? `${products.filter((p) => p.status === 'ACTIVE').length}+` : st.value}</strong>
                <span className="text-xs text-white/80">{st.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Active Promotions Strip */}
      {activePromos.length > 0 && (
        <section id="promotions" className="mx-auto max-w-7xl px-4 pt-12 sm:px-6">
          <div className="grid gap-4 md:grid-cols-2">
            {activePromos.map((pr) => (
              <div key={pr.id} className="group relative overflow-hidden rounded-2xl bg-[#141618] text-white shadow-md min-h-[190px] flex items-end">
                {pr.bannerImage && <img src={pr.bannerImage} alt={pr.title} className="absolute inset-0 h-full w-full object-cover opacity-60 transition duration-500 group-hover:scale-105" />}
                <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/55 to-transparent" />
                <div className="relative z-10 p-6">
                  {pr.discountPercent > 0 && (
                    <span className="inline-block rounded-full bg-red-600 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider mb-2">
                      Up to {pr.discountPercent}% Off
                    </span>
                  )}
                  <h3 className="font-display text-3xl font-semibold">{pr.title}</h3>
                  <p className="mt-1 max-w-md text-xs text-white/85">{pr.subtitle}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => {
                        if (pr.categoryScope && pr.categoryScope !== 'all') setActiveCat(pr.categoryScope);
                        if (pr.couponCode) { setPreCoupon(pr.couponCode); toast(`Coupon ${pr.couponCode} selected!`, 'success'); }
                        document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className={`${btnRadiusCls} px-4 py-1.5 text-xs font-semibold text-white cursor-pointer`}
                      style={{ background: accent }}
                    >
                      {pr.ctaText}
                    </button>
                    {pr.couponCode && <code className="rounded-full border border-white/35 bg-black/40 px-3 py-1 text-[11px] font-bold">{pr.couponCode}</code>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Categories */}
      <section id="categories" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <p className="text-xs font-bold uppercase tracking-[0.16em]" style={{ color: accent }}>{pageContent.categoriesEyebrow}</p>
        <h2 className="mt-1 font-display text-4xl font-semibold sm:text-5xl">{pageContent.categoriesTitle}</h2>
        <p className="mt-2 max-w-2xl text-sm text-[#4e5358]">{pageContent.categoriesSubtitle}</p>
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {categories.filter((c) => c.active).map((cat) => {
            const count = products.filter((p) => p.categoryId === cat.id && p.status === 'ACTIVE').length;
            const disc = Math.max(cat.discountPercent, settings.globalDiscountPercent);
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => { setActiveCat(cat.id); document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' }); }}
                className="group relative min-h-[280px] overflow-hidden rounded-2xl bg-[#141618] text-left shadow-sm transition hover:-translate-y-1 hover:shadow-xl cursor-pointer"
              >
                <img src={cat.image} alt={cat.name} className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                {disc > 0 && <span className="absolute left-3 top-3 rounded-full px-2.5 py-1 text-[11px] font-bold text-white" style={{ background: accent }}>Extra {disc}% Off</span>}
                <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/85 via-black/20 to-transparent p-5 text-white">
                  <h3 className="font-display text-3xl font-semibold">{cat.name}</h3>
                  <p className="mt-1 text-xs text-white/80">{cat.description}</p>
                  <span className="mt-2.5 text-xs font-semibold text-[#e4c192]">{count} Designs →</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Catalog */}
      <section id="catalog" className="border-y border-[#e5dfd5] bg-[#f2eee7] py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em]" style={{ color: accent }}>{pageContent.catalogEyebrow}</p>
              <h2 className="mt-1 font-display text-4xl font-semibold sm:text-5xl">{pageContent.catalogTitle}</h2>
              <p className="mt-1 text-sm text-[#4e5358]">{pageContent.catalogSubtitle}</p>
            </div>
            {settings.globalDiscountPercent > 0 && (
              <span className="rounded-full bg-[#b9382c] px-4 py-1.5 text-xs font-bold text-white">
                Storewide Sale: Extra {settings.globalDiscountPercent}% Off
              </span>
            )}
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            {coupons.filter((c) => c.active).map((c) => (
              <button
                key={c.id}
                onClick={() => { setPreCoupon(c.code); toast(`Coupon ${c.code} ready in cart!`, 'success'); setCartOpen(true); }}
                className="inline-flex items-center gap-2 rounded-full border border-dashed border-[#b8864b] bg-[#f5ecdf] px-3.5 py-1.5 text-xs hover:bg-[#ebdcc6] cursor-pointer"
              >
                <Tag className="h-3.5 w-3.5 text-[#926632]" />
                <code className="font-bold text-[#926632]">{c.code}</code>
                <span>{c.type === 'PERCENT' ? `${c.value}% OFF` : `${formatMoney(c.value, settings.currency)} OFF`}</span>
              </button>
            ))}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e5dfd5] bg-white p-3.5 shadow-sm">
            <div className="flex flex-wrap gap-1.5">
              {[{ id: 'all', name: 'All Spaces' }, ...categories.filter((c) => c.active)].map((c) => (
                <button
                  key={c.id}
                  onClick={() => setActiveCat(c.id)}
                  className={`${btnRadiusCls} px-4 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    activeCat === c.id ? 'bg-[#141618] text-white' : 'text-[#4e5358] hover:bg-[#f2eee7]'
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#7a7f84]" />
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search containers..." className="h-9 rounded-full border border-[#e5dfd5] bg-[#faf8f4] pl-9 pr-4 text-xs outline-none focus:border-[#b8864b]" />
              </div>
              <select value={sizeFilter} onChange={(e) => setSizeFilter(e.target.value)} className="h-9 rounded-full border border-[#e5dfd5] bg-[#faf8f4] px-3 text-xs">
                <option value="all">All Sizes</option><option value="12 ft">12 ft</option><option value="16 ft">16 ft</option><option value="20 ft">20 ft</option><option value="40 ft">40 ft</option><option value="panel">Add-on Packs</option>
              </select>
              <select value={sort} onChange={(e) => setSort(e.target.value)} className="h-9 rounded-full border border-[#e5dfd5] bg-[#faf8f4] px-3 text-xs">
                <option value="featured">Featured</option><option value="price-asc">Price: Low–High</option><option value="price-desc">Price: High–Low</option><option value="discount">Biggest Discount</option><option value="rating">Top Rated</option>
              </select>
            </div>
          </div>

          <div className="mt-7 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredProducts.map((p) => {
              const pricing = getEffectivePrice(p, categories, settings);
              const isWish = wishlist.includes(p.id);
              const low = p.stock <= p.lowStockThreshold;
              return (
                <article key={p.id} className="group flex flex-col overflow-hidden rounded-2xl border border-[#e5dfd5] bg-white transition hover:-translate-y-1 hover:shadow-lg">
                  <div onClick={() => setSelectedProduct(p)} className="relative aspect-[4/3] cursor-pointer overflow-hidden bg-[#f2eee7]">
                    <img src={p.image} alt={p.name} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                    <div className="absolute left-3 top-3 flex gap-1.5">
                      {p.badge && <span className="rounded-full bg-[#141618]/85 px-2.5 py-0.5 text-[10px] font-bold text-white">{p.badge}</span>}
                      {pricing.savingsPercent > 0 && <span className="rounded-full bg-[#b9382c] px-2.5 py-0.5 text-[10px] font-bold text-white">−{pricing.savingsPercent}%</span>}
                    </div>
                    <button onClick={(e) => { e.stopPropagation(); toggleWishlist(p.id); }} className={`absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-white/95 shadow cursor-pointer ${isWish ? 'text-red-600' : 'text-[#4e5358]'}`} aria-label="Wishlist">
                      <Heart className={`h-4 w-4 ${isWish ? 'fill-current' : ''}`} />
                    </button>
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex justify-between text-xs text-[#7a7f84]"><span>{p.categoryId.toUpperCase()} • {p.size}</span><span>★ {p.rating.toFixed(1)}</span></div>
                    <h3 onClick={() => setSelectedProduct(p)} className="mt-1 cursor-pointer font-display text-2xl font-bold leading-tight hover:opacity-75">{p.name}</h3>
                    <p className="mt-1 text-xs text-[#4e5358]">{p.dimensions} • {p.material}</p>
                    <div className="mt-3 flex items-center gap-1.5">
                      {(p.colors || []).map((c) => (<span key={c.name} title={c.name} className="h-4 w-4 rounded-full border-2 border-white shadow ring-1 ring-black/20" style={{ background: c.hex }} />))}
                      <span className={`ml-auto text-xs font-semibold ${p.stock <= 0 ? 'text-red-600' : low ? 'text-amber-700' : 'text-[#2e6b4f]'}`}>
                        {p.stock <= 0 ? 'Out of stock' : low ? `Only ${p.stock} left` : `${p.stock} ready`}
                      </span>
                    </div>
                    <div className="mt-auto flex items-baseline gap-2 pt-4">
                      <span className="text-xl font-bold">{formatMoney(pricing.finalPrice, settings.currency)}</span>
                      {pricing.mrp > pricing.finalPrice && <span className="text-xs text-[#7a7f84] line-through">{formatMoney(pricing.mrp, settings.currency)}</span>}
                    </div>
                    <div className="mt-3.5 grid grid-cols-[1fr_auto] gap-2">
                      <button disabled={p.stock <= 0} onClick={() => addToCart(p)} className={`${btnRadiusCls} bg-[#141618] py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-40 transition cursor-pointer`}>Add to Cart</button>
                      <button onClick={() => setSelectedProduct(p)} className={`${btnRadiusCls} border border-[#e5dfd5] px-4 py-2 text-xs font-semibold hover:border-[#141618] cursor-pointer`}>Customize</button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Value Pillars */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {(pageContent.pillars || []).map((pl, idx) => {
            const Icon = pillarIcons[idx % pillarIcons.length];
            return (
              <div key={idx} className="rounded-2xl border border-[#e5dfd5] bg-white p-6">
                <div className="mb-4 grid h-11 w-11 place-items-center rounded-xl bg-[#f5ecdf]" style={{ color: accent }}><Icon className="h-5 w-5" /></div>
                <h4 className="font-bold">{pl.title}</h4>
                <p className="mt-1.5 text-sm text-[#4e5358]">{pl.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Quote */}
      <section id="quote" className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
        <div className="grid gap-10 rounded-3xl p-8 text-[#f4efe6] shadow-2xl lg:grid-cols-[0.9fr_1.1fr] lg:p-12" style={{ background: 'var(--ink-dyn)' }}>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#e4c192]">{pageContent.quoteEyebrow}</p>
            <h2 className="mt-2 font-display text-4xl font-semibold text-white sm:text-5xl">{pageContent.quoteTitle}</h2>
            <p className="mt-3 text-sm text-[#f4efe6]/75">{pageContent.quoteSubtitle}</p>
            <ul className="mt-6 space-y-2 text-sm text-[#f4efe6]/90">
              {(pageContent.quoteBullets || []).map((t) => (
                <li key={t} className="flex items-center gap-2"><Check className="h-4 w-4 text-[#e4c192]" /> {t}</li>
              ))}
            </ul>
          </div>
          <form onSubmit={submitQuote} className="grid gap-3 rounded-2xl bg-white p-6 text-[#141618]">
            <div className="grid gap-3 sm:grid-cols-2">
              <input required value={quote.name} onChange={(e) => setQuote({ ...quote, name: e.target.value })} placeholder="Full Name *" className="rounded-xl border border-[#e5dfd5] bg-[#faf8f4] px-3.5 py-2.5 text-sm" />
              <input required value={quote.phone} onChange={(e) => setQuote({ ...quote, phone: e.target.value })} placeholder="Phone / WhatsApp *" className="rounded-xl border border-[#e5dfd5] bg-[#faf8f4] px-3.5 py-2.5 text-sm" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <input required type="email" value={quote.email} onChange={(e) => setQuote({ ...quote, email: e.target.value })} placeholder="Email *" className="rounded-xl border border-[#e5dfd5] bg-[#faf8f4] px-3.5 py-2.5 text-sm" />
              <select value={quote.spaceType} onChange={(e) => setQuote({ ...quote, spaceType: e.target.value })} className="rounded-xl border border-[#e5dfd5] bg-[#faf8f4] px-3.5 py-2.5 text-sm">
                <option value="home">Home Decor / Garden</option><option value="mall">Mall / Retail Kiosk</option><option value="office">Office / Corporate Suite</option>
              </select>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <input value={quote.size} onChange={(e) => setQuote({ ...quote, size: e.target.value })} placeholder="Preferred size (e.g. 40 ft)" className="rounded-xl border border-[#e5dfd5] bg-[#faf8f4] px-3.5 py-2.5 text-sm" />
              <input value={quote.budget} onChange={(e) => setQuote({ ...quote, budget: e.target.value })} placeholder="Budget (e.g. ₹8L–₹15L)" className="rounded-xl border border-[#e5dfd5] bg-[#faf8f4] px-3.5 py-2.5 text-sm" />
            </div>
            <textarea required rows={3} value={quote.message} onChange={(e) => setQuote({ ...quote, message: e.target.value })} placeholder="Describe your location, finishes, or custom layout..." className="rounded-xl border border-[#e5dfd5] bg-[#faf8f4] px-3.5 py-2.5 text-sm" />
            <button type="submit" className={`${btnRadiusCls} bg-[#141618] py-3 text-sm font-semibold text-white hover:opacity-90 cursor-pointer`}>{pageContent.quoteButtonText}</button>
          </form>
        </div>
      </section>

      {/* Reviews */}
      <section id="reviews" className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em]" style={{ color: accent }}>{pageContent.reviewsEyebrow}</p>
            <h2 className="mt-1 font-display text-4xl font-semibold">{pageContent.reviewsTitle}</h2>
          </div>
          <button onClick={() => setReviewOpen(true)} className={`${btnRadiusCls} border border-[#e5dfd5] bg-white px-4 py-2 text-xs font-semibold hover:border-[#141618] cursor-pointer`}>Write a Review</button>
        </div>
        <div className="mt-7 grid gap-5 md:grid-cols-3">
          {reviews.filter((r) => r.status === 'APPROVED').slice(0, 6).map((r) => (
            <div key={r.id} className="flex flex-col rounded-2xl border border-[#e5dfd5] bg-white p-6">
              <div className="text-amber-500">{'★'.repeat(r.rating)}</div>
              <p className="mt-2 flex-1 text-sm text-[#4e5358]">“{r.comment}”</p>
              <div className="mt-4"><p className="text-sm font-bold">{r.author}</p><p className="text-xs text-[#7a7f84]">{formatDate(r.createdAt)}</p></div>
            </div>
          ))}
        </div>
      </section>

      {/* Footer — Clean customer/vendor links only, NO Admin button */}
      <footer className="bg-[#111315] py-12 text-[#ded8ce]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-6 px-4 sm:px-6">
          <div>
            <p className="font-display text-2xl font-bold text-white">{settings.storeName}</p>
            <p className="text-xs text-[#ded8ce]/70">{settings.address} • {settings.contactEmail} • {settings.contactPhone}</p>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs">
            <button onClick={() => setAccountModal({ open: true, mode: 'login' })} className="hover:text-[#e4c192] cursor-pointer">Customer Login</button>
            <button onClick={() => setAccountModal({ open: true, mode: 'register' })} className="hover:text-[#e4c192] cursor-pointer">Sign Up</button>
            <button onClick={() => setAccountModal({ open: true, mode: 'vendor' })} className="hover:text-[#e4c192] cursor-pointer">Vendor Portal</button>
            <button onClick={() => setTrackOpen(true)} className="hover:text-[#e4c192] cursor-pointer">Track Order</button>
            <span className="text-[#ded8ce]/60">{settings.footerNote}</span>
          </div>
        </div>
      </footer>

      {/* Wishlist Drawer */}
      {wishOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-black/50" onClick={() => setWishOpen(false)} />
          <aside className="relative flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#e5dfd5] px-5 py-4">
              <h3 className="font-display text-2xl font-semibold">Saved Designs ({wishlist.length})</h3>
              <button onClick={() => setWishOpen(false)} className="grid h-9 w-9 place-items-center rounded-full border border-[#e5dfd5]"><X className="h-4 w-4" /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {wishlist.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#e5dfd5] p-6 text-center text-sm text-[#7a7f84]">No saved designs yet.</p>
              ) : wishlist.map((id) => {
                const p = products.find((x) => x.id === id);
                if (!p) return null;
                return (
                  <div key={id} className="flex gap-3 rounded-xl border border-[#e5dfd5] p-3">
                    <img src={p.image} alt={p.name} className="h-16 w-20 rounded-lg object-cover" />
                    <div className="flex-1 text-xs">
                      <p className="font-bold text-sm">{p.name}</p>
                      <p className="text-[#7a7f84]">{formatMoney(getEffectivePrice(p, categories, settings).finalPrice, settings.currency)}</p>
                      <div className="mt-2 flex gap-2">
                        <button onClick={() => { addToCart(p); setWishOpen(false); setCartOpen(true); }} className="rounded-full bg-[#141618] px-3 py-1 font-semibold text-white">Add to Cart</button>
                        <button onClick={() => toggleWishlist(id)} className="text-red-600 font-semibold">Remove</button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </aside>
        </div>
      )}

      {/* Write Review Modal */}
      {reviewOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center p-4">
          <div className="absolute inset-0 bg-black/55" onClick={() => setReviewOpen(false)} />
          <form onSubmit={submitReview} className="relative w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-3">
            <div className="flex justify-between items-center"><h3 className="font-display text-2xl font-bold">Write a Review</h3><button type="button" onClick={() => setReviewOpen(false)} className="grid h-8 w-8 place-items-center rounded-full border border-[#e5dfd5]"><X className="h-4 w-4" /></button></div>
            <select value={revForm.productId} onChange={(e) => setRevForm({ ...revForm, productId: e.target.value })} className="w-full rounded-xl border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 text-sm">
              {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input required value={revForm.author} onChange={(e) => setRevForm({ ...revForm, author: e.target.value })} placeholder="Your Name" className="rounded-xl border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 text-sm" />
              <select value={revForm.rating} onChange={(e) => setRevForm({ ...revForm, rating: Number(e.target.value) })} className="rounded-xl border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 text-sm">
                {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{'★'.repeat(n)} ({n}/5)</option>)}
              </select>
            </div>
            <textarea required rows={3} value={revForm.comment} onChange={(e) => setRevForm({ ...revForm, comment: e.target.value })} placeholder="Share your experience..." className="w-full rounded-xl border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 text-sm" />
            <button type="submit" className="w-full rounded-full bg-[#141618] py-2.5 text-sm font-semibold text-white">Submit Review</button>
          </form>
        </div>
      )}

      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} initialCoupon={preCoupon} onCheckout={(coupon, discount) => { setCartOpen(false); setCheckoutState({ open: true, coupon, discount }); }} />
      <ProductModal product={selectedProduct} onClose={() => setSelectedProduct(null)} onAdded={() => setCartOpen(true)} />
      <CheckoutModal open={checkoutState.open} couponCode={checkoutState.coupon} discount={checkoutState.discount} onClose={() => setCheckoutState({ open: false, coupon: '', discount: 0 })} onTrack={(num) => { setTrackId(num); setTrackOpen(true); }} />
      <TrackOrderModal open={trackOpen} initialId={trackId} onClose={() => setTrackOpen(false)} />
      <AccountModal open={accountModal.open} initialMode={accountModal.mode} onClose={() => setAccountModal({ ...accountModal, open: false })} onTrack={(num) => { setTrackId(num); setTrackOpen(true); }} />
    </div>
  );
}
