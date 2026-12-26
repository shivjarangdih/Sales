import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShoppingCart, Heart, User as UserIcon, Search, Store, X,
  Tag, Check, Palette, Menu, Phone, Mail, MapPin, Send, LayoutDashboard, ChevronDown, Package
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatDate, formatMoney, getEffectivePrice } from '../lib/format';
import { apiRequest } from '../lib/api';
import type { CurrencyCode, Product } from '../types';
import CartDrawer from '../components/CartDrawer';
import ProductModal from '../components/ProductModal';
import CheckoutModal from '../components/CheckoutModal';
import TrackOrderModal from '../components/TrackOrderModal';
import AccountModal, { type AccountTabMode, type SignedInSection } from '../components/AccountModal';
import PendingActivationBanner from '../components/PendingActivationBanner';

export default function StorefrontPage() {
  const {
    settings, pageContent, categories, products, coupons, reviews, demoOrders,
    user, cart, wishlist, demoMode, setCurrency, addToCart, toggleWishlist, logout,
    toast, setLocalReviews, setLocalContacts
  } = useStore();
  const isPendingActivation = Boolean(user && user.accountActivated === false);

  const [activeCat, setActiveCat] = useState('all');
  const [search, setSearch] = useState('');
  const [sizeFilter, setSizeFilter] = useState('all');
  const [sort, setSort] = useState('featured');
  const [mobileMenu, setMobileMenu] = useState(false);

  const [cartOpen, setCartOpen] = useState(false);
  const [wishOpen, setWishOpen] = useState(false);
  const [accountModal, setAccountModal] = useState<{ open: boolean; mode: AccountTabMode; section: SignedInSection }>({ open: false, mode: 'login', section: 'profile' });
  const [trackOpen, setTrackOpen] = useState(false);
  const [trackId, setTrackId] = useState('');
  const [reviewOpen, setReviewOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [checkoutState, setCheckoutState] = useState<{ open: boolean; coupon: string; discount: number }>({ open: false, coupon: '', discount: 0 });
  const [preCoupon, setPreCoupon] = useState('');

  const myOrderCount = useMemo(() => {
    if (!user) return 0;
    return demoOrders.filter((o) => o.userId === user.id || o.customerEmail.toLowerCase() === user.email.toLowerCase()).length;
  }, [user, demoOrders]);

  const [quote, setQuote] = useState({ name: '', phone: '', email: '', spaceType: 'home', size: '', budget: '', message: '' });
  const [contact, setContact] = useState({ name: '', email: '', phone: '', subject: '', message: '' });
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
      if (!demoMode) await apiRequest('/api/quotes', { method: 'POST', body: JSON.stringify(quote) });
      toast('Custom quote request submitted! Our team will respond shortly.', 'success');
      setQuote({ name: '', phone: '', email: '', spaceType: 'home', size: '', budget: '', message: '' });
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const submitContact = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (!demoMode) {
        await apiRequest('/api/contacts', { method: 'POST', body: JSON.stringify(contact) });
      } else {
        setLocalContacts((prev) => [{
          id: `cnt-${Date.now()}`,
          name: contact.name.trim(),
          email: contact.email.trim(),
          phone: contact.phone.trim(),
          subject: contact.subject.trim() || 'General Inquiry',
          message: contact.message.trim(),
          status: 'NEW',
          adminNote: '',
          createdAt: new Date().toISOString()
        }, ...prev]);
      }
      toast('Message sent! Admin received your inquiry in real time.', 'success');
      setContact({ name: '', email: '', phone: '', subject: '', message: '' });
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = { ...revForm, productId: revForm.productId || products[0]?.id || '', author: revForm.author || user?.name || 'Customer' };
      if (!demoMode) {
        await apiRequest('/api/reviews', { method: 'POST', body: JSON.stringify(payload) });
      } else {
        setLocalReviews((prev) => [{
          id: `rev-${Date.now()}`, productId: payload.productId, author: payload.author,
          rating: Number(payload.rating), comment: payload.comment, status: 'PENDING', createdAt: new Date().toISOString()
        }, ...prev]);
      }
      toast('Review submitted for approval!', 'success');
      setReviewOpen(false);
      setRevForm({ productId: products[0]?.id || '', author: user?.name || '', rating: 5, comment: '' });
    } catch (err: any) { toast(err.message, 'error'); }
  };

  const cartQty = cart.reduce((s, i) => s + i.qty, 0);
  const visibleNav = (pageContent.navItems || []).filter((n) => n.visible !== false);

  return (
    <div className="min-h-screen" style={{ background: 'var(--canvas-dyn)', color: 'var(--ink-dyn)' }}>
      {isPendingActivation && user && <PendingActivationBanner user={user} onSignOut={logout} />}
      {settings.showAnnouncement && settings.announcement && (
        <div className="px-4 py-2 text-center text-xs tracking-wide text-[#f4efe6]" style={{ background: 'var(--ink-dyn)' }}>
          {settings.announcement}
        </div>
      )}

      {/* Navbar — Clean Storefront links + Login, Sign Up, Vendor Login */}
      <header className="sticky top-0 z-40 border-b border-[#e5dfd5] backdrop-blur-md" style={{ background: 'color-mix(in srgb, var(--canvas-dyn) 94%, transparent)' }}>
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-2 px-4 sm:px-6">
          <a href="#catalog" className="flex shrink-0 items-center gap-2">
            {pageContent.brandLogoUrl ? (
              <img src={pageContent.brandLogoUrl} alt={settings.storeName} className="h-9 w-9 rounded-xl border border-[#e5dfd5] bg-white object-contain p-0.5" />
            ) : (
              <div className="grid h-9 w-9 place-items-center rounded-xl border border-[#e4c192]/40 font-display text-lg font-bold text-[#e4c192]" style={{ background: 'var(--ink-dyn)' }}>
                {pageContent.brandLogoLetter || 'A'}
              </div>
            )}
            <div className="leading-tight">
              <span className="block font-display text-xl sm:text-2xl font-bold whitespace-nowrap">{settings.storeName}</span>
              <span className="block text-[9px] uppercase tracking-[0.14em] text-[#7a7f84] whitespace-nowrap">{pageContent.brandSubtext}</span>
            </div>
          </a>

          <nav className="hidden items-center gap-4 text-[13px] font-medium text-[#4e5358] xl:flex">
            {visibleNav.map((item) => (
              <a key={item.href + item.label} href={item.href} className="hover:opacity-75 whitespace-nowrap">{item.label}</a>
            ))}
            {user && (
              <>
                <button onClick={() => setAccountModal({ open: true, mode: 'login', section: 'orders' })} className="hover:opacity-75 cursor-pointer whitespace-nowrap">
                  My Orders{myOrderCount > 0 ? ` (${myOrderCount})` : ''}
                </button>
                <button onClick={() => { setTrackId(''); setTrackOpen(true); }} className="hover:opacity-75 cursor-pointer whitespace-nowrap">Track Order</button>
              </>
            )}
          </nav>

          <div className="flex shrink-0 items-center gap-1.5">
            <div className="relative hidden xl:block">
              <select
                value={settings.currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className="h-8 appearance-none whitespace-nowrap rounded-full border border-[#e5dfd5] bg-white pl-3 pr-7 text-[11px] font-semibold outline-none cursor-pointer"
                aria-label="Currency"
              >
                <option value="INR">INR ₹</option><option value="USD">USD $</option><option value="EUR">EUR €</option><option value="GBP">GBP £</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-2.5 h-3 w-3 text-[#7a7f84]" />
            </div>

            <button onClick={() => setWishOpen(true)} className="relative grid h-8 w-8 place-items-center rounded-full border border-[#e5dfd5] bg-white hover:border-[#b8864b] cursor-pointer" aria-label="Wishlist">
              <Heart className="h-3.5 w-3.5" />
              <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full px-1 text-[9px] font-bold text-white" style={{ background: accent }}>{wishlist.length}</span>
            </button>

            <button onClick={() => setCartOpen(true)} className="relative grid h-8 w-8 place-items-center rounded-full border border-[#e5dfd5] bg-white hover:border-[#b8864b] cursor-pointer" aria-label="Cart">
              <ShoppingCart className="h-3.5 w-3.5" />
              <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full px-1 text-[9px] font-bold text-white" style={{ background: accent }}>{cartQty}</span>
            </button>

            {user ? (
              <div className="flex items-center gap-1.5">
                {user.role === 'ADMIN' && (
                  <Link to="/admin" className={`hidden items-center gap-1 ${btnRadiusCls} bg-[#141618] px-3 py-1.5 text-xs font-semibold text-white sm:inline-flex whitespace-nowrap`}>
                    <LayoutDashboard className="h-3.5 w-3.5" /> Admin Console
                  </Link>
                )}
                {user.role === 'VENDOR' && (
                  <Link to="/vendor" className={`hidden items-center gap-1 ${btnRadiusCls} bg-[#141618] px-3 py-1.5 text-xs font-semibold text-white sm:inline-flex whitespace-nowrap`}>
                    <Store className="h-3.5 w-3.5" /> Vendor Portal
                  </Link>
                )}
                {user.role === 'DESIGNER' && (
                  <Link to="/designer" className={`hidden items-center gap-1 ${btnRadiusCls} px-3 py-1.5 text-xs font-semibold text-white sm:inline-flex whitespace-nowrap`} style={{ background: accent }}>
                    <Palette className="h-3.5 w-3.5" /> Edit Pages
                  </Link>
                )}
                <button
                  onClick={() => setAccountModal({ open: true, mode: 'login', section: 'orders' })}
                  className={`inline-flex items-center gap-1 ${btnRadiusCls} border border-[#e5dfd5] bg-white px-2.5 py-1.5 text-xs font-semibold hover:border-[#b8864b] cursor-pointer whitespace-nowrap xl:hidden`}
                  title="My Orders"
                >
                  <Package className="h-3.5 w-3.5 text-[#926632]" />
                  {myOrderCount > 0 && <span className="text-[11px]">{myOrderCount}</span>}
                </button>
                <button onClick={() => setAccountModal({ open: true, mode: 'login', section: 'profile' })} className={`inline-flex items-center gap-1.5 ${btnRadiusCls} border border-[#e5dfd5] bg-white px-2.5 py-1.5 text-xs font-semibold hover:border-[#141618] cursor-pointer whitespace-nowrap`}>
                  <UserIcon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{user.name.split(' ')[0]}</span>
                </button>
              </div>
            ) : (
              <div className="hidden items-center gap-1.5 sm:flex">
                <button onClick={() => setAccountModal({ open: true, mode: 'login', section: 'profile' })} className={`${btnRadiusCls} border border-[#e5dfd5] bg-white px-3 py-1.5 text-xs font-semibold hover:border-[#141618] cursor-pointer whitespace-nowrap`}>Login</button>
                <button onClick={() => setAccountModal({ open: true, mode: 'register', section: 'profile' })} className={`${btnRadiusCls} px-3 py-1.5 text-xs font-semibold text-white cursor-pointer whitespace-nowrap`} style={{ background: accent }}>Sign Up</button>
                <button onClick={() => setAccountModal({ open: true, mode: 'vendor', section: 'profile' })} className={`inline-flex items-center gap-1 ${btnRadiusCls} border border-[#141618] bg-[#141618] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 cursor-pointer whitespace-nowrap`}>
                  <Store className="h-3.5 w-3.5" /> Vendor
                </button>
              </div>
            )}

            <button onClick={() => setMobileMenu((v) => !v)} className="grid h-8 w-8 place-items-center rounded-full border border-[#e5dfd5] bg-white xl:hidden" aria-label="Menu">
              <Menu className="h-4 w-4" />
            </button>
          </div>
        </div>

        {mobileMenu && (
          <div className="border-t border-[#e5dfd5] bg-white px-4 py-3 space-y-2 xl:hidden">
            <div className="flex flex-wrap gap-3 text-sm font-medium text-[#4e5358]">
              {visibleNav.map((item) => (<a key={item.href + item.label} href={item.href} onClick={() => setMobileMenu(false)}>{item.label}</a>))}
              {user && (
                <>
                  <button onClick={() => { setMobileMenu(false); setAccountModal({ open: true, mode: 'login', section: 'orders' }); }}>My Orders ({myOrderCount})</button>
                  <button onClick={() => { setMobileMenu(false); setTrackId(''); setTrackOpen(true); }}>Track Order</button>
                </>
              )}
            </div>
            {!user && (
              <div className="flex flex-wrap gap-2 border-t border-[#efeae1] pt-2.5">
                <button onClick={() => { setMobileMenu(false); setAccountModal({ open: true, mode: 'login', section: 'profile' }); }} className="rounded-full border border-[#e5dfd5] px-4 py-1.5 text-xs font-semibold">Login</button>
                <button onClick={() => { setMobileMenu(false); setAccountModal({ open: true, mode: 'register', section: 'profile' }); }} className="rounded-full px-4 py-1.5 text-xs font-semibold text-white" style={{ background: accent }}>Sign Up</button>
                <button onClick={() => { setMobileMenu(false); setAccountModal({ open: true, mode: 'vendor', section: 'profile' }); }} className="rounded-full bg-[#141618] px-4 py-1.5 text-xs font-semibold text-white">Vendor Login</button>
              </div>
            )}
          </div>
        )}
      </header>

      {/* Starts DIRECTLY at Direct Factory Storefront (all hero/banner/category sections above deleted) */}
      <div className={isPendingActivation ? 'opacity-40 grayscale-[40%] pointer-events-none select-none transition' : 'transition'}>
      <section id="catalog" className="border-b border-[#e5dfd5] bg-[#f2eee7] py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em]" style={{ color: accent }}>{pageContent.catalogEyebrow}</p>
              <h1 className="mt-1 font-display text-4xl font-semibold sm:text-5xl">{pageContent.catalogTitle}</h1>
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

      {/* Custom Quote */}
      <section id="quote" className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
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
      <section id="reviews" className="mx-auto max-w-7xl px-4 pb-14 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em]" style={{ color: accent }}>{pageContent.reviewsEyebrow}</p>
            <h2 className="mt-1 font-display text-4xl font-semibold">{pageContent.reviewsTitle}</h2>
          </div>
          <button onClick={() => setReviewOpen(true)} className={`${btnRadiusCls} border border-[#e5dfd5] bg-white px-4 py-2 text-xs font-semibold hover:border-[#141618] cursor-pointer`}>Write a Review</button>
        </div>
        <div className="mt-6 grid gap-5 md:grid-cols-3">
          {reviews.filter((r) => r.status === 'APPROVED').slice(0, 6).map((r) => (
            <div key={r.id} className="flex flex-col rounded-2xl border border-[#e5dfd5] bg-white p-6">
              <div className="text-amber-500">{'★'.repeat(r.rating)}</div>
              <p className="mt-2 flex-1 text-sm text-[#4e5358]">“{r.comment}”</p>
              <div className="mt-4"><p className="text-sm font-bold">{r.author}</p><p className="text-xs text-[#7a7f84]">{formatDate(r.createdAt)}</p></div>
            </div>
          ))}
        </div>
      </section>

      {/* Contact / Reach Us Section at bottom of visitor page */}
      <section id="contact" className="border-t border-[#e5dfd5] bg-white py-14">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-[0.85fr_1.15fr]">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em]" style={{ color: accent }}>Contact & Reach Us</p>
            <h2 className="mt-1 font-display text-4xl font-semibold">Have a Question? Talk to Our Team</h2>
            <p className="mt-2 text-sm text-[#4e5358]">Send us your inquiry about home, mall, or office decoration containers, pricing, delivery, or vendor partnerships. Messages reach Admin instantly.</p>
            <div className="mt-6 space-y-3 text-sm text-[#4e5358]">
              <p className="flex items-center gap-2.5"><Phone className="h-4 w-4 shrink-0" style={{ color: accent }} /> {settings.contactPhone}</p>
              <p className="flex items-center gap-2.5"><Mail className="h-4 w-4 shrink-0" style={{ color: accent }} /> {settings.contactEmail}</p>
              <p className="flex items-center gap-2.5"><MapPin className="h-4 w-4 shrink-0" style={{ color: accent }} /> {settings.address}</p>
            </div>
          </div>
          <form onSubmit={submitContact} className="grid gap-3 rounded-2xl border border-[#e5dfd5] bg-[#faf8f4] p-6">
            <div className="grid gap-3 sm:grid-cols-2">
              <input required value={contact.name} onChange={(e) => setContact({ ...contact, name: e.target.value })} placeholder="Your Name *" className="rounded-xl border border-[#e5dfd5] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#b8864b]" />
              <input required type="email" value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} placeholder="Email Address *" className="rounded-xl border border-[#e5dfd5] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#b8864b]" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <input value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} placeholder="Phone / WhatsApp" className="rounded-xl border border-[#e5dfd5] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#b8864b]" />
              <input required value={contact.subject} onChange={(e) => setContact({ ...contact, subject: e.target.value })} placeholder="Subject *" className="rounded-xl border border-[#e5dfd5] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#b8864b]" />
            </div>
            <textarea required rows={3} value={contact.message} onChange={(e) => setContact({ ...contact, message: e.target.value })} placeholder="Write your message or question..." className="rounded-xl border border-[#e5dfd5] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#b8864b]" />
            <button type="submit" className={`inline-flex items-center justify-center gap-2 ${btnRadiusCls} py-3 text-sm font-semibold text-white cursor-pointer`} style={{ background: accent }}>
              <Send className="h-4 w-4" /> Send Message
            </button>
          </form>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#111315] py-10 text-[#ded8ce]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-6 px-4 sm:px-6">
          <div>
            <p className="font-display text-2xl font-bold text-white">{settings.storeName}</p>
            <p className="text-xs text-[#ded8ce]/70">{settings.address} • {settings.contactEmail} • {settings.contactPhone}</p>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs">
            <a href="#contact" className="hover:text-[#e4c192]">Contact Us</a>
            {!user ? (
              <>
                <button onClick={() => setAccountModal({ open: true, mode: 'login', section: 'profile' })} className="hover:text-[#e4c192] cursor-pointer">Login</button>
                <button onClick={() => setAccountModal({ open: true, mode: 'register', section: 'profile' })} className="hover:text-[#e4c192] cursor-pointer">Sign Up</button>
                <button onClick={() => setAccountModal({ open: true, mode: 'vendor', section: 'profile' })} className="hover:text-[#e4c192] cursor-pointer">Vendor Portal</button>
              </>
            ) : (
              <>
                <button onClick={() => setAccountModal({ open: true, mode: 'login', section: 'orders' })} className="hover:text-[#e4c192] cursor-pointer">My Orders</button>
                <button onClick={() => { setTrackId(''); setTrackOpen(true); }} className="hover:text-[#e4c192] cursor-pointer">Track Order</button>
              </>
            )}
            <span className="text-[#ded8ce]/60">{settings.footerNote}</span>
          </div>
        </div>
      </footer>
      </div>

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
      <AccountModal open={accountModal.open} initialMode={accountModal.mode} initialSection={accountModal.section} onClose={() => setAccountModal({ ...accountModal, open: false })} onTrack={(num) => { setTrackId(num); setTrackOpen(true); }} />
    </div>
  );
}
