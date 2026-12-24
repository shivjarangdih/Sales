import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShoppingCart, Heart, User as UserIcon, LayoutDashboard, Search,
  Building2, ShieldCheck, Truck, Sparkles, Tag, Check
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatDate, formatMoney, getEffectivePrice } from '../lib/format';
import { apiRequest } from '../lib/api';
import type { CurrencyCode, Product } from '../types';
import CartDrawer from '../components/CartDrawer';
import ProductModal from '../components/ProductModal';
import CheckoutModal from '../components/CheckoutModal';
import TrackOrderModal from '../components/TrackOrderModal';
import AccountModal from '../components/AccountModal';

export default function StorefrontPage() {
  const { settings, categories, products, coupons, reviews, cart, wishlist, demoMode, setCurrency, addToCart, toggleWishlist, toast } = useStore();
  const [activeCat, setActiveCat] = useState('all');
  const [search, setSearch] = useState('');
  const [sizeFilter, setSizeFilter] = useState('all');
  const [sort, setSort] = useState('featured');

  const [cartOpen, setCartOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [trackOpen, setTrackOpen] = useState(false);
  const [trackId, setTrackId] = useState('');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [checkoutState, setCheckoutState] = useState<{ open: boolean; coupon: string; discount: number }>({ open: false, coupon: '', discount: 0 });
  const [preCoupon, setPreCoupon] = useState('');

  const [quote, setQuote] = useState({ name: '', phone: '', email: '', spaceType: 'home', size: '', budget: '', message: '' });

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

  const cartQty = cart.reduce((s, i) => s + i.qty, 0);

  return (
    <div className="min-h-screen bg-[#faf8f4] text-[#141618]">
      {demoMode && (
        <div className="bg-[#23262b] px-4 py-1.5 text-center text-xs text-[#e4c192]">
          React + Vite + MySQL Edition • <strong>Preview Mode</strong> (configure <code>VITE_API_URL</code> to connect your live MySQL backend)
        </div>
      )}
      {settings.showAnnouncement && settings.announcement && (
        <div className="bg-[#141618] px-4 py-2 text-center text-xs tracking-wide text-[#f4efe6]">
          {settings.announcement}
        </div>
      )}

      {/* Navbar */}
      <header className="sticky top-0 z-40 border-b border-[#e5dfd5] bg-[#faf8f4]/90 backdrop-blur-md">
        <div className="mx-auto flex h-[74px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <a href="#top" className="flex items-center gap-2.5">
            <div className="grid h-10 w-10 place-items-center rounded-xl border border-[#e4c192]/40 bg-[#141618] font-display text-xl font-bold text-[#e4c192]">A</div>
            <div className="leading-tight">
              <span className="block font-display text-2xl font-bold">{settings.storeName}</span>
              <span className="block text-[10px] uppercase tracking-[0.14em] text-[#7a7f84]">Decor Containers</span>
            </div>
          </a>

          <nav className="hidden items-center gap-6 text-sm font-medium text-[#4e5358] lg:flex">
            <a href="#categories" className="hover:text-[#926632]">Spaces</a>
            <a href="#catalog" className="hover:text-[#926632]">Collection</a>
            <a href="#quote" className="hover:text-[#926632]">Custom Quote</a>
            <a href="#reviews" className="hover:text-[#926632]">Reviews</a>
            <button onClick={() => setTrackOpen(true)} className="hover:text-[#926632] cursor-pointer">Track Order</button>
          </nav>

          <div className="flex items-center gap-2">
            <select
              value={settings.currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="hidden rounded-full border border-[#e5dfd5] bg-white px-3 py-1.5 text-xs font-semibold sm:block"
              aria-label="Currency"
            >
              <option value="INR">INR ₹</option>
              <option value="USD">USD $</option>
              <option value="EUR">EUR €</option>
              <option value="GBP">GBP £</option>
            </select>
            <button onClick={() => toast(`${wishlist.length} saved design(s)`)} className="relative grid h-9 w-9 place-items-center rounded-full border border-[#e5dfd5] bg-white hover:border-[#b8864b]" aria-label="Wishlist">
              <Heart className="h-4 w-4" />
              <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-[#b8864b] px-1 text-[10px] font-bold text-white">{wishlist.length}</span>
            </button>
            <button onClick={() => setCartOpen(true)} className="relative grid h-9 w-9 place-items-center rounded-full border border-[#e5dfd5] bg-white hover:border-[#b8864b] cursor-pointer" aria-label="Cart">
              <ShoppingCart className="h-4 w-4" />
              <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-[#b8864b] px-1 text-[10px] font-bold text-white">{cartQty}</span>
            </button>
            <button onClick={() => setAccountOpen(true)} className="grid h-9 w-9 place-items-center rounded-full border border-[#e5dfd5] bg-white hover:border-[#b8864b] cursor-pointer" aria-label="Account">
              <UserIcon className="h-4 w-4" />
            </button>
            <Link to="/admin" className="inline-flex items-center gap-1.5 rounded-full bg-[#141618] px-3.5 py-2 text-xs font-semibold text-[#f4efe6] hover:bg-[#926632] transition">
              <LayoutDashboard className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Admin Panel</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section id="top" className="relative flex min-h-[560px] items-end overflow-hidden bg-[#141618]">
        <img src="/assets/hero-container.jpg" alt="Architectural decoration container pavilion" className="absolute inset-0 h-full w-full object-cover brightness-75" />
        <div className="absolute inset-0 bg-gradient-to-tr from-[#101214]/90 via-[#101214]/45 to-transparent" />
        <div className="relative z-10 mx-auto grid w-full max-w-7xl gap-8 px-4 pb-16 pt-24 text-white sm:px-6 lg:grid-cols-[1.35fr_0.65fr] lg:items-end">
          <div>
            <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#e4c192]/40 bg-black/40 px-3.5 py-1 text-[11px] uppercase tracking-[0.16em] text-[#e4c192]">
              Home • Mall • Office • React + MySQL
            </span>
            <h1 className="font-display text-5xl font-semibold leading-[1.03] sm:text-6xl lg:text-7xl max-w-[14ch]">{settings.heroTitle}</h1>
            <p className="mt-4 max-w-[52ch] text-base text-[#f7f2ea]/85">{settings.heroSubtitle}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a href="#catalog" className="rounded-full bg-[#b8864b] px-6 py-3 text-sm font-semibold text-white hover:bg-[#926632] transition">Explore Collection</a>
              <a href="#quote" className="rounded-full border border-white/35 bg-white/15 px-6 py-3 text-sm font-semibold text-white backdrop-blur hover:bg-white/25 transition">Request Custom Build</a>
              <button onClick={() => setTrackOpen(true)} className="rounded-full border border-white/35 bg-white/15 px-6 py-3 text-sm font-semibold text-white backdrop-blur hover:bg-white/25 transition cursor-pointer">Track Order</button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 rounded-2xl border border-white/15 bg-black/55 p-5 backdrop-blur-md">
            <div><strong className="block font-display text-3xl text-[#e4c192]">{products.length}+</strong><span className="text-xs text-white/80">Curated Designs</span></div>
            <div><strong className="block font-display text-3xl text-[#e4c192]">10–30d</strong><span className="text-xs text-white/80">Factory Install</span></div>
            <div><strong className="block font-display text-3xl text-[#e4c192]">15 Yr</strong><span className="text-xs text-white/80">Structural Warranty</span></div>
            <div><strong className="block font-display text-3xl text-[#e4c192]">4.9 / 5</strong><span className="text-xs text-white/80">Client Rating</span></div>
          </div>
        </div>
      </section>

      {/* Categories */}
      <section id="categories" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#926632]">Browse by Environment</p>
        <h2 className="mt-1 font-display text-4xl font-semibold sm:text-5xl">Designed for Every Setting</h2>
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
                {disc > 0 && <span className="absolute left-3 top-3 rounded-full bg-[#b8864b] px-2.5 py-1 text-[11px] font-bold text-white">Extra {disc}% Off</span>}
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
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#926632]">Direct Factory Storefront</p>
              <h2 className="mt-1 font-display text-4xl font-semibold sm:text-5xl">Signature Container Catalog</h2>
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
                  className={`rounded-full px-4 py-1.5 text-xs font-semibold transition cursor-pointer ${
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
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search containers..."
                  className="h-9 rounded-full border border-[#e5dfd5] bg-[#faf8f4] pl-9 pr-4 text-xs outline-none focus:border-[#b8864b]"
                />
              </div>
              <select value={sizeFilter} onChange={(e) => setSizeFilter(e.target.value)} className="h-9 rounded-full border border-[#e5dfd5] bg-[#faf8f4] px-3 text-xs">
                <option value="all">All Sizes</option>
                <option value="12 ft">12 ft</option>
                <option value="16 ft">16 ft</option>
                <option value="20 ft">20 ft</option>
                <option value="40 ft">40 ft</option>
                <option value="panel">Add-on Packs</option>
              </select>
              <select value={sort} onChange={(e) => setSort(e.target.value)} className="h-9 rounded-full border border-[#e5dfd5] bg-[#faf8f4] px-3 text-xs">
                <option value="featured">Featured</option>
                <option value="price-asc">Price: Low–High</option>
                <option value="price-desc">Price: High–Low</option>
                <option value="discount">Biggest Discount</option>
                <option value="rating">Top Rated</option>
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
                    <button
                      onClick={(e) => { e.stopPropagation(); toggleWishlist(p.id); }}
                      className={`absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-white/95 shadow cursor-pointer ${isWish ? 'text-red-600' : 'text-[#4e5358]'}`}
                      aria-label="Wishlist"
                    >
                      <Heart className={`h-4 w-4 ${isWish ? 'fill-current' : ''}`} />
                    </button>
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex justify-between text-xs text-[#7a7f84]">
                      <span>{p.categoryId.toUpperCase()} • {p.size}</span>
                      <span>★ {p.rating.toFixed(1)}</span>
                    </div>
                    <h3 onClick={() => setSelectedProduct(p)} className="mt-1 cursor-pointer font-display text-2xl font-bold leading-tight hover:text-[#926632]">{p.name}</h3>
                    <p className="mt-1 text-xs text-[#4e5358]">{p.dimensions} • {p.material}</p>
                    <div className="mt-3 flex items-center gap-1.5">
                      {(p.colors || []).map((c) => (
                        <span key={c.name} title={c.name} className="h-4 w-4 rounded-full border-2 border-white shadow ring-1 ring-black/20" style={{ background: c.hex }} />
                      ))}
                      <span className={`ml-auto text-xs font-semibold ${p.stock <= 0 ? 'text-red-600' : low ? 'text-amber-700' : 'text-[#2e6b4f]'}`}>
                        {p.stock <= 0 ? 'Out of stock' : low ? `Only ${p.stock} left` : `${p.stock} ready`}
                      </span>
                    </div>
                    <div className="mt-auto flex items-baseline gap-2 pt-4">
                      <span className="text-xl font-bold">{formatMoney(pricing.finalPrice, settings.currency)}</span>
                      {pricing.mrp > pricing.finalPrice && <span className="text-xs text-[#7a7f84] line-through">{formatMoney(pricing.mrp, settings.currency)}</span>}
                    </div>
                    <div className="mt-3.5 grid grid-cols-[1fr_auto] gap-2">
                      <button
                        disabled={p.stock <= 0}
                        onClick={() => addToCart(p)}
                        className="rounded-full bg-[#141618] py-2 text-xs font-semibold text-white hover:bg-[#926632] disabled:opacity-40 transition cursor-pointer"
                      >
                        Add to Cart
                      </button>
                      <button onClick={() => setSelectedProduct(p)} className="rounded-full border border-[#e5dfd5] px-4 py-2 text-xs font-semibold hover:border-[#141618] cursor-pointer">
                        Customize
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Pillars */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: Building2, title: 'Multi-Vendor Network', desc: 'Verified steelworks, timber ateliers & retail fabricators managed centrally.' },
            { icon: Sparkles, title: 'Turnkey Interiors', desc: 'Insulated walls, glazing, LEDs, and flooring arrive ready to drop & plug.' },
            { icon: ShieldCheck, title: 'MySQL + RBAC Security', desc: 'Transactional stock checks, hashed passwords, JWT auth & strict admin/vendor roles.' },
            { icon: Truck, title: 'End-to-End Tracking', desc: 'Follow orders from confirmation and fabrication through crane delivery.' }
          ].map(({ icon: Icon, title, desc }) => (
            <div key={title} className="rounded-2xl border border-[#e5dfd5] bg-white p-6">
              <div className="mb-4 grid h-11 w-11 place-items-center rounded-xl bg-[#f5ecdf] text-[#926632]"><Icon className="h-5 w-5" /></div>
              <h4 className="font-bold">{title}</h4>
              <p className="mt-1.5 text-sm text-[#4e5358]">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Quote */}
      <section id="quote" className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
        <div className="grid gap-10 rounded-3xl bg-[#141618] p-8 text-[#f4efe6] shadow-2xl lg:grid-cols-[0.9fr_1.1fr] lg:p-12">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#e4c192]">Bespoke Architecture</p>
            <h2 className="mt-2 font-display text-4xl font-semibold text-white sm:text-5xl">Custom Mall Pavilions, Office Blocks & Villas</h2>
            <p className="mt-3 text-sm text-[#f4efe6]/75">Submit your specs directly to our MySQL quote desk for tailored pricing and 3D layout turnaround.</p>
            <ul className="mt-6 space-y-2 text-sm text-[#f4efe6]/90">
              {['Custom dimensions from 8 ft booths to stacked 40 ft suites', 'Branded mall facades, acoustic glazing & roller shutters', 'Corporate & multi-unit volume discounts'].map((t) => (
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
                <option value="home">Home Decor / Garden</option>
                <option value="mall">Mall / Retail Kiosk</option>
                <option value="office">Office / Corporate Suite</option>
              </select>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <input value={quote.size} onChange={(e) => setQuote({ ...quote, size: e.target.value })} placeholder="Preferred size (e.g. 40 ft)" className="rounded-xl border border-[#e5dfd5] bg-[#faf8f4] px-3.5 py-2.5 text-sm" />
              <input value={quote.budget} onChange={(e) => setQuote({ ...quote, budget: e.target.value })} placeholder="Budget (e.g. ₹8L–₹15L)" className="rounded-xl border border-[#e5dfd5] bg-[#faf8f4] px-3.5 py-2.5 text-sm" />
            </div>
            <textarea required rows={3} value={quote.message} onChange={(e) => setQuote({ ...quote, message: e.target.value })} placeholder="Describe your location, finishes, or custom layout..." className="rounded-xl border border-[#e5dfd5] bg-[#faf8f4] px-3.5 py-2.5 text-sm" />
            <button type="submit" className="rounded-full bg-[#141618] py-3 text-sm font-semibold text-white hover:bg-[#926632] cursor-pointer">Submit Quote Request</button>
          </form>
        </div>
      </section>

      {/* Reviews */}
      <section id="reviews" className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#926632]">Client Stories</p>
        <h2 className="mt-1 font-display text-4xl font-semibold">Installed Across Homes, Malls & Campuses</h2>
        <div className="mt-7 grid gap-5 md:grid-cols-3">
          {reviews.filter((r) => r.status === 'APPROVED').slice(0, 3).map((r) => (
            <div key={r.id} className="flex flex-col rounded-2xl border border-[#e5dfd5] bg-white p-6">
              <div className="text-amber-500">{'★'.repeat(r.rating)}</div>
              <p className="mt-2 flex-1 text-sm text-[#4e5358]">“{r.comment}”</p>
              <div className="mt-4">
                <p className="text-sm font-bold">{r.author}</p>
                <p className="text-xs text-[#7a7f84]">{formatDate(r.createdAt)}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#111315] py-12 text-[#ded8ce]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6">
          <div>
            <p className="font-display text-2xl font-bold text-white">{settings.storeName}</p>
            <p className="text-xs text-[#ded8ce]/70">{settings.address} • {settings.contactEmail}</p>
          </div>
          <div className="flex items-center gap-5 text-xs">
            <Link to="/admin" className="text-[#e4c192] hover:underline">Admin & Vendor Console →</Link>
            <span>{settings.footerNote}</span>
          </div>
        </div>
      </footer>

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        initialCoupon={preCoupon}
        onCheckout={(coupon, discount) => {
          setCartOpen(false);
          setCheckoutState({ open: true, coupon, discount });
        }}
      />
      <ProductModal product={selectedProduct} onClose={() => setSelectedProduct(null)} onAdded={() => setCartOpen(true)} />
      <CheckoutModal
        open={checkoutState.open}
        couponCode={checkoutState.coupon}
        discount={checkoutState.discount}
        onClose={() => setCheckoutState({ open: false, coupon: '', discount: 0 })}
        onTrack={(num) => { setTrackId(num); setTrackOpen(true); }}
      />
      <TrackOrderModal open={trackOpen} initialId={trackId} onClose={() => setTrackOpen(false)} />
      <AccountModal open={accountOpen} onClose={() => setAccountOpen(false)} />
    </div>
  );
}
