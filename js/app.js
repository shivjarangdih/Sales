(function () {
  'use strict';

  const S = window.ModuStore;
  let state = S.load();
  let activeCategory = 'all';
  let appliedCouponCode = '';

  const $ = (id) => document.getElementById(id);

  function toast(msg, type = 'info') {
    const wrap = $('toastContainer');
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      setTimeout(() => el.remove(), 220);
    }, 3000);
  }

  function persist() {
    S.save(state);
  }

  function applySettings() {
    const cfg = state.settings;
    document.title = `${cfg.storeName} — Home, Mall & Office Decoration Containers`;
    $('brandName').textContent = cfg.storeName;
    $('footerBrand').textContent = cfg.storeName;
    $('footerTagline').textContent = cfg.tagline;
    $('footerNote').textContent = cfg.footerNote;
    $('heroTitle').textContent = cfg.heroTitle;
    $('heroSubtitle').textContent = cfg.heroSubtitle;
    $('currencySwitcher').value = cfg.currency || 'INR';

    if (cfg.accentColor) {
      document.documentElement.style.setProperty('--accent', cfg.accentColor);
    }

    const bar = $('announcementBar');
    if (cfg.showAnnouncement && cfg.announcement) {
      bar.classList.remove('hidden');
      bar.textContent = cfg.announcement;
    } else {
      bar.classList.add('hidden');
    }

    $('storeClosedBanner').classList.toggle('hidden', cfg.storeStatus !== 'paused');

    const activeProducts = state.products.filter((p) => p.status === 'active').length;
    $('statDesigns').textContent = `${activeProducts}+`;

    $('footerContact').innerHTML = `
      <li>${S.esc(cfg.address)}</li>
      <li><a href="mailto:${S.esc(cfg.contactEmail)}">${S.esc(cfg.contactEmail)}</a></li>
      <li>${S.esc(cfg.contactPhone)}</li>
    `;
  }

  function renderCategories() {
    const cats = state.categories.filter((c) => c.active !== false);
    $('categoryGrid').innerHTML = cats.map((cat) => {
      const count = state.products.filter((p) => p.category === cat.id && p.status === 'active').length;
      const disc = Math.max(Number(cat.discountPercent || 0), Number(state.settings.globalDiscountPercent || 0));
      return `
        <article class="category-card" data-select-cat="${S.esc(cat.id)}">
          <img src="${S.esc(cat.image)}" alt="${S.esc(cat.name)}" loading="lazy" />
          ${disc > 0 ? `<span class="category-disc">Extra ${disc}% Off</span>` : ''}
          <div class="category-overlay">
            <h3>${S.esc(cat.name)}</h3>
            <p>${S.esc(cat.description)}</p>
            <span class="category-meta">${count} Available Designs →</span>
          </div>
        </article>
      `;
    }).join('');

    $('categoryTabs').innerHTML = [
      { id: 'all', name: 'All Spaces' },
      ...cats
    ].map((c) => `
      <button type="button" class="tab-btn ${activeCategory === c.id ? 'active' : ''}" data-tab-cat="${S.esc(c.id)}">
        ${S.esc(c.name)}
      </button>
    `).join('');

    const revProd = $('revProduct');
    if (revProd) {
      revProd.innerHTML = state.products.map((p) => `<option value="${S.esc(p.id)}">${S.esc(p.name)}</option>`).join('');
    }
  }

  function renderPromoStrip() {
    const now = new Date();
    const activeCoupons = (state.coupons || []).filter((c) => {
      if (!c.active) return false;
      if (c.expiresAt) {
        const expStr = String(c.expiresAt).includes('T') ? c.expiresAt : c.expiresAt + 'T23:59:59';
        if (new Date(expStr) < now) return false;
      }
      if (c.usageLimit > 0 && c.usedCount >= c.usageLimit) return false;
      return true;
    });

    $('promoStrip').innerHTML = activeCoupons.map((c) => {
      const label = c.type === 'percent' ? `${c.value}% OFF` : `${S.formatMoney(c.value)} OFF`;
      return `
        <button type="button" class="coupon-chip" data-copy-coupon="${S.esc(c.code)}" title="Click to apply coupon in cart">
          <code>${S.esc(c.code)}</code>
          <span>${S.esc(label)} • ${c.categoryScope === 'all' ? 'Storewide' : S.esc(c.categoryScope)}</span>
        </button>
      `;
    }).join('');

    const gDisc = Number(state.settings.globalDiscountPercent || 0);
    $('activeSaleNote').innerHTML = gDisc > 0
      ? `<span class="pill pill-sale">Storewide Sale: Extra ${gDisc}% Off Applied</span>`
      : '';
  }

  function getFilteredProducts() {
    const q = $('searchInput').value.trim().toLowerCase();
    const size = $('sizeFilter').value;
    const sort = $('sortSelect').value;

    let list = state.products.filter((p) => p.status === 'active');

    if (activeCategory !== 'all') {
      list = list.filter((p) => p.category === activeCategory);
    }
    if (size !== 'all') {
      list = list.filter((p) => (p.size || '').toLowerCase().includes(size.toLowerCase()));
    }
    if (q) {
      list = list.filter((p) =>
        [p.name, p.sku, p.material, p.category, p.size, p.description]
          .filter(Boolean)
          .some((f) => String(f).toLowerCase().includes(q))
      );
    }

    list = [...list].sort((a, b) => {
      const pa = S.getEffectivePrice(a, state);
      const pb = S.getEffectivePrice(b, state);
      if (sort === 'price-asc') return pa.finalPrice - pb.finalPrice;
      if (sort === 'price-desc') return pb.finalPrice - pa.finalPrice;
      if (sort === 'discount') return pb.savingsPercent - pa.savingsPercent;
      if (sort === 'rating') return (b.rating || 0) - (a.rating || 0);
      return (b.featured ? 1 : 0) - (a.featured ? 1 : 0);
    });

    return list;
  }

  function renderProducts() {
    const list = getFilteredProducts();
    const grid = $('productGrid');
    if (!list.length) {
      grid.innerHTML = `<div class="empty-state"><h3>No containers matched your filter</h3><p>Try clearing search keywords or switching category tabs.</p></div>`;
      return;
    }

    const wishlist = new Set(state.wishlist || []);
    grid.innerHTML = list.map((p) => {
      const pricing = S.getEffectivePrice(p, state);
      const cat = state.categories.find((c) => c.id === p.category);
      const stockClass = p.stock <= 0 ? 'stock-out' : p.stock <= (p.lowStockThreshold || 2) ? 'stock-low' : 'stock-ok';
      const stockText = p.stock <= 0 ? 'Out of stock' : p.stock <= (p.lowStockThreshold || 2) ? `Only ${p.stock} left` : `${p.stock} ready`;
      const isWish = wishlist.has(p.id);
      return `
        <article class="product-card">
          <div class="product-media" data-view-product="${S.esc(p.id)}">
            <img src="${S.esc(p.image)}" alt="${S.esc(p.name)}" loading="lazy" />
            <div class="product-badges">
              ${p.badge ? `<span class="pill pill-dark">${S.esc(p.badge)}</span>` : ''}
              ${pricing.savingsPercent > 0 ? `<span class="pill pill-sale">-${pricing.savingsPercent}%</span>` : ''}
            </div>
            <button type="button" class="wish-btn ${isWish ? 'active' : ''}" data-toggle-wish="${S.esc(p.id)}" aria-label="Toggle wishlist">
              ${isWish ? '♥' : '♡'}
            </button>
          </div>
          <div class="product-body">
            <div class="product-meta-row">
              <span>${S.esc(cat ? cat.name : p.category)} • ${S.esc(p.size)}</span>
              <span>★ ${Number(p.rating || 4.8).toFixed(1)}</span>
            </div>
            <h3 class="product-title" data-view-product="${S.esc(p.id)}">${S.esc(p.name)}</h3>
            <div class="product-specs-mini">${S.esc(p.dimensions)} • ${S.esc(p.material)}</div>
            <div class="swatches">
              ${(p.colors || []).map((c) => `<span class="swatch-dot" style="background:${S.esc(c.hex)}" title="${S.esc(c.name)}"></span>`).join('')}
              <span class="stock-note ${stockClass}">${stockText}</span>
            </div>
            <div class="product-price-row">
              <span class="price-current">${S.formatMoney(pricing.finalPrice)}</span>
              ${pricing.mrp > pricing.finalPrice ? `<span class="price-mrp">${S.formatMoney(pricing.mrp)}</span>` : ''}
              ${pricing.appliedDisc > 0 ? `<span class="price-save">Extra ${pricing.appliedDisc}%</span>` : ''}
            </div>
            <div class="card-actions">
              <button type="button" class="btn btn-primary btn-sm" data-quick-add="${S.esc(p.id)}" ${p.stock <= 0 ? 'disabled' : ''}>
                ${p.stock <= 0 ? 'Unavailable' : 'Add to Cart'}
              </button>
              <button type="button" class="btn btn-outline btn-sm" data-view-product="${S.esc(p.id)}">Customize</button>
            </div>
          </div>
        </article>
      `;
    }).join('');
  }

  function renderReviews() {
    const approved = (state.reviews || []).filter((r) => r.status === 'approved').slice(0, 6);
    $('reviewsGrid').innerHTML = approved.map((r) => {
      const prod = state.products.find((p) => p.id === r.productId);
      const stars = '★'.repeat(Number(r.rating || 5)) + '☆'.repeat(5 - Number(r.rating || 5));
      return `
        <article class="review-card">
          <div class="stars">${stars}</div>
          <p class="review-text">“${S.esc(r.comment)}”</p>
          <div>
            <div class="review-author">${S.esc(r.author)}</div>
            <div class="review-product">${S.esc(prod ? prod.name : 'ModuCraft Unit')} • ${S.formatDate(r.createdAt)}</div>
          </div>
        </article>
      `;
    }).join('') || `<div class="empty-state">No approved reviews yet.</div>`;
  }

  function updateHeaderBadges() {
    const cartTotalQty = (state.cart || []).reduce((sum, i) => sum + Number(i.qty || 1), 0);
    $('cartCount').textContent = cartTotalQty;
    $('wishCount').textContent = (state.wishlist || []).length;
  }

  function closeAllOverlays() {
    $('backdrop').classList.remove('open');
    document.querySelectorAll('.drawer, .modal').forEach((el) => el.classList.remove('open'));
  }

  function openOverlay(id) {
    closeAllOverlays();
    $('backdrop').classList.add('open');
    $(id).classList.add('open');
  }

  function addToCart(productId, colorName, selectedAddons = [], qty = 1) {
    if (state.settings.storeStatus === 'paused') {
      toast('Store checkout is paused right now. Please submit a custom quote.', 'error');
      return;
    }
    const p = state.products.find((x) => x.id === productId);
    if (!p || p.stock <= 0) {
      toast('This item is currently out of stock.', 'error');
      return;
    }
    const pricing = S.getEffectivePrice(p, state);
    const addonPrice = selectedAddons.reduce((s, a) => s + Number(a.price || 0), 0);
    const addonNames = selectedAddons.map((a) => a.name);
    const chosenColor = colorName || (p.colors && p.colors[0] ? p.colors[0].name : 'Standard');
    const key = `${p.id}::${chosenColor}::${addonNames.sort().join('|')}`;
    const existing = state.cart.find((i) => i.key === key);
    if (existing) {
      existing.qty = Math.min(p.stock, existing.qty + qty);
    } else {
      state.cart.push({
        key,
        productId: p.id,
        name: p.name,
        image: p.image,
        color: chosenColor,
        addons: addonNames,
        unitPrice: pricing.finalPrice + addonPrice,
        qty: Math.min(p.stock, qty)
      });
    }
    persist();
    updateHeaderBadges();
    renderCart();
    toast(`${p.name} added to cart`, 'success');
  }

  function calculateCartTotals() {
    const subtotal = state.cart.reduce((s, i) => s + Number(i.unitPrice) * Number(i.qty), 0);
    let discount = 0;
    let couponInfo = null;
    if (appliedCouponCode && subtotal > 0) {
      const check = S.validateCoupon(appliedCouponCode, subtotal, state.cart, state);
      if (check.valid) {
        discount = check.discount;
        couponInfo = check.coupon;
      } else {
        appliedCouponCode = '';
      }
    }
    const taxable = Math.max(0, subtotal - discount);
    const taxRate = Number(state.settings.taxRate || 0);
    const tax = Math.round((taxable * taxRate) / 100);
    const threshold = Number(state.settings.freeShippingThreshold || 0);
    const shipping = subtotal === 0 ? 0 : (threshold > 0 && subtotal >= threshold ? 0 : Number(state.settings.shippingFee || 0));
    const total = taxable + tax + shipping;
    return { subtotal, discount, couponInfo, taxable, taxRate, tax, shipping, threshold, total };
  }

  function renderCart() {
    const body = $('cartBody');
    const footer = $('cartFooter');
    if (!state.cart.length) {
      body.innerHTML = `<div class="empty-state"><h4>Your cart is empty</h4><p>Explore home, mall, or office decoration containers to start building your order.</p></div>`;
      footer.innerHTML = '';
      return;
    }

    const t = calculateCartTotals();
    const remain = Math.max(0, t.threshold - t.subtotal);
    const progressPct = t.threshold > 0 ? Math.min(100, Math.round((t.subtotal / t.threshold) * 100)) : 100;

    body.innerHTML = `
      ${t.threshold > 0 ? `
        <div class="ship-progress">
          ${remain > 0
            ? `Add <strong>${S.formatMoney(remain)}</strong> more for <strong>Free Crane Delivery</strong>.`
            : `🎉 You unlocked <strong>Free Delivery</strong>!`}
          <div class="ship-bar"><span style="width:${progressPct}%"></span></div>
        </div>
      ` : ''}
      ${state.cart.map((item, idx) => `
        <div class="cart-item">
          <img src="${S.esc(item.image)}" alt="${S.esc(item.name)}" />
          <div>
            <div style="font-weight:700;font-size:0.88rem;">${S.esc(item.name)}</div>
            <div style="font-size:0.75rem;color:var(--ink-muted);">Finish: ${S.esc(item.color)}</div>
            ${item.addons && item.addons.length ? `<div style="font-size:0.73rem;color:var(--sage);">+ ${S.esc(item.addons.join(', '))}</div>` : ''}
            <div style="font-weight:700;font-size:0.86rem;margin-top:0.25rem;">${S.formatMoney(item.unitPrice)}</div>
            <div class="qty-row">
              <button type="button" class="qty-btn" data-qty-dec="${idx}">−</button>
              <span style="font-size:0.84rem;min-width:20px;text-align:center;">${item.qty}</span>
              <button type="button" class="qty-btn" data-qty-inc="${idx}">+</button>
              <button type="button" class="btn btn-outline btn-sm" style="margin-left:auto;padding:0.2rem 0.55rem;font-size:0.72rem;" data-cart-rem="${idx}">Remove</button>
            </div>
          </div>
        </div>
      `).join('')}
    `;

    footer.innerHTML = `
      <form id="couponApplyForm" class="coupon-row">
        <input id="couponInput" placeholder="Coupon code (e.g. WELCOME10)" value="${S.esc(appliedCouponCode)}" />
        <button type="submit" class="btn btn-outline btn-sm">Apply</button>
      </form>
      <div class="summary-line"><span>Subtotal</span><span>${S.formatMoney(t.subtotal)}</span></div>
      ${t.discount > 0 ? `<div class="summary-line" style="color:var(--sage);font-weight:600;"><span>Coupon (${S.esc(t.couponInfo.code)})</span><span>−${S.formatMoney(t.discount)}</span></div>` : ''}
      <div class="summary-line"><span>GST / Tax (${t.taxRate}%)</span><span>${S.formatMoney(t.tax)}</span></div>
      <div class="summary-line"><span>Delivery</span><span>${t.shipping === 0 ? 'Free' : S.formatMoney(t.shipping)}</span></div>
      <div class="summary-total"><span>Total Payable</span><span>${S.formatMoney(t.total)}</span></div>
      <button type="button" class="btn btn-accent btn-block" id="proceedCheckoutBtn">Proceed to Checkout</button>
    `;

    $('couponApplyForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const code = $('couponInput').value.trim().toUpperCase();
      if (!code) {
        appliedCouponCode = '';
        renderCart();
        return;
      }
      const res = S.validateCoupon(code, t.subtotal, state.cart, state);
      if (!res.valid) {
        toast(res.error, 'error');
        return;
      }
      appliedCouponCode = res.coupon.code;
      toast(`Coupon ${appliedCouponCode} applied! Saved ${S.formatMoney(res.discount)}`, 'success');
      renderCart();
    });

    $('proceedCheckoutBtn').addEventListener('click', openCheckoutModal);
  }

  function renderWishlist() {
    const ids = state.wishlist || [];
    if (!ids.length) {
      $('wishlistBody').innerHTML = `<div class="empty-state"><h4>No saved designs yet</h4><p>Tap the heart icon on any container to save it here.</p></div>`;
      return;
    }
    $('wishlistBody').innerHTML = ids.map((id) => {
      const p = state.products.find((x) => x.id === id);
      if (!p) return '';
      const pricing = S.getEffectivePrice(p, state);
      return `
        <div class="cart-item">
          <img src="${S.esc(p.image)}" alt="${S.esc(p.name)}" />
          <div>
            <div style="font-weight:700;">${S.esc(p.name)}</div>
            <div style="font-size:0.78rem;color:var(--ink-muted);">${S.esc(p.size)} • ${S.formatMoney(pricing.finalPrice)}</div>
            <div style="display:flex;gap:0.4rem;margin-top:0.45rem;">
              <button type="button" class="btn btn-primary btn-sm" data-quick-add="${S.esc(p.id)}">Add to Cart</button>
              <button type="button" class="btn btn-outline btn-sm" data-toggle-wish="${S.esc(p.id)}">Remove</button>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  function openProductModal(productId) {
    const p = state.products.find((x) => x.id === productId);
    if (!p) return;
    const pricing = S.getEffectivePrice(p, state);
    const vendor = state.vendors.find((v) => v.id === p.vendorId);
    const cat = state.categories.find((c) => c.id === p.category);
    const prodReviews = (state.reviews || []).filter((r) => r.productId === p.id && r.status === 'approved');

    let selectedColor = (p.colors && p.colors[0]) ? p.colors[0].name : 'Standard';
    const selectedAddonIds = new Set();

    $('pmTitle').textContent = p.name;

    const renderBody = () => {
      const addonsTotal = (p.addons || []).reduce((sum, a) => selectedAddonIds.has(a.id) ? sum + Number(a.price) : sum, 0);
      const unitTotal = pricing.finalPrice + addonsTotal;

      $('pmBody').innerHTML = `
        <div class="detail-grid">
          <div>
            <img class="detail-img" src="${S.esc(p.image)}" alt="${S.esc(p.name)}" />
            <div class="spec-grid">
              <div class="spec-box"><small>Dimensions</small><strong>${S.esc(p.dimensions)}</strong></div>
              <div class="spec-box"><small>Material</small><strong>${S.esc(p.material)}</strong></div>
              <div class="spec-box"><small>Lead Time</small><strong>${S.esc(p.leadTime || '14–20 days')}</strong></div>
              <div class="spec-box"><small>Warranty</small><strong>${S.esc(p.warranty || '10 Years')}</strong></div>
            </div>
            <p style="font-size:0.88rem;color:var(--ink-soft);">${S.esc(p.description)}</p>
            <ul style="padding-left:1.1rem;font-size:0.84rem;color:var(--ink-soft);margin:0.5rem 0;">
              ${(p.highlights || []).map((h) => `<li>${S.esc(h)}</li>`).join('')}
            </ul>
            ${vendor ? `<div style="font-size:0.78rem;color:var(--ink-muted);margin-top:0.7rem;">Fabricated by <strong>${S.esc(vendor.name)}</strong> (${S.esc(vendor.city)}) • SKU: ${S.esc(p.sku)}</div>` : ''}
          </div>
          <div>
            <div style="font-size:0.76rem;text-transform:uppercase;letter-spacing:0.1em;color:var(--accent-dark);font-weight:700;">
              ${S.esc(cat ? cat.name : p.category)} • ★ ${Number(p.rating || 4.8).toFixed(1)} (${prodReviews.length} verified)
            </div>
            <div style="display:flex;align-items:baseline;gap:0.6rem;margin:0.5rem 0 1rem;">
              <span style="font-size:1.85rem;font-weight:700;">${S.formatMoney(unitTotal)}</span>
              ${pricing.mrp > pricing.finalPrice ? `<span class="price-mrp">${S.formatMoney(pricing.mrp + addonsTotal)}</span>` : ''}
            </div>

            ${(p.colors && p.colors.length) ? `
              <div style="margin-bottom:1rem;">
                <div style="font-size:0.76rem;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;margin-bottom:0.45rem;">Exterior Finish</div>
                <div style="display:flex;flex-wrap:wrap;gap:0.45rem;">
                  ${p.colors.map((c) => `
                    <button type="button" class="color-option ${selectedColor === c.name ? 'active' : ''}" data-pick-color="${S.esc(c.name)}">
                      <span class="swatch-dot" style="background:${S.esc(c.hex)}"></span>
                      ${S.esc(c.name)}
                    </button>
                  `).join('')}
                </div>
              </div>
            ` : ''}

            ${(p.addons && p.addons.length) ? `
              <div style="margin-bottom:1rem;">
                <div style="font-size:0.76rem;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;margin-bottom:0.45rem;">Optional Upgrades</div>
                ${p.addons.map((a) => `
                  <label class="addon-option">
                    <span><input type="checkbox" data-pick-addon="${S.esc(a.id)}" ${selectedAddonIds.has(a.id) ? 'checked' : ''} style="margin-right:0.45rem;" />${S.esc(a.name)}</span>
                    <strong>+${S.formatMoney(a.price)}</strong>
                  </label>
                `).join('')}
              </div>
            ` : ''}

            <div style="display:flex;gap:0.6rem;margin-top:1.1rem;">
              <button type="button" class="btn btn-accent" style="flex:1;" id="pmAddCartBtn" ${p.stock <= 0 ? 'disabled' : ''}>
                ${p.stock <= 0 ? 'Out of Stock' : `Add to Cart — ${S.formatMoney(unitTotal)}`}
              </button>
              <button type="button" class="btn btn-outline" data-toggle-wish="${S.esc(p.id)}">
                ${(state.wishlist || []).includes(p.id) ? 'Saved ♥' : 'Save ♡'}
              </button>
            </div>
            <div style="font-size:0.76rem;color:var(--ink-muted);margin-top:0.55rem;">
              ${p.stock > 0 ? `${p.stock} units currently in build queue • Includes ${S.esc(p.warranty || '10 Years')} warranty` : 'Currently sold out — contact us for custom build slot.'}
            </div>

            ${prodReviews.length ? `
              <div style="margin-top:1.3rem;padding-top:1rem;border-top:1px solid var(--border);">
                <div style="font-size:0.78rem;font-weight:700;margin-bottom:0.5rem;">Client Reviews</div>
                ${prodReviews.slice(0, 2).map((r) => `
                  <div style="font-size:0.8rem;margin-bottom:0.55rem;background:var(--bg);padding:0.6rem 0.75rem;border-radius:8px;">
                    <span class="stars">${'★'.repeat(r.rating)}</span> <strong>${S.esc(r.author)}</strong>
                    <div style="color:var(--ink-soft);margin-top:0.2rem;">${S.esc(r.comment)}</div>
                  </div>
                `).join('')}
              </div>
            ` : ''}
          </div>
        </div>
      `;

      $('pmBody').querySelectorAll('[data-pick-color]').forEach((btn) => {
        btn.addEventListener('click', () => {
          selectedColor = btn.dataset.pickColor;
          renderBody();
        });
      });

      $('pmBody').querySelectorAll('[data-pick-addon]').forEach((chk) => {
        chk.addEventListener('change', () => {
          if (chk.checked) selectedAddonIds.add(chk.dataset.pickAddon);
          else selectedAddonIds.delete(chk.dataset.pickAddon);
          renderBody();
        });
      });

      $('pmAddCartBtn').addEventListener('click', () => {
        const chosenAddons = (p.addons || []).filter((a) => selectedAddonIds.has(a.id));
        addToCart(p.id, selectedColor, chosenAddons, 1);
        openOverlay('cartDrawer');
      });
    };

    renderBody();
    openOverlay('productModal');
  }

  function openCheckoutModal() {
    if (!state.cart.length) return;
    const session = S.getSession();
    const t = calculateCartTotals();

    $('checkoutBody').innerHTML = `
      <form id="checkoutForm" style="display:grid;gap:0.85rem;">
        <div class="form-grid-2">
          <div class="field">
            <label for="coName">Full Name *</label>
            <input id="coName" required value="${S.esc(session ? session.name : '')}" />
          </div>
          <div class="field">
            <label for="coPhone">Phone *</label>
            <input id="coPhone" required value="${S.esc(session ? session.phone : '')}" placeholder="+91 98XXX XXXXX" />
          </div>
        </div>
        <div class="field">
          <label for="coEmail">Email *</label>
          <input id="coEmail" type="email" required value="${S.esc(session ? session.email : '')}" />
        </div>
        <div class="field">
          <label for="coAddress">Delivery & Crane Access Address *</label>
          <textarea id="coAddress" required placeholder="Plot / Building, Street, City, PIN Code"></textarea>
        </div>
        <div class="form-grid-2">
          <div class="field">
            <label for="coPay">Payment Method</label>
            <select id="coPay">
              <option value="UPI / Card">UPI / Card</option>
              <option value="Bank Transfer / NEFT">Bank Transfer / NEFT</option>
              <option value="Corporate Invoice">Corporate Invoice (50% Advance)</option>
              <option value="Cash on Delivery (Add-ons)">Cash on Delivery (Add-ons only)</option>
            </select>
          </div>
          <div class="field">
            <label for="coNotes">Installation Notes</label>
            <input id="coNotes" placeholder="e.g. Mall night entry slot" />
          </div>
        </div>
        <div style="background:var(--bg);border:1px solid var(--border);border-radius:10px;padding:0.9rem;">
          <div class="summary-line"><span>Items Subtotal</span><span>${S.formatMoney(t.subtotal)}</span></div>
          ${t.discount > 0 ? `<div class="summary-line" style="color:var(--sage);"><span>Coupon (${S.esc(t.couponInfo.code)})</span><span>−${S.formatMoney(t.discount)}</span></div>` : ''}
          <div class="summary-line"><span>GST (${t.taxRate}%)</span><span>${S.formatMoney(t.tax)}</span></div>
          <div class="summary-line"><span>Shipping</span><span>${t.shipping === 0 ? 'Free' : S.formatMoney(t.shipping)}</span></div>
          <div class="summary-total" style="margin-bottom:0;"><span>Total Due</span><span>${S.formatMoney(t.total)}</span></div>
        </div>
        <button type="submit" class="btn btn-accent btn-block">Place Order (Demo Checkout)</button>
      </form>
    `;

    $('checkoutForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const orderId = 'ORD-2026-' + Math.floor(4100 + Math.random() * 5800);
      const customerEmail = $('coEmail').value.trim().toLowerCase();
      const customerName = $('coName').value.trim();
      const customerPhone = $('coPhone').value.trim();
      const paymentMethod = $('coPay').value;
      const newOrder = {
        id: orderId,
        userId: session ? session.id : null,
        customerName,
        customerEmail,
        customerPhone,
        shippingAddress: $('coAddress').value.trim(),
        items: state.cart.map((i) => ({
          productId: i.productId,
          name: i.name,
          color: i.color,
          addons: i.addons,
          unitPrice: i.unitPrice,
          qty: i.qty
        })),
        subtotal: t.subtotal,
        discount: t.discount,
        couponCode: t.couponInfo ? t.couponInfo.code : '',
        tax: t.tax,
        shipping: t.shipping,
        total: t.total,
        paymentMethod,
        paymentStatus: paymentMethod.includes('UPI') ? 'paid' : paymentMethod.includes('Corporate') ? 'partial' : 'pending',
        status: 'confirmed',
        notes: $('coNotes').value.trim(),
        createdAt: new Date().toISOString()
      };

      state.orders.unshift(newOrder);

      // Decrement stock
      state.cart.forEach((ci) => {
        const prod = state.products.find((p) => p.id === ci.productId);
        if (prod) {
          prod.stock = Math.max(0, Number(prod.stock || 0) - Number(ci.qty || 1));
        }
      });

      // Increment coupon usage
      if (t.couponInfo) {
        const cp = state.coupons.find((c) => c.id === t.couponInfo.id);
        if (cp) cp.usedCount = Number(cp.usedCount || 0) + 1;
      }

      // Update user stats
      const existingUser = state.users.find((u) => u.email.toLowerCase() === customerEmail);
      if (existingUser) {
        existingUser.totalOrders = Number(existingUser.totalOrders || 0) + 1;
        existingUser.totalSpent = Number(existingUser.totalSpent || 0) + t.total;
      }

      S.logAudit(state, `New order placed: ${orderId} (${S.formatMoney(t.total)})`, 'orders', customerName);
      state.cart = [];
      appliedCouponCode = '';
      persist();
      updateHeaderBadges();
      renderProducts();
      renderPromoStrip();

      $('checkoutBody').innerHTML = `
        <div style="text-align:center;padding:1rem 0;">
          <div style="width:58px;height:58px;border-radius:999px;background:#e3f3eb;color:var(--sage);display:grid;place-items:center;font-size:1.7rem;margin:0 auto 1rem;">✓</div>
          <h3 style="font-family:var(--font-display);font-size:1.9rem;margin:0 0 0.4rem;">Order Confirmed!</h3>
          <p style="color:var(--ink-soft);margin:0 0 1rem;">Order ID: <strong>${S.esc(orderId)}</strong></p>
          <p style="font-size:0.86rem;color:var(--ink-muted);margin-bottom:1.25rem;">Total: <strong>${S.formatMoney(newOrder.total)}</strong> • Status: Confirmed. You can track it anytime using your Order ID.</p>
          <div style="display:flex;gap:0.6rem;justify-content:center;flex-wrap:wrap;">
            <button type="button" class="btn btn-primary" id="trackNewOrderBtn">Track This Order</button>
            <button type="button" class="btn btn-outline" data-close-all>Continue Browsing</button>
          </div>
        </div>
      `;
      $('trackNewOrderBtn').addEventListener('click', () => openTrackModal(orderId));
      $('checkoutBody').querySelector('[data-close-all]').addEventListener('click', closeAllOverlays);
    });

    openOverlay('checkoutModal');
  }

  function openTrackModal(prefillId = '') {
    const renderLookup = (idVal) => {
      const order = idVal ? state.orders.find((o) => o.id.toUpperCase() === idVal.trim().toUpperCase()) : null;
      const steps = ['pending', 'confirmed', 'manufacturing', 'shipped', 'delivered'];
      const labels = ['Placed', 'Confirmed', 'Building', 'Shipped', 'Delivered'];
      const activeIdx = order ? steps.indexOf(order.status) : -1;

      $('trackBody').innerHTML = `
        <form id="trackForm" class="coupon-row" style="margin-bottom:1.1rem;">
          <input id="trackInput" placeholder="Enter Order ID (e.g. ORD-2026-4082)" value="${S.esc(idVal)}" />
          <button type="submit" class="btn btn-primary btn-sm">Track</button>
        </form>
        <div style="font-size:0.76rem;color:var(--ink-muted);margin-bottom:1rem;">
          Sample IDs: ${state.orders.slice(0, 3).map((o) => `<button type="button" class="coupon-chip" style="padding:0.15rem 0.5rem;font-size:0.72rem;" data-sample-ord="${S.esc(o.id)}">${S.esc(o.id)}</button>`).join(' ')}
        </div>
        ${idVal && !order ? `<div class="empty-state">No order found with ID <strong>${S.esc(idVal)}</strong>.</div>` : ''}
        ${order ? `
          <div style="background:var(--bg);border:1px solid var(--border);border-radius:12px;padding:1.1rem;">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;">
              <div>
                <strong>${S.esc(order.id)}</strong>
                <div style="font-size:0.76rem;color:var(--ink-muted);">${S.esc(order.customerName)} • ${S.formatDate(order.createdAt)}</div>
              </div>
              <span class="status-badge st-${S.esc(order.status)}">${S.esc(order.status)}</span>
            </div>
            ${order.status !== 'cancelled' ? `
              <div class="timeline">
                ${steps.map((st, idx) => `
                  <div class="tl-step ${idx <= activeIdx ? 'done' : ''}">
                    <div class="tl-dot">${idx <= activeIdx ? '✓' : idx + 1}</div>
                    <span>${labels[idx]}</span>
                  </div>
                `).join('')}
              </div>
            ` : `<p style="color:var(--danger);font-weight:600;margin:0.8rem 0;">This order was cancelled.</p>`}
            <div style="font-size:0.84rem;border-top:1px solid var(--border);padding-top:0.7rem;">
              ${order.items.map((it) => `<div>${it.qty}× ${S.esc(it.name)} (${S.esc(it.color)}) — <strong>${S.formatMoney(it.unitPrice * it.qty)}</strong></div>`).join('')}
              <div style="margin-top:0.5rem;font-weight:700;">Total: ${S.formatMoney(order.total)} • Payment: ${S.esc(order.paymentStatus)}</div>
              ${order.notes ? `<div style="margin-top:0.4rem;color:var(--ink-soft);font-size:0.78rem;">Note: ${S.esc(order.notes)}</div>` : ''}
            </div>
          </div>
        ` : ''}
      `;

      $('trackForm').addEventListener('submit', (e) => {
        e.preventDefault();
        renderLookup($('trackInput').value);
      });
      $('trackBody').querySelectorAll('[data-sample-ord]').forEach((btn) => {
        btn.addEventListener('click', () => renderLookup(btn.dataset.sampleOrd));
      });
    };

    renderLookup(prefillId);
    openOverlay('trackModal');
  }

  function openAccountModal() {
    const session = S.getSession();
    if (session) {
      const myOrders = state.orders.filter((o) => o.userId === session.id || o.customerEmail.toLowerCase() === session.email.toLowerCase());
      $('accountBody').innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:1rem;">
          <div>
            <h4 style="margin:0;font-size:1.05rem;">${S.esc(session.name)}</h4>
            <div style="font-size:0.8rem;color:var(--ink-muted);">${S.esc(session.email)} • <span class="status-badge st-active">${S.esc(session.role)}</span></div>
          </div>
          <div style="display:flex;gap:0.4rem;">
            ${(session.role === 'admin' || session.role === 'vendor') ? `<a href="admin.html" class="btn btn-accent btn-sm">Open Console</a>` : ''}
            <button type="button" class="btn btn-outline btn-sm" id="logoutBtn">Sign Out</button>
          </div>
        </div>
        <h5 style="margin:0.8rem 0 0.5rem;font-size:0.82rem;text-transform:uppercase;letter-spacing:0.08em;color:var(--ink-muted);">Order History (${myOrders.length})</h5>
        ${myOrders.length ? myOrders.map((o) => `
          <div style="border:1px solid var(--border);border-radius:10px;padding:0.75rem;margin-bottom:0.6rem;display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;">
            <div>
              <strong>${S.esc(o.id)}</strong>
              <div style="font-size:0.76rem;color:var(--ink-muted);">${S.formatDate(o.createdAt)} • ${S.formatMoney(o.total)}</div>
            </div>
            <div style="display:flex;align-items:center;gap:0.45rem;">
              <span class="status-badge st-${S.esc(o.status)}">${S.esc(o.status)}</span>
              <button type="button" class="btn btn-outline btn-sm" data-track-from-acct="${S.esc(o.id)}">Track</button>
            </div>
          </div>
        `).join('') : `<div class="empty-state" style="padding:1.5rem;">No orders linked to this account yet.</div>`}
      `;

      $('logoutBtn').addEventListener('click', () => {
        S.setSession(null);
        toast('Signed out');
        openAccountModal();
      });
      $('accountBody').querySelectorAll('[data-track-from-acct]').forEach((btn) => {
        btn.addEventListener('click', () => openTrackModal(btn.dataset.trackFromAcct));
      });
      openOverlay('accountModal');
      return;
    }

    let mode = 'login';
    const renderAuth = () => {
      $('accountBody').innerHTML = `
        <div class="modal-tabs">
          <button type="button" class="modal-tab ${mode === 'login' ? 'active' : ''}" id="tabLogin">Sign In</button>
          <button type="button" class="modal-tab ${mode === 'register' ? 'active' : ''}" id="tabRegister">Create Account</button>
        </div>
        ${mode === 'login' ? `
          <form id="loginForm" style="display:grid;gap:0.85rem;">
            <div class="field"><label for="lgEmail">Email</label><input id="lgEmail" type="email" required /></div>
            <div class="field"><label for="lgPass">Password</label><input id="lgPass" type="password" required /></div>
            <button type="submit" class="btn btn-primary btn-block">Sign In</button>
          </form>
          <div class="demo-box">
            <strong>Quick Demo Accounts (local browser storage):</strong>
            <div class="demo-btn-row">
              <button type="button" class="btn btn-outline btn-sm" data-demo="priya@example.com|user123">Customer</button>
              <button type="button" class="btn btn-outline btn-sm" data-demo="vendor@moducraft.in|vendor123">Vendor</button>
              <button type="button" class="btn btn-outline btn-sm" data-demo="admin@moducraft.in|admin123">Admin</button>
            </div>
          </div>
        ` : `
          <form id="regForm" style="display:grid;gap:0.85rem;">
            <div class="field"><label for="rgName">Full Name *</label><input id="rgName" required /></div>
            <div class="form-grid-2">
              <div class="field"><label for="rgEmail">Email *</label><input id="rgEmail" type="email" required /></div>
              <div class="field"><label for="rgPhone">Phone</label><input id="rgPhone" /></div>
            </div>
            <div class="form-grid-2">
              <div class="field"><label for="rgCity">City</label><input id="rgCity" /></div>
              <div class="field"><label for="rgPass">Password *</label><input id="rgPass" type="password" required minlength="4" /></div>
            </div>
            <button type="submit" class="btn btn-accent btn-block">Create Customer Account</button>
          </form>
        `}
      `;

      $('tabLogin').addEventListener('click', () => { mode = 'login'; renderAuth(); });
      $('tabRegister').addEventListener('click', () => { mode = 'register'; renderAuth(); });

      if (mode === 'login') {
        $('accountBody').querySelectorAll('[data-demo]').forEach((b) => {
          b.addEventListener('click', () => {
            const [em, pw] = b.dataset.demo.split('|');
            $('lgEmail').value = em;
            $('lgPass').value = pw;
          });
        });
        $('loginForm').addEventListener('submit', (e) => {
          e.preventDefault();
          const email = $('lgEmail').value.trim().toLowerCase();
          const pass = $('lgPass').value;
          const user = state.users.find((u) => u.email.toLowerCase() === email && u.password === pass);
          if (!user) return toast('Invalid email or password.', 'error');
          if (user.status === 'blocked') return toast('Account is suspended. Contact admin.', 'error');
          S.setSession(user);
          toast(`Welcome back, ${user.name}!`, 'success');
          openAccountModal();
        });
      } else {
        $('regForm').addEventListener('submit', (e) => {
          e.preventDefault();
          const email = $('rgEmail').value.trim().toLowerCase();
          if (state.users.some((u) => u.email.toLowerCase() === email)) {
            return toast('An account with this email already exists.', 'error');
          }
          const newUser = {
            id: S.genId('usr'),
            name: $('rgName').value.trim(),
            email,
            password: $('rgPass').value,
            role: 'customer',
            phone: $('rgPhone').value.trim(),
            city: $('rgCity').value.trim(),
            status: 'active',
            totalOrders: 0,
            totalSpent: 0,
            joinedAt: new Date().toISOString()
          };
          state.users.push(newUser);
          S.logAudit(state, `New customer registered: ${newUser.name}`, 'users', newUser.name);
          persist();
          S.setSession(newUser);
          toast('Account created successfully!', 'success');
          openAccountModal();
        });
      }
    };

    renderAuth();
    openOverlay('accountModal');
  }

  function bindEvents() {
    $('backdrop').addEventListener('click', closeAllOverlays);
    document.querySelectorAll('[data-close-all]').forEach((b) => b.addEventListener('click', closeAllOverlays));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeAllOverlays(); });

    $('currencySwitcher').addEventListener('change', (e) => {
      state.settings.currency = e.target.value;
      persist();
      renderPromoStrip();
      renderProducts();
      renderCart();
    });

    $('cartBtn').addEventListener('click', () => { renderCart(); openOverlay('cartDrawer'); });
    $('wishlistBtn').addEventListener('click', () => { renderWishlist(); openOverlay('wishlistDrawer'); });
    $('accountBtn').addEventListener('click', openAccountModal);
    $('trackOrderNav').addEventListener('click', (e) => { e.preventDefault(); openTrackModal(); });
    $('heroTrackBtn').addEventListener('click', () => openTrackModal());
    $('footerTrackBtn').addEventListener('click', (e) => { e.preventDefault(); openTrackModal(); });
    $('writeReviewBtn').addEventListener('click', () => openOverlay('reviewModal'));

    $('searchInput').addEventListener('input', renderProducts);
    $('sizeFilter').addEventListener('change', renderProducts);
    $('sortSelect').addEventListener('change', renderProducts);

    document.addEventListener('click', (e) => {
      const catCard = e.target.closest('[data-select-cat], [data-cat-jump]');
      if (catCard) {
        activeCategory = catCard.dataset.selectCat || catCard.dataset.catJump;
        renderCategories();
        renderProducts();
        document.getElementById('catalog').scrollIntoView({ behavior: 'smooth' });
        return;
      }

      const tabBtn = e.target.closest('[data-tab-cat]');
      if (tabBtn) {
        activeCategory = tabBtn.dataset.tabCat;
        renderCategories();
        renderProducts();
        return;
      }

      const couponBtn = e.target.closest('[data-copy-coupon]');
      if (couponBtn) {
        appliedCouponCode = couponBtn.dataset.copyCoupon;
        toast(`Coupon ${appliedCouponCode} selected! Added to cart checkout.`, 'success');
        if (state.cart.length) {
          renderCart();
          openOverlay('cartDrawer');
        }
        return;
      }

      const wishBtn = e.target.closest('[data-toggle-wish]');
      if (wishBtn) {
        e.stopPropagation();
        const id = wishBtn.dataset.toggleWish;
        state.wishlist = state.wishlist || [];
        const idx = state.wishlist.indexOf(id);
        if (idx >= 0) {
          state.wishlist.splice(idx, 1);
          toast('Removed from saved designs');
        } else {
          state.wishlist.push(id);
          toast('Saved to your wishlist ♥', 'success');
        }
        persist();
        updateHeaderBadges();
        renderProducts();
        if ($('wishlistDrawer').classList.contains('open')) renderWishlist();
        return;
      }

      const quickAdd = e.target.closest('[data-quick-add]');
      if (quickAdd) {
        addToCart(quickAdd.dataset.quickAdd);
        return;
      }

      const viewProd = e.target.closest('[data-view-product]');
      if (viewProd) {
        openProductModal(viewProd.dataset.viewProduct);
        return;
      }

      const decBtn = e.target.closest('[data-qty-dec]');
      if (decBtn) {
        const i = Number(decBtn.dataset.qtyDec);
        if (state.cart[i].qty > 1) state.cart[i].qty--;
        else state.cart.splice(i, 1);
        persist();
        updateHeaderBadges();
        renderCart();
        return;
      }

      const incBtn = e.target.closest('[data-qty-inc]');
      if (incBtn) {
        const i = Number(incBtn.dataset.qtyInc);
        const prod = state.products.find((p) => p.id === state.cart[i].productId);
        const max = prod ? prod.stock : 99;
        if (state.cart[i].qty < max) state.cart[i].qty++;
        else toast('Reached available stock limit.', 'error');
        persist();
        updateHeaderBadges();
        renderCart();
        return;
      }

      const remBtn = e.target.closest('[data-cart-rem]');
      if (remBtn) {
        state.cart.splice(Number(remBtn.dataset.cartRem), 1);
        persist();
        updateHeaderBadges();
        renderCart();
      }
    });

    $('quoteForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const qt = {
        id: 'QT-' + Math.floor(1100 + Math.random() * 8800),
        name: $('qtName').value.trim(),
        phone: $('qtPhone').value.trim(),
        email: $('qtEmail').value.trim(),
        spaceType: $('qtSpace').value,
        size: $('qtSize').value.trim() || 'Custom',
        budget: $('qtBudget').value.trim() || 'TBD',
        message: $('qtMessage').value.trim(),
        status: 'new',
        quotedAmount: 0,
        adminNote: '',
        createdAt: new Date().toISOString()
      };
      state.quotes.unshift(qt);
      S.logAudit(state, `New quote inquiry ${qt.id} from ${qt.name}`, 'quotes', qt.name);
      persist();
      e.target.reset();
      toast(`Quote request ${qt.id} submitted! Our desk will respond shortly.`, 'success');
    });

    $('reviewForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const rev = {
        id: S.genId('rev'),
        productId: $('revProduct').value,
        author: $('revAuthor').value.trim(),
        rating: Number($('revRating').value),
        comment: $('revComment').value.trim(),
        status: 'pending',
        createdAt: new Date().toISOString()
      };
      state.reviews.unshift(rev);
      S.logAudit(state, `New review awaiting moderation by ${rev.author}`, 'reviews', rev.author);
      persist();
      e.target.reset();
      closeAllOverlays();
      toast('Thank you! Your review has been sent for admin approval.', 'success');
    });

    // Sync updates when Admin modifies localStorage in another tab
    window.addEventListener('storage', (e) => {
      if (e.key === S.STORAGE_KEY) {
        state = S.load();
        applySettings();
        renderCategories();
        renderPromoStrip();
        renderProducts();
        renderReviews();
        updateHeaderBadges();
      }
    });
  }

  function init() {
    applySettings();
    renderCategories();
    renderPromoStrip();
    renderProducts();
    renderReviews();
    updateHeaderBadges();
    bindEvents();
  }

  init();
})();
