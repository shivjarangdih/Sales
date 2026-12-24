(function () {
  'use strict';

  const S = window.ModuStore;
  let state = S.load();
  let session = S.getSession();
  let activeView = 'dashboard';

  const PRESET_IMAGES = [
    'assets/hero-container.jpg',
    'assets/home-container.jpg',
    'assets/mall-container.jpg',
    'assets/office-container.jpg',
    'assets/terrace-bar.jpg',
    'assets/coffee-kiosk.jpg',
    'assets/meeting-suite.jpg',
    'assets/garden-pavilion.jpg'
  ];

  const NAV_ITEMS = [
    { group: 'Overview' },
    { id: 'dashboard', label: 'Dashboard', icon: '◈', roles: ['admin', 'vendor'] },
    { group: 'Catalog & Pricing' },
    { id: 'products', label: 'Products', icon: '▣', roles: ['admin', 'vendor'] },
    { id: 'pricing', label: 'Pricing & Margins', icon: '₹', roles: ['admin'] },
    { id: 'discounts', label: 'Discounts & Coupons', icon: '%', roles: ['admin'] },
    { id: 'inventory', label: 'Inventory & Stock', icon: '⬡', roles: ['admin', 'vendor'] },
    { id: 'categories', label: 'Categories', icon: '⊞', roles: ['admin'] },
    { group: 'Sales & Partners' },
    { id: 'orders', label: 'Orders & Invoices', icon: '▤', roles: ['admin', 'vendor'] },
    { id: 'quotes', label: 'Custom Quotes', icon: '✎', roles: ['admin'] },
    { id: 'vendors', label: 'Vendors & POs', icon: '⬢', roles: ['admin', 'vendor'] },
    { id: 'users', label: 'Users & Roles', icon: '◉', roles: ['admin'] },
    { group: 'Storefront' },
    { id: 'reviews', label: 'Reviews', icon: '★', roles: ['admin'] },
    { id: 'settings', label: 'Settings & Backup', icon: '⚙', roles: ['admin'] }
  ];

  const $ = (id) => document.getElementById(id);

  function isAdmin() { return session && session.role === 'admin'; }
  function isVendor() { return session && session.role === 'vendor'; }

  function toast(msg, type = 'info') {
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = msg;
    $('toastContainer').appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; setTimeout(() => el.remove(), 220); }, 3000);
  }

  function persist(auditAction, auditCategory = 'general') {
    if (auditAction) S.logAudit(state, auditAction, auditCategory, session ? session.name : 'Admin');
    S.save(state);
    renderNav();
  }

  function closeModal() {
    $('adminModalWrap').innerHTML = '';
  }

  function openModal(title, bodyHtml, footerHtml = '', narrow = false) {
    $('adminModalWrap').innerHTML = `
      <div class="modal-backdrop" id="modalBg">
        <div class="modal-card ${narrow ? 'narrow' : ''}">
          <div class="modal-head">
            <h3>${S.esc(title)}</h3>
            <button type="button" class="btn btn-outline btn-sm" id="modalCloseX">✕</button>
          </div>
          <div class="modal-body">${bodyHtml}</div>
          ${footerHtml ? `<div class="modal-foot">${footerHtml}</div>` : ''}
        </div>
      </div>
    `;
    $('modalCloseX').addEventListener('click', closeModal);
    $('modalBg').addEventListener('click', (e) => { if (e.target.id === 'modalBg') closeModal(); });
  }

  function visibleProducts() {
    return isVendor()
      ? state.products.filter((p) => p.vendorId === session.vendorId)
      : state.products;
  }

  function visibleOrders() {
    if (!isVendor()) return state.orders;
    const myProdIds = new Set(visibleProducts().map((p) => p.id));
    return state.orders.filter((o) => o.items.some((i) => myProdIds.has(i.productId)));
  }

  function getBadgeCount(id) {
    if (id === 'orders') return visibleOrders().filter((o) => o.status === 'pending' || o.status === 'confirmed').length;
    if (id === 'inventory') return visibleProducts().filter((p) => p.stock <= (p.lowStockThreshold || 2)).length;
    if (id === 'quotes') return state.quotes.filter((q) => q.status === 'new').length;
    if (id === 'reviews') return state.reviews.filter((r) => r.status === 'pending').length;
    return 0;
  }

  function renderNav() {
    const role = session ? session.role : 'admin';
    $('sideStoreName').textContent = state.settings.storeName;
    $('sideRoleBadge').textContent = isVendor() ? 'Vendor Portal' : 'Admin Console';
    $('signedInPill').textContent = `${session.name} (${session.role})`;
    $('adminCurrency').value = state.settings.currency || 'INR';

    $('sideNav').innerHTML = NAV_ITEMS.map((item) => {
      if (item.group) {
        return `<div class="nav-group-label">${S.esc(item.group)}</div>`;
      }
      if (!item.roles.includes(role)) return '';
      const count = getBadgeCount(item.id);
      return `
        <button type="button" class="side-link ${activeView === item.id ? 'active' : ''}" data-view="${item.id}">
          <span class="nav-left"><span>${item.icon}</span><span>${S.esc(item.label)}</span></span>
          ${count > 0 ? `<span class="nav-badge">${count}</span>` : ''}
        </button>
      `;
    }).join('');

    $('sideNav').querySelectorAll('[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeView = btn.dataset.view;
        $('sidebar').classList.remove('open');
        renderNav();
        renderView();
      });
    });
  }

  function setHeader(title, subtitle) {
    $('viewTitle').textContent = title;
    $('viewSubtitle').textContent = subtitle;
  }

  /* ================== CHARTS ================== */
  function drawRevenueChart(canvas, orders) {
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(rect.width, 320);
    const h = 250;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    // Aggregate revenue across last 6 labels (seeded monthly trend + real orders total)
    const months = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const currentTotal = orders.filter((o) => o.status !== 'cancelled').reduce((s, o) => s + Number(o.total || 0), 0);
    const values = [420000, 680000, 540000, 890000, 760000, Math.max(currentTotal, 350000)];
    const maxVal = Math.max(...values, 100000) * 1.15;

    const pad = { top: 24, right: 18, bottom: 34, left: 68 };
    const cw = w - pad.left - pad.right;
    const ch = h - pad.top - pad.bottom;

    ctx.strokeStyle = '#ebe6dd';
    ctx.lineWidth = 1;
    ctx.font = '11px Plus Jakarta Sans, sans-serif';
    ctx.fillStyle = '#7f858d';

    for (let i = 0; i <= 4; i++) {
      const y = pad.top + (ch / 4) * i;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(w - pad.right, y);
      ctx.stroke();
      const val = maxVal * (1 - i / 4);
      ctx.fillText(S.formatMoney(val).replace(/\.00$/, ''), 6, y + 4);
    }

    const barW = Math.min(48, (cw / values.length) * 0.56);
    values.forEach((v, idx) => {
      const x = pad.left + (cw / values.length) * idx + ((cw / values.length) - barW) / 2;
      const barH = (v / maxVal) * ch;
      const y = pad.top + ch - barH;
      const grad = ctx.createLinearGradient(0, y, 0, pad.top + ch);
      grad.addColorStop(0, idx === values.length - 1 ? '#b8864b' : '#2c3034');
      grad.addColorStop(1, idx === values.length - 1 ? '#926632' : '#4a5056');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(x, y, barW, barH, [6, 6, 0, 0]);
      ctx.fill();

      ctx.fillStyle = '#52575e';
      ctx.textAlign = 'center';
      ctx.fillText(months[idx], x + barW / 2, h - 12);
    });
    ctx.textAlign = 'left';
  }

  function drawCategoryDonut(canvas, legendEl, products) {
    if (!canvas) return;
    const colors = ['#b8864b', '#1c1f22', '#2e6b4f', '#6b7e96', '#9e5c47'];
    const map = {};
    products.forEach((p) => {
      const key = p.category || 'other';
      map[key] = (map[key] || 0) + Number(p.price || 0) * Math.max(1, Number(p.stock || 0));
    });
    const entries = Object.entries(map);
    const total = entries.reduce((s, [, v]) => s + v, 0) || 1;

    const dpr = window.devicePixelRatio || 1;
    const size = 210;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    canvas.style.width = size + 'px';
    canvas.style.height = size + 'px';
    canvas.style.margin = '0 auto';
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    let start = -Math.PI / 2;
    entries.forEach(([, v], idx) => {
      const slice = (v / total) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, 78, start, start + slice);
      ctx.arc(size / 2, size / 2, 48, start + slice, start, true);
      ctx.closePath();
      ctx.fillStyle = colors[idx % colors.length];
      ctx.fill();
      start += slice;
    });

    ctx.fillStyle = '#17191c';
    ctx.font = 'bold 14px Plus Jakarta Sans, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${products.length} SKUs`, size / 2, size / 2 - 2);
    ctx.font = '11px Plus Jakarta Sans, sans-serif';
    ctx.fillStyle = '#7f858d';
    ctx.fillText('Stock Mix', size / 2, size / 2 + 14);

    if (legendEl) {
      legendEl.innerHTML = entries.map(([k, v], idx) => {
        const cat = state.categories.find((c) => c.id === k);
        const pct = Math.round((v / total) * 100);
        return `
          <div class="legend-row">
            <span class="legend-left"><span class="legend-dot" style="background:${colors[idx % colors.length]}"></span>${S.esc(cat ? cat.name : k)}</span>
            <strong>${pct}%</strong>
          </div>
        `;
      }).join('');
    }
  }

  /* ================== VIEWS ================== */
  function renderView() {
    const content = $('adminContent');
    if (activeView === 'dashboard') return renderDashboard(content);
    if (activeView === 'products') return renderProducts(content);
    if (activeView === 'pricing') return renderPricing(content);
    if (activeView === 'discounts') return renderDiscounts(content);
    if (activeView === 'inventory') return renderInventory(content);
    if (activeView === 'categories') return renderCategories(content);
    if (activeView === 'orders') return renderOrders(content);
    if (activeView === 'quotes') return renderQuotes(content);
    if (activeView === 'vendors') return renderVendors(content);
    if (activeView === 'users') return renderUsers(content);
    if (activeView === 'reviews') return renderReviews(content);
    if (activeView === 'settings') return renderSettings(content);
  }

  function renderDashboard(el) {
    setHeader(isVendor() ? 'Vendor Dashboard' : 'Dashboard Overview', 'Real-time store revenue, inventory health, and pending tasks');
    const prods = visibleProducts();
    const ords = visibleOrders();
    const revenue = ords.filter((o) => o.status !== 'cancelled').reduce((s, o) => s + Number(o.total || 0), 0);
    const activeOrders = ords.filter((o) => !['delivered', 'cancelled'].includes(o.status)).length;
    const lowStock = prods.filter((p) => p.stock <= (p.lowStockThreshold || 2));
    const stockVal = prods.reduce((s, p) => s + Number(p.costPrice || p.price * 0.65) * Number(p.stock || 0), 0);
    const aov = ords.length ? Math.round(revenue / ords.length) : 0;

    el.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">Total Revenue</div>
          <div class="kpi-value">${S.formatMoney(revenue)}</div>
          <div class="kpi-sub">↑ ${ords.length} total orders</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Active Orders</div>
          <div class="kpi-value">${activeOrders}</div>
          <div class="kpi-sub muted">Avg Order: ${S.formatMoney(aov)}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Inventory Valuation</div>
          <div class="kpi-value">${S.formatMoney(stockVal)}</div>
          <div class="kpi-sub ${lowStock.length ? 'warn' : ''}">${lowStock.length} low-stock alerts</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">${isVendor() ? 'My Products' : 'Vendors & Users'}</div>
          <div class="kpi-value">${isVendor() ? prods.length : `${state.vendors.length} / ${state.users.length}`}</div>
          <div class="kpi-sub muted">${isVendor() ? 'Active catalog SKUs' : `${state.quotes.filter((q) => q.status === 'new').length} open quotes`}</div>
        </div>
      </div>

      <div class="grid-2">
        <div class="panel">
          <div class="panel-head">
            <h3>Monthly Sales Revenue</h3>
            <span class="badge b-gold">Live Store Data</span>
          </div>
          <div class="panel-body">
            <canvas id="revChart" class="chart-canvas"></canvas>
          </div>
        </div>
        <div class="panel">
          <div class="panel-head">
            <h3>Inventory Mix by Space</h3>
          </div>
          <div class="panel-body">
            <canvas id="donutChart"></canvas>
            <div class="donut-legend" id="donutLegend"></div>
          </div>
        </div>
      </div>

      <div class="grid-2">
        <div class="panel">
          <div class="panel-head">
            <h3>Recent Orders</h3>
            <button type="button" class="btn btn-outline btn-sm" id="dashGoOrders">View All</button>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Order</th><th>Customer</th><th>Total</th><th>Status</th></tr></thead>
              <tbody>
                ${ords.slice(0, 5).map((o) => `
                  <tr>
                    <td><div class="cell-title">${S.esc(o.id)}</div><div class="cell-sub">${S.formatDate(o.createdAt)}</div></td>
                    <td>${S.esc(o.customerName)}</td>
                    <td><strong>${S.formatMoney(o.total)}</strong></td>
                    <td>${statusBadge(o.status)}</td>
                  </tr>
                `).join('') || '<tr><td colspan="4">No orders yet.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>

        <div class="panel">
          <div class="panel-head">
            <h3>Low Stock Alerts (${lowStock.length})</h3>
            <button type="button" class="btn btn-outline btn-sm" id="dashGoInv">Manage Stock</button>
          </div>
          <div class="panel-body" style="display:grid;gap:0.65rem;">
            ${lowStock.length ? lowStock.map((p) => `
              <div style="display:flex;align-items:center;justify-content:space-between;gap:0.6rem;padding:0.55rem;border:1px solid var(--border);border-radius:8px;">
                <div>
                  <div class="cell-title" style="font-size:0.84rem;">${S.esc(p.name)}</div>
                  <div class="cell-sub">${S.esc(p.sku)} • Threshold: ${p.lowStockThreshold || 2}</div>
                </div>
                <span class="badge ${p.stock === 0 ? 'b-red' : 'b-amber'}">${p.stock} left</span>
              </div>
            `).join('') : '<div style="color:var(--sage);font-weight:600;">All containers are comfortably stocked!</div>'}
          </div>
        </div>
      </div>

      ${isAdmin() ? `
        <div class="panel">
          <div class="panel-head"><h3>Recent Admin Activity</h3></div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Actor</th><th>Action</th><th>Area</th><th>Date</th></tr></thead>
              <tbody>
                ${(state.auditLog || []).slice(0, 6).map((l) => `
                  <tr>
                    <td><strong>${S.esc(l.actor)}</strong></td>
                    <td>${S.esc(l.action)}</td>
                    <td><span class="badge b-gray">${S.esc(l.category)}</span></td>
                    <td>${S.formatDate(l.timestamp)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      ` : ''}
    `;

    $('dashGoOrders').addEventListener('click', () => { activeView = 'orders'; renderNav(); renderView(); });
    $('dashGoInv').addEventListener('click', () => { activeView = 'inventory'; renderNav(); renderView(); });
    requestAnimationFrame(() => {
      drawRevenueChart($('revChart'), ords);
      drawCategoryDonut($('donutChart'), $('donutLegend'), prods);
    });
  }

  function statusBadge(st) {
    const map = {
      active: 'b-green', delivered: 'b-green', paid: 'b-green', approved: 'b-green', received: 'b-green', vip: 'b-gold',
      shipped: 'b-blue', manufacturing: 'b-blue', confirmed: 'b-blue', quoted: 'b-blue', ordered: 'b-blue',
      pending: 'b-amber', partial: 'b-amber', new: 'b-amber', draft: 'b-gray', paused: 'b-amber',
      cancelled: 'b-red', blocked: 'b-red', refunded: 'b-red', out_of_stock: 'b-red', hidden: 'b-gray'
    };
    return `<span class="badge ${map[st] || 'b-gray'}">${S.esc(st)}</span>`;
  }

  /* ================== PRODUCTS ================== */
  function renderProducts(el) {
    setHeader('Products Manager', 'Add, edit, duplicate, assign vendors, and customize container listings');
    const prods = visibleProducts();

    el.innerHTML = `
      <div class="panel">
        <div class="panel-head">
          <div class="toolbar">
            <input id="pSearch" class="input" placeholder="Search name, SKU..." />
            <select id="pCat" class="select">
              <option value="all">All Categories</option>
              ${state.categories.map((c) => `<option value="${S.esc(c.id)}">${S.esc(c.name)}</option>`).join('')}
            </select>
            <select id="pStatus" class="select">
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="draft">Draft</option>
            </select>
          </div>
          <div class="toolbar">
            <button type="button" class="btn btn-outline btn-sm" id="exportProdCsv">Export CSV</button>
            <button type="button" class="btn btn-accent btn-sm" id="addProdBtn">+ New Product</button>
          </div>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Product</th><th>Category</th><th>Vendor</th><th>Selling Price</th><th>Margin</th><th>Stock</th><th>Status</th><th>Actions</th></tr>
            </thead>
            <tbody id="prodTbody"></tbody>
          </table>
        </div>
      </div>
    `;

    const drawRows = () => {
      const q = $('pSearch').value.trim().toLowerCase();
      const cat = $('pCat').value;
      const st = $('pStatus').value;
      const filtered = prods.filter((p) => {
        if (cat !== 'all' && p.category !== cat) return false;
        if (st !== 'all' && p.status !== st) return false;
        if (q && !`${p.name} ${p.sku} ${p.material}`.toLowerCase().includes(q)) return false;
        return true;
      });

      $('prodTbody').innerHTML = filtered.map((p) => {
        const catObj = state.categories.find((c) => c.id === p.category);
        const vObj = state.vendors.find((v) => v.id === p.vendorId);
        const cost = Number(p.costPrice || 0);
        const margin = p.price > 0 ? Math.round(((p.price - cost) / p.price) * 100) : 0;
        return `
          <tr>
            <td>
              <div class="cell-product">
                <img src="${S.esc(p.image)}" alt="${S.esc(p.name)}" />
                <div>
                  <div class="cell-title">${S.esc(p.name)}</div>
                  <div class="cell-sub">${S.esc(p.sku)} • ${S.esc(p.size)}</div>
                </div>
              </div>
            </td>
            <td>${S.esc(catObj ? catObj.name : p.category)}</td>
            <td>${S.esc(vObj ? vObj.name : '—')}</td>
            <td>
              <strong>${S.formatMoney(p.price)}</strong>
              <div class="cell-sub" style="text-decoration:line-through;">${S.formatMoney(p.mrp)}</div>
            </td>
            <td><span class="badge ${margin >= 25 ? 'b-green' : 'b-amber'}">${margin}%</span></td>
            <td><strong>${p.stock}</strong></td>
            <td>${statusBadge(p.status)}</td>
            <td>
              <div style="display:flex;gap:0.35rem;">
                <button type="button" class="btn btn-outline btn-sm" data-edit-prod="${S.esc(p.id)}">Edit</button>
                <button type="button" class="btn btn-outline btn-sm" data-dup-prod="${S.esc(p.id)}" title="Duplicate">⧉</button>
                <button type="button" class="btn btn-danger btn-sm" data-del-prod="${S.esc(p.id)}">Del</button>
              </div>
            </td>
          </tr>
        `;
      }).join('') || '<tr><td colspan="8">No matching products.</td></tr>';

      $('prodTbody').querySelectorAll('[data-edit-prod]').forEach((b) => b.addEventListener('click', () => openProductEditor(b.dataset.editProd)));
      $('prodTbody').querySelectorAll('[data-dup-prod]').forEach((b) => b.addEventListener('click', () => {
        const src = state.products.find((x) => x.id === b.dataset.dupProd);
        if (!src) return;
        const copy = JSON.parse(JSON.stringify(src));
        copy.id = S.genId('prd');
        copy.sku = src.sku + '-COPY';
        copy.name = src.name + ' (Copy)';
        copy.status = 'draft';
        state.products.unshift(copy);
        persist(`Duplicated product ${src.name}`, 'products');
        toast('Product duplicated as draft', 'success');
        drawRows();
      }));
      $('prodTbody').querySelectorAll('[data-del-prod]').forEach((b) => b.addEventListener('click', () => {
        const target = state.products.find((x) => x.id === b.dataset.delProd);
        if (!target || !confirm(`Delete "${target.name}"?`)) return;
        state.products = state.products.filter((x) => x.id !== target.id);
        persist(`Deleted product ${target.name}`, 'products');
        toast('Product deleted');
        drawRows();
      }));
    };

    $('pSearch').addEventListener('input', drawRows);
    $('pCat').addEventListener('change', drawRows);
    $('pStatus').addEventListener('change', drawRows);
    $('addProdBtn').addEventListener('click', () => openProductEditor(null));
    $('exportProdCsv').addEventListener('click', () => {
      S.exportCSV(prods, [
        { key: 'sku', label: 'SKU' },
        { key: 'name', label: 'Name' },
        { key: 'category', label: 'Category' },
        { key: 'size', label: 'Size' },
        { key: 'mrp', label: 'MRP' },
        { key: 'price', label: 'Price' },
        { key: 'costPrice', label: 'CostPrice' },
        { key: 'stock', label: 'Stock' },
        { key: 'status', label: 'Status' }
      ], 'moducraft-products.csv');
      toast('Products CSV exported', 'success');
    });

    drawRows();
  }

  function openProductEditor(productId) {
    const existing = productId ? state.products.find((p) => p.id === productId) : null;
    const p = existing || {
      id: '',
      sku: 'MC-' + Math.floor(100 + Math.random() * 899),
      name: '',
      category: 'home',
      vendorId: isVendor() ? session.vendorId : (state.vendors[0] ? state.vendors[0].id : ''),
      size: '20 ft',
      dimensions: '20 × 8 × 8.6 ft',
      material: 'Insulated Corten Steel',
      mrp: 390000,
      price: 335000,
      costPrice: 220000,
      stock: 5,
      lowStockThreshold: 2,
      status: 'active',
      featured: false,
      badge: 'New',
      rating: 4.8,
      reviewsCount: 0,
      leadTime: '14–18 days',
      warranty: '10 Years Structural',
      image: PRESET_IMAGES[1],
      colors: [{ name: 'Matte Charcoal', hex: '#282c30' }, { name: 'Sage Matte', hex: '#7a8f7c' }],
      addons: [{ id: 'ad-ac', name: 'Split Inverter AC (1.5T)', price: 32000 }],
      description: '',
      highlights: ['Weatherproof insulated shell', 'Pre-wired LED lighting']
    };

    const colorsText = (p.colors || []).map((c) => `${c.name}|${c.hex}`).join('\n');
    const addonsText = (p.addons || []).map((a) => `${a.name}|${a.price}`).join('\n');
    const highlightsText = (p.highlights || []).join('\n');

    const body = `
      <form id="prodForm" style="display:grid;gap:0.9rem;">
        <div class="form-grid">
          <div class="field"><label>Product Name *</label><input id="pfName" class="input" required value="${S.esc(p.name)}" /></div>
          <div class="field"><label>SKU *</label><input id="pfSku" class="input" required value="${S.esc(p.sku)}" /></div>
        </div>
        <div class="form-grid-3">
          <div class="field">
            <label>Category</label>
            <select id="pfCat" class="select">
              ${state.categories.map((c) => `<option value="${S.esc(c.id)}" ${p.category === c.id ? 'selected' : ''}>${S.esc(c.name)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label>Vendor</label>
            <select id="pfVendor" class="select" ${isVendor() ? 'disabled' : ''}>
              ${state.vendors.map((v) => `<option value="${S.esc(v.id)}" ${p.vendorId === v.id ? 'selected' : ''}>${S.esc(v.name)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label>Status</label>
            <select id="pfStatus" class="select">
              <option value="active" ${p.status === 'active' ? 'selected' : ''}>Active (Visible)</option>
              <option value="draft" ${p.status === 'draft' ? 'selected' : ''}>Draft (Hidden)</option>
            </select>
          </div>
        </div>
        <div class="form-grid-3">
          <div class="field"><label>MRP (Strikethrough)</label><input id="pfMrp" type="number" class="input" min="0" value="${p.mrp}" /></div>
          <div class="field"><label>Selling Price *</label><input id="pfPrice" type="number" class="input" required min="0" value="${p.price}" /></div>
          <div class="field"><label>Vendor Cost Price</label><input id="pfCost" type="number" class="input" min="0" value="${p.costPrice || 0}" /></div>
        </div>
        <div id="pfMarginPreview" style="font-size:0.78rem;color:var(--sage);font-weight:600;"></div>
        <div class="form-grid-3">
          <div class="field"><label>Stock Qty</label><input id="pfStock" type="number" class="input" min="0" value="${p.stock}" /></div>
          <div class="field"><label>Low Stock Alert</label><input id="pfThresh" type="number" class="input" min="0" value="${p.lowStockThreshold || 2}" /></div>
          <div class="field"><label>Badge Label</label><input id="pfBadge" class="input" placeholder="Bestseller / New" value="${S.esc(p.badge || '')}" /></div>
        </div>
        <div class="form-grid-3">
          <div class="field"><label>Size</label><input id="pfSize" class="input" value="${S.esc(p.size)}" /></div>
          <div class="field"><label>Dimensions</label><input id="pfDim" class="input" value="${S.esc(p.dimensions)}" /></div>
          <div class="field"><label>Material</label><input id="pfMat" class="input" value="${S.esc(p.material)}" /></div>
        </div>
        <div class="form-grid">
          <div class="field"><label>Lead Time</label><input id="pfLead" class="input" value="${S.esc(p.leadTime || '')}" /></div>
          <div class="field"><label>Warranty</label><input id="pfWar" class="input" value="${S.esc(p.warranty || '')}" /></div>
        </div>
        <div class="field">
          <label>Image URL or Choose Preset / Upload Local File</label>
          <div style="display:flex;gap:0.5rem;">
            <input id="pfImg" class="input" style="flex:1;" value="${S.esc(p.image)}" />
            <label class="btn btn-outline btn-sm" style="cursor:pointer;">Upload <input id="pfImgFile" type="file" accept="image/*" hidden /></label>
          </div>
          <div class="img-picker" id="presetPicker">
            ${PRESET_IMAGES.map((src) => `<button type="button" class="img-thumb ${p.image === src ? 'active' : ''}" data-preset="${src}"><img src="${src}" alt="preset" /></button>`).join('')}
          </div>
        </div>
        <div class="field"><label>Description</label><textarea id="pfDesc" class="textarea">${S.esc(p.description)}</textarea></div>
        <div class="form-grid-3">
          <div class="field"><label>Colors (Name|#hex per line)</label><textarea id="pfColors" class="textarea">${S.esc(colorsText)}</textarea></div>
          <div class="field"><label>Add-ons (Name|price per line)</label><textarea id="pfAddons" class="textarea">${S.esc(addonsText)}</textarea></div>
          <div class="field"><label>Highlights (one per line)</label><textarea id="pfHigh" class="textarea">${S.esc(highlightsText)}</textarea></div>
        </div>
        <label style="display:flex;align-items:center;gap:0.5rem;font-size:0.84rem;font-weight:600;">
          <input type="checkbox" id="pfFeat" ${p.featured ? 'checked' : ''} /> Feature on Storefront Top Sort
        </label>
      </form>
    `;

    const foot = `
      <button type="button" class="btn btn-outline" id="pfCancel">Cancel</button>
      <button type="button" class="btn btn-accent" id="pfSave">${existing ? 'Save Changes' : 'Create Product'}</button>
    `;

    openModal(existing ? `Edit: ${existing.name}` : 'Add New Decoration Container', body, foot);

    const updateMargin = () => {
      const price = Number($('pfPrice').value || 0);
      const cost = Number($('pfCost').value || 0);
      const mrp = Number($('pfMrp').value || 0);
      const profit = price - cost;
      const mPct = price > 0 ? Math.round((profit / price) * 100) : 0;
      const dPct = mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;
      $('pfMarginPreview').textContent = `Estimated Profit: ${S.formatMoney(profit)} (${mPct}% margin) • Customer Discount vs MRP: ${dPct}%`;
    };
    ['pfMrp', 'pfPrice', 'pfCost'].forEach((id) => $(id).addEventListener('input', updateMargin));
    updateMargin();

    $('presetPicker').querySelectorAll('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        $('pfImg').value = btn.dataset.preset;
        $('presetPicker').querySelectorAll('.img-thumb').forEach((t) => t.classList.remove('active'));
        btn.classList.add('active');
      });
    });

    $('pfImgFile').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const maxW = 900;
          const scale = Math.min(1, maxW / img.width);
          canvas.width = img.width * scale;
          canvas.height = img.height * scale;
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          $('pfImg').value = canvas.toDataURL('image/jpeg', 0.78);
          toast('Image loaded & optimized for local store', 'success');
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });

    $('pfCancel').addEventListener('click', closeModal);
    $('pfSave').addEventListener('click', () => {
      const name = $('pfName').value.trim();
      const sku = $('pfSku').value.trim();
      if (!name || !sku) return toast('Name and SKU are required.', 'error');

      const colors = $('pfColors').value.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
        const [n, hex] = l.split('|');
        return { name: (n || 'Finish').trim(), hex: (hex || '#333333').trim() };
      });
      const addons = $('pfAddons').value.split('\n').map((l) => l.trim()).filter(Boolean).map((l, idx) => {
        const [n, pr] = l.split('|');
        return { id: 'ad-' + Date.now() + '-' + idx, name: (n || 'Upgrade').trim(), price: Math.max(0, Number(pr || 0)) };
      });
      const highlights = $('pfHigh').value.split('\n').map((l) => l.trim()).filter(Boolean);

      const payload = {
        id: existing ? existing.id : S.genId('prd'),
        sku,
        name,
        category: $('pfCat').value,
        vendorId: isVendor() ? session.vendorId : $('pfVendor').value,
        size: $('pfSize').value.trim() || '20 ft',
        dimensions: $('pfDim').value.trim(),
        material: $('pfMat').value.trim(),
        mrp: Math.max(0, Number($('pfMrp').value || 0)),
        price: Math.max(0, Number($('pfPrice').value || 0)),
        costPrice: Math.max(0, Number($('pfCost').value || 0)),
        stock: Math.max(0, Number($('pfStock').value || 0)),
        lowStockThreshold: Math.max(0, Number($('pfThresh').value || 2)),
        status: $('pfStatus').value,
        featured: $('pfFeat').checked,
        badge: $('pfBadge').value.trim(),
        rating: existing ? existing.rating : 4.8,
        reviewsCount: existing ? existing.reviewsCount : 0,
        leadTime: $('pfLead').value.trim(),
        warranty: $('pfWar').value.trim(),
        image: $('pfImg').value.trim() || PRESET_IMAGES[0],
        colors,
        addons,
        description: $('pfDesc').value.trim(),
        highlights
      };

      if (existing) {
        const idx = state.products.findIndex((x) => x.id === existing.id);
        state.products[idx] = payload;
        persist(`Updated product "${name}" (${S.formatMoney(payload.price)})`, 'products');
        toast('Product updated', 'success');
      } else {
        state.products.unshift(payload);
        persist(`Added new product "${name}"`, 'products');
        toast('Product added to storefront!', 'success');
      }
      closeModal();
      renderView();
    });
  }

  /* ================== PRICING & BULK EDITOR ================== */
  function renderPricing(el) {
    setHeader('Pricing & Profit Margins', 'Edit store prices inline or apply bulk percentage/fixed adjustments');

    el.innerHTML = `
      <div class="panel">
        <div class="panel-head">
          <h3>Bulk Price Adjuster</h3>
          <span class="badge b-gold">Live Storefront Sync</span>
        </div>
        <div class="panel-body">
          <div class="toolbar">
            <select id="bpScope" class="select">
              <option value="all">All Products</option>
              ${state.categories.map((c) => `<option value="cat:${S.esc(c.id)}">Category: ${S.esc(c.name)}</option>`).join('')}
              ${state.vendors.map((v) => `<option value="vnd:${S.esc(v.id)}">Vendor: ${S.esc(v.name)}</option>`).join('')}
            </select>
            <select id="bpType" class="select">
              <option value="pct">Adjust by %</option>
              <option value="flat">Adjust by Flat Amount</option>
            </select>
            <input id="bpValue" type="number" class="input" placeholder="e.g. 10 or -5" style="width:140px;" />
            <button type="button" class="btn btn-accent" id="applyBulkBtn">Apply to Selling Prices</button>
          </div>
          <div style="font-size:0.76rem;color:var(--ink-muted);margin-top:0.5rem;">
            Example: enter <code>-5</code> with <em>Adjust by %</em> to reduce selected prices by 5%, or <code>10000</code> to increase by flat amount.
          </div>
        </div>
      </div>

      <div class="panel">
        <div class="panel-head">
          <h3>Inline Price Sheet (${state.products.length} items)</h3>
          <button type="button" class="btn btn-primary btn-sm" id="saveAllPricesBtn">Save All Changes</button>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Product</th><th>MRP</th><th>Selling Price</th><th>Cost Price</th><th>Effective Price</th><th>Profit Margin</th></tr>
            </thead>
            <tbody>
              ${state.products.map((p) => {
                const eff = S.getEffectivePrice(p, state);
                const profit = eff.finalPrice - Number(p.costPrice || 0);
                const mPct = eff.finalPrice > 0 ? Math.round((profit / eff.finalPrice) * 100) : 0;
                return `
                  <tr data-price-row="${S.esc(p.id)}">
                    <td><div class="cell-title">${S.esc(p.name)}</div><div class="cell-sub">${S.esc(p.sku)} • ${S.esc(p.category)}</div></td>
                    <td><input type="number" class="inline-num" data-f="mrp" value="${p.mrp}" min="0" /></td>
                    <td><input type="number" class="inline-num" data-f="price" value="${p.price}" min="0" /></td>
                    <td><input type="number" class="inline-num" data-f="costPrice" value="${p.costPrice || 0}" min="0" /></td>
                    <td><strong>${S.formatMoney(eff.finalPrice)}</strong>${eff.appliedDisc > 0 ? `<div class="cell-sub">-${eff.appliedDisc}% sale</div>` : ''}</td>
                    <td><span class="badge ${mPct >= 25 ? 'b-green' : mPct >= 10 ? 'b-amber' : 'b-red'}">${mPct}% (${S.formatMoney(profit)})</span></td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    $('applyBulkBtn').addEventListener('click', () => {
      const val = Number($('bpValue').value);
      if (!val || Number.isNaN(val)) return toast('Enter a non-zero number.', 'error');
      const scope = $('bpScope').value;
      const type = $('bpType').value;
      let count = 0;
      state.products.forEach((p) => {
        const match = scope === 'all'
          || (scope.startsWith('cat:') && p.category === scope.slice(4))
          || (scope.startsWith('vnd:') && p.vendorId === scope.slice(4));
        if (!match) return;
        const next = type === 'pct'
          ? Math.round(p.price * (1 + val / 100))
          : Math.round(p.price + val);
        p.price = Math.max(100, next);
        count++;
      });
      persist(`Bulk adjusted ${count} product prices (${val}${type === 'pct' ? '%' : ' flat'})`, 'pricing');
      toast(`Updated prices for ${count} products`, 'success');
      renderView();
    });

    $('saveAllPricesBtn').addEventListener('click', () => {
      document.querySelectorAll('[data-price-row]').forEach((tr) => {
        const p = state.products.find((x) => x.id === tr.dataset.priceRow);
        if (!p) return;
        p.mrp = Math.max(0, Number(tr.querySelector('[data-f="mrp"]').value || 0));
        p.price = Math.max(0, Number(tr.querySelector('[data-f="price"]').value || 0));
        p.costPrice = Math.max(0, Number(tr.querySelector('[data-f="costPrice"]').value || 0));
      });
      persist('Updated inline price & margin sheet', 'pricing');
      toast('All prices saved & live on storefront!', 'success');
      renderView();
    });
  }

  /* ================== DISCOUNTS & COUPONS ================== */
  function renderDiscounts(el) {
    setHeader('Discounts & Coupons', 'Run global sales, per-category markdowns, and promo codes');

    el.innerHTML = `
      <div class="grid-equal">
        <div class="panel">
          <div class="panel-head"><h3>Storewide Flash Sale</h3></div>
          <div class="panel-body">
            <p style="font-size:0.84rem;color:var(--ink-soft);margin-top:0;">Automatically applies on top of every product (uses the higher of global sale or category discount).</p>
            <div style="display:flex;align-items:center;gap:0.85rem;">
              <input id="globalDiscRange" type="range" min="0" max="40" step="1" value="${state.settings.globalDiscountPercent || 0}" style="flex:1;" />
              <strong id="globalDiscVal" style="font-size:1.25rem;min-width:52px;text-align:right;">${state.settings.globalDiscountPercent || 0}%</strong>
              <button type="button" class="btn btn-accent btn-sm" id="saveGlobalDisc">Apply</button>
            </div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-head"><h3>Category Discounts</h3></div>
          <div class="panel-body" style="display:grid;gap:0.55rem;">
            ${state.categories.map((c) => `
              <div style="display:flex;align-items:center;justify-content:space-between;gap:0.6rem;">
                <strong>${S.esc(c.name)}</strong>
                <div style="display:flex;align-items:center;gap:0.4rem;">
                  <input type="number" class="inline-num" style="width:76px;" min="0" max="60" value="${c.discountPercent || 0}" data-cat-disc="${S.esc(c.id)}" />
                  <span>%</span>
                </div>
              </div>
            `).join('')}
            <button type="button" class="btn btn-primary btn-sm" id="saveCatDiscBtn" style="justify-self:end;margin-top:0.35rem;">Save Category Sales</button>
          </div>
        </div>
      </div>

      <div class="panel">
        <div class="panel-head">
          <h3>Promo Coupons (${state.coupons.length})</h3>
          <button type="button" class="btn btn-accent btn-sm" id="addCouponBtn">+ Create Coupon</button>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Code</th><th>Offer</th><th>Scope</th><th>Min Order</th><th>Usage</th><th>Expires</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              ${state.coupons.map((c) => {
                const pct = c.usageLimit > 0 ? Math.min(100, Math.round((c.usedCount / c.usageLimit) * 100)) : 0;
                return `
                  <tr>
                    <td><strong><code>${S.esc(c.code)}</code></strong><div class="cell-sub">${S.esc(c.description || '')}</div></td>
                    <td>${c.type === 'percent' ? `${c.value}% Off` : `${S.formatMoney(c.value)} Off`}${c.maxDiscount ? `<div class="cell-sub">Max ${S.formatMoney(c.maxDiscount)}</div>` : ''}</td>
                    <td><span class="badge b-gold">${S.esc(c.categoryScope || 'all')}</span></td>
                    <td>${S.formatMoney(c.minOrder || 0)}</td>
                    <td>
                      <div style="font-size:0.74rem;margin-bottom:0.2rem;">${c.usedCount} / ${c.usageLimit || '∞'}</div>
                      <div class="progress"><span style="width:${pct}%"></span></div>
                    </td>
                    <td>${S.formatDate(c.expiresAt)}</td>
                    <td>${c.active ? '<span class="badge b-green">Active</span>' : '<span class="badge b-gray">Paused</span>'}</td>
                    <td>
                      <div style="display:flex;gap:0.35rem;">
                        <button type="button" class="btn btn-outline btn-sm" data-toggle-cpn="${S.esc(c.id)}">${c.active ? 'Pause' : 'Enable'}</button>
                        <button type="button" class="btn btn-danger btn-sm" data-del-cpn="${S.esc(c.id)}">Del</button>
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    $('globalDiscRange').addEventListener('input', (e) => { $('globalDiscVal').textContent = e.target.value + '%'; });
    $('saveGlobalDisc').addEventListener('click', () => {
      state.settings.globalDiscountPercent = Number($('globalDiscRange').value);
      persist(`Set storewide sale discount to ${state.settings.globalDiscountPercent}%`, 'discounts');
      toast('Storewide discount updated!', 'success');
    });
    $('saveCatDiscBtn').addEventListener('click', () => {
      document.querySelectorAll('[data-cat-disc]').forEach((inp) => {
        const cat = state.categories.find((c) => c.id === inp.dataset.catDisc);
        if (cat) cat.discountPercent = Math.max(0, Math.min(60, Number(inp.value || 0)));
      });
      persist('Updated category sale discounts', 'discounts');
      toast('Category discounts saved!', 'success');
    });
    $('addCouponBtn').addEventListener('click', openCouponModal);
    el.querySelectorAll('[data-toggle-cpn]').forEach((b) => b.addEventListener('click', () => {
      const c = state.coupons.find((x) => x.id === b.dataset.toggleCpn);
      if (!c) return;
      c.active = !c.active;
      persist(`${c.active ? 'Activated' : 'Paused'} coupon ${c.code}`, 'discounts');
      renderView();
    }));
    el.querySelectorAll('[data-del-cpn]').forEach((b) => b.addEventListener('click', () => {
      const c = state.coupons.find((x) => x.id === b.dataset.delCpn);
      if (!c || !confirm(`Delete coupon ${c.code}?`)) return;
      state.coupons = state.coupons.filter((x) => x.id !== c.id);
      persist(`Deleted coupon ${c.code}`, 'discounts');
      renderView();
    }));
  }

  function openCouponModal() {
    const expDefault = new Date(Date.now() + 45 * 86400000).toISOString().slice(0, 10);
    openModal('Create Promo Coupon', `
      <form id="cpnForm" style="display:grid;gap:0.85rem;">
        <div class="form-grid">
          <div class="field"><label>Coupon Code *</label><input id="cpCode" class="input" required placeholder="DIWALI20" style="text-transform:uppercase;" /></div>
          <div class="field">
            <label>Category Scope</label>
            <select id="cpScope" class="select">
              <option value="all">All Categories</option>
              ${state.categories.map((c) => `<option value="${S.esc(c.id)}">${S.esc(c.name)}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="field"><label>Description</label><input id="cpDesc" class="input" placeholder="Festive 20% off containers" /></div>
        <div class="form-grid-3">
          <div class="field"><label>Type</label><select id="cpType" class="select"><option value="percent">Percent (%)</option><option value="fixed">Fixed Amount</option></select></div>
          <div class="field"><label>Value *</label><input id="cpVal" type="number" class="input" required min="1" value="10" /></div>
          <div class="field"><label>Max Discount Cap</label><input id="cpMax" type="number" class="input" min="0" value="50000" /></div>
        </div>
        <div class="form-grid-3">
          <div class="field"><label>Min Order</label><input id="cpMin" type="number" class="input" min="0" value="50000" /></div>
          <div class="field"><label>Usage Limit</label><input id="cpLim" type="number" class="input" min="0" value="100" /></div>
          <div class="field"><label>Expiry Date</label><input id="cpExp" type="date" class="input" value="${expDefault}" /></div>
        </div>
      </form>
    `, `<button type="button" class="btn btn-outline" id="cpCancel">Cancel</button><button type="button" class="btn btn-accent" id="cpSave">Create Coupon</button>`, true);

    $('cpCancel').addEventListener('click', closeModal);
    $('cpSave').addEventListener('click', () => {
      const code = $('cpCode').value.trim().toUpperCase();
      if (!code) return toast('Enter a coupon code.', 'error');
      if (state.coupons.some((c) => c.code.toUpperCase() === code)) return toast('Coupon code already exists.', 'error');
      state.coupons.unshift({
        id: S.genId('cpn'),
        code,
        description: $('cpDesc').value.trim(),
        type: $('cpType').value,
        value: Number($('cpVal').value || 0),
        maxDiscount: Number($('cpMax').value || 0),
        minOrder: Number($('cpMin').value || 0),
        usageLimit: Number($('cpLim').value || 0),
        usedCount: 0,
        categoryScope: $('cpScope').value,
        expiresAt: $('cpExp').value,
        active: true
      });
      persist(`Created coupon ${code}`, 'discounts');
      closeModal();
      toast(`Coupon ${code} created!`, 'success');
      renderView();
    });
  }

  /* ================== INVENTORY ================== */
  function renderInventory(el) {
    setHeader('Inventory & Stock Control', 'Quick stock adjustments, low-stock threshold alerts, and restock PO triggers');
    const prods = visibleProducts();

    el.innerHTML = `
      <div class="panel">
        <div class="panel-head">
          <h3>Stock Levels (${prods.length} SKUs)</h3>
          <span class="badge b-amber">${prods.filter((p) => p.stock <= (p.lowStockThreshold || 2)).length} Need Restock</span>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Product</th><th>SKU</th><th>Current Stock</th><th>Alert Threshold</th><th>Health</th><th>Quick Adjust</th></tr></thead>
            <tbody>
              ${prods.map((p) => {
                const low = p.stock <= (p.lowStockThreshold || 2);
                return `
                  <tr>
                    <td><div class="cell-title">${S.esc(p.name)}</div><div class="cell-sub">${S.esc(p.size)}</div></td>
                    <td>${S.esc(p.sku)}</td>
                    <td><strong style="font-size:1rem;">${p.stock}</strong></td>
                    <td>${p.lowStockThreshold || 2}</td>
                    <td><span class="badge ${p.stock === 0 ? 'b-red' : low ? 'b-amber' : 'b-green'}">${p.stock === 0 ? 'Out of Stock' : low ? 'Low Stock' : 'Healthy'}</span></td>
                    <td>
                      <div style="display:flex;gap:0.35rem;align-items:center;">
                        <button type="button" class="btn btn-outline btn-sm" data-stk="${S.esc(p.id)}|-1">−1</button>
                        <button type="button" class="btn btn-outline btn-sm" data-stk="${S.esc(p.id)}|+1">+1</button>
                        <button type="button" class="btn btn-sage btn-sm" data-stk="${S.esc(p.id)}|+5">+5</button>
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    el.querySelectorAll('[data-stk]').forEach((b) => b.addEventListener('click', () => {
      const [id, delta] = b.dataset.stk.split('|');
      const p = state.products.find((x) => x.id === id);
      if (!p) return;
      p.stock = Math.max(0, Number(p.stock) + Number(delta));
      persist(`Adjusted stock for ${p.sku} to ${p.stock}`, 'inventory');
      renderView();
    }));
  }

  /* ================== CATEGORIES ================== */
  function renderCategories(el) {
    setHeader('Categories Manager', 'Organize storefront space sections and promotional banners');
    el.innerHTML = `
      <div class="panel">
        <div class="panel-head">
          <h3>Store Categories</h3>
          <button type="button" class="btn btn-accent btn-sm" id="addCatBtn">+ Add Category</button>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Category</th><th>Products</th><th>Sale %</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              ${state.categories.map((c) => {
                const count = state.products.filter((p) => p.category === c.id).length;
                return `
                  <tr>
                    <td>
                      <div class="cell-product">
                        <img src="${S.esc(c.image)}" alt="${S.esc(c.name)}" />
                        <div><div class="cell-title">${S.esc(c.name)}</div><div class="cell-sub">${S.esc(c.description)}</div></div>
                      </div>
                    </td>
                    <td>${count}</td>
                    <td>${c.discountPercent || 0}%</td>
                    <td>${c.active !== false ? '<span class="badge b-green">Visible</span>' : '<span class="badge b-gray">Hidden</span>'}</td>
                    <td>
                      <div style="display:flex;gap:0.35rem;">
                        <button type="button" class="btn btn-outline btn-sm" data-edit-cat="${S.esc(c.id)}">Edit</button>
                        <button type="button" class="btn btn-danger btn-sm" data-del-cat="${S.esc(c.id)}">Del</button>
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    $('addCatBtn').addEventListener('click', () => openCategoryModal(null));
    el.querySelectorAll('[data-edit-cat]').forEach((b) => b.addEventListener('click', () => openCategoryModal(b.dataset.editCat)));
    el.querySelectorAll('[data-del-cat]').forEach((b) => b.addEventListener('click', () => {
      const cat = state.categories.find((c) => c.id === b.dataset.delCat);
      if (!cat || !confirm(`Delete category "${cat.name}"?`)) return;
      state.categories = state.categories.filter((c) => c.id !== cat.id);
      persist(`Deleted category ${cat.name}`, 'categories');
      renderView();
    }));
  }

  function openCategoryModal(id) {
    const existing = id ? state.categories.find((c) => c.id === id) : null;
    const c = existing || { id: '', name: '', description: '', image: PRESET_IMAGES[0], discountPercent: 0, active: true };
    openModal(existing ? 'Edit Category' : 'Add Category', `
      <form style="display:grid;gap:0.85rem;">
        <div class="form-grid">
          <div class="field"><label>Name *</label><input id="ctName" class="input" required value="${S.esc(c.name)}" /></div>
          <div class="field"><label>Sale Discount %</label><input id="ctDisc" type="number" class="input" min="0" max="60" value="${c.discountPercent || 0}" /></div>
        </div>
        <div class="field"><label>Description</label><textarea id="ctDesc" class="textarea">${S.esc(c.description)}</textarea></div>
        <div class="field"><label>Cover Image Path/URL</label><input id="ctImg" class="input" value="${S.esc(c.image)}" /></div>
        <label style="display:flex;align-items:center;gap:0.5rem;"><input type="checkbox" id="ctAct" ${c.active !== false ? 'checked' : ''} /> Visible on Storefront</label>
      </form>
    `, `<button type="button" class="btn btn-outline" id="ctCancel">Cancel</button><button type="button" class="btn btn-accent" id="ctSave">Save</button>`, true);

    $('ctCancel').addEventListener('click', closeModal);
    $('ctSave').addEventListener('click', () => {
      const name = $('ctName').value.trim();
      if (!name) return toast('Name is required.', 'error');
      const obj = {
        id: existing ? existing.id : name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        slug: existing ? existing.slug : name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        name,
        description: $('ctDesc').value.trim(),
        image: $('ctImg').value.trim() || PRESET_IMAGES[0],
        discountPercent: Math.max(0, Math.min(60, Number($('ctDisc').value || 0))),
        active: $('ctAct').checked
      };
      if (existing) {
        state.categories[state.categories.findIndex((x) => x.id === existing.id)] = obj;
      } else {
        state.categories.push(obj);
      }
      persist(`Saved category ${name}`, 'categories');
      closeModal();
      renderView();
    });
  }

  /* ================== ORDERS ================== */
  function renderOrders(el) {
    setHeader('Orders & Invoices', 'Manage order fulfillment stages, payment tracking, and printable GST invoices');
    const ords = visibleOrders();

    el.innerHTML = `
      <div class="panel">
        <div class="panel-head">
          <div class="toolbar">
            <input id="oSearch" class="input" placeholder="Search Order ID, customer..." />
            <select id="oStatus" class="select">
              <option value="all">All Status</option>
              <option value="pending">Pending</option>
              <option value="confirmed">Confirmed</option>
              <option value="manufacturing">Manufacturing</option>
              <option value="shipped">Shipped</option>
              <option value="delivered">Delivered</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
          <button type="button" class="btn btn-outline btn-sm" id="exportOrdCsv">Export CSV</button>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Order ID</th><th>Customer</th><th>Items</th><th>Total</th><th>Payment</th><th>Fulfillment</th><th>Invoice</th></tr></thead>
            <tbody id="ordTbody"></tbody>
          </table>
        </div>
      </div>
    `;

    const draw = () => {
      const q = $('oSearch').value.trim().toLowerCase();
      const st = $('oStatus').value;
      const list = ords.filter((o) => {
        if (st !== 'all' && o.status !== st) return false;
        if (q && !`${o.id} ${o.customerName} ${o.customerEmail}`.toLowerCase().includes(q)) return false;
        return true;
      });
      $('ordTbody').innerHTML = list.map((o) => `
        <tr>
          <td><div class="cell-title">${S.esc(o.id)}</div><div class="cell-sub">${S.formatDate(o.createdAt)}</div></td>
          <td><div><strong>${S.esc(o.customerName)}</strong></div><div class="cell-sub">${S.esc(o.customerPhone || o.customerEmail)}</div></td>
          <td>${o.items.map((i) => `${i.qty}× ${S.esc(i.name)}`).join('<br/>')}</td>
          <td><strong>${S.formatMoney(o.total)}</strong>${o.couponCode ? `<div class="cell-sub">${S.esc(o.couponCode)}</div>` : ''}</td>
          <td>
            <select class="select" style="height:30px;font-size:0.75rem;" data-pay-st="${S.esc(o.id)}">
              ${['pending', 'partial', 'paid', 'refunded'].map((s) => `<option value="${s}" ${o.paymentStatus === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </td>
          <td>
            <select class="select" style="height:30px;font-size:0.75rem;" data-ord-st="${S.esc(o.id)}">
              ${['pending', 'confirmed', 'manufacturing', 'shipped', 'delivered', 'cancelled'].map((s) => `<option value="${s}" ${o.status === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </td>
          <td><button type="button" class="btn btn-outline btn-sm" data-inv="${S.esc(o.id)}">View / Print</button></td>
        </tr>
      `).join('') || '<tr><td colspan="7">No orders found.</td></tr>';

      $('ordTbody').querySelectorAll('[data-ord-st]').forEach((sel) => sel.addEventListener('change', () => {
        const o = state.orders.find((x) => x.id === sel.dataset.ordSt);
        if (!o) return;
        o.status = sel.value;
        persist(`Updated ${o.id} status to ${o.status}`, 'orders');
        toast(`Order ${o.id} → ${o.status}`, 'success');
      }));
      $('ordTbody').querySelectorAll('[data-pay-st]').forEach((sel) => sel.addEventListener('change', () => {
        const o = state.orders.find((x) => x.id === sel.dataset.paySt);
        if (!o) return;
        o.paymentStatus = sel.value;
        persist(`Updated ${o.id} payment status to ${o.paymentStatus}`, 'orders');
        toast(`Payment → ${o.paymentStatus}`, 'success');
      }));
      $('ordTbody').querySelectorAll('[data-inv]').forEach((b) => b.addEventListener('click', () => openInvoiceModal(b.dataset.inv)));
    };

    $('oSearch').addEventListener('input', draw);
    $('oStatus').addEventListener('change', draw);
    $('exportOrdCsv').addEventListener('click', () => {
      S.exportCSV(ords, [
        { key: 'id', label: 'OrderID' },
        { key: 'customerName', label: 'Customer' },
        { key: 'customerEmail', label: 'Email' },
        { key: 'total', label: 'Total' },
        { key: 'paymentStatus', label: 'Payment' },
        { key: 'status', label: 'Status' },
        { key: 'createdAt', label: 'Date' }
      ], 'moducraft-orders.csv');
      toast('Orders CSV exported', 'success');
    });
    draw();
  }

  function openInvoiceModal(orderId) {
    const o = state.orders.find((x) => x.id === orderId);
    if (!o) return;
    const cfg = state.settings;
    openModal(`Invoice — ${o.id}`, `
      <div class="invoice-box">
        <div class="invoice-top">
          <div>
            <h2 style="font-family:var(--font-display);margin:0;">${S.esc(cfg.storeName)}</h2>
            <div style="font-size:0.78rem;color:var(--ink-muted);">${S.esc(cfg.address)}<br/>${S.esc(cfg.contactEmail)} • ${S.esc(cfg.contactPhone)}</div>
          </div>
          <div style="text-align:right;">
            <strong>TAX INVOICE</strong>
            <div style="font-size:0.82rem;">${S.esc(o.id)}<br/>${S.formatDate(o.createdAt)}</div>
            <div style="margin-top:0.25rem;">${statusBadge(o.paymentStatus)}</div>
          </div>
        </div>
        <div style="margin-bottom:1rem;font-size:0.84rem;">
          <strong>Billed To:</strong> ${S.esc(o.customerName)} (${S.esc(o.customerPhone || o.customerEmail)})<br/>
          <strong>Delivery Site:</strong> ${S.esc(o.shippingAddress)}
        </div>
        <table>
          <thead><tr><th>Item</th><th>Finish / Add-ons</th><th>Qty</th><th style="text-align:right;">Amount</th></tr></thead>
          <tbody>
            ${o.items.map((it) => `
              <tr>
                <td>${S.esc(it.name)}</td>
                <td>${S.esc(it.color)}${it.addons && it.addons.length ? `<br/><small>+ ${S.esc(it.addons.join(', '))}</small>` : ''}</td>
                <td>${it.qty}</td>
                <td style="text-align:right;">${S.formatMoney(it.unitPrice * it.qty)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        <div style="margin-top:1rem;max-width:280px;margin-left:auto;font-size:0.86rem;">
          <div style="display:flex;justify-content:space-between;margin-bottom:0.25rem;"><span>Subtotal</span><span>${S.formatMoney(o.subtotal)}</span></div>
          ${o.discount ? `<div style="display:flex;justify-content:space-between;margin-bottom:0.25rem;color:var(--sage);"><span>Discount (${S.esc(o.couponCode)})</span><span>−${S.formatMoney(o.discount)}</span></div>` : ''}
          <div style="display:flex;justify-content:space-between;margin-bottom:0.25rem;"><span>Tax / GST</span><span>${S.formatMoney(o.tax)}</span></div>
          <div style="display:flex;justify-content:space-between;margin-bottom:0.25rem;"><span>Shipping</span><span>${o.shipping ? S.formatMoney(o.shipping) : 'Free'}</span></div>
          <div style="display:flex;justify-content:space-between;border-top:2px solid var(--ink);padding-top:0.45rem;font-weight:700;font-size:1rem;"><span>Total</span><span>${S.formatMoney(o.total)}</span></div>
        </div>
      </div>
    `, `<button type="button" class="btn btn-outline" id="invClose">Close</button><button type="button" class="btn btn-primary" onclick="window.print()">Print Invoice</button>`);
    $('invClose').addEventListener('click', closeModal);
  }

  /* ================== QUOTES ================== */
  function renderQuotes(el) {
    setHeader('Custom Quotes & Inquiries', 'Respond to bespoke home, mall, and multi-unit office project requests');
    el.innerHTML = `
      <div class="panel">
        <div class="panel-head"><h3>Incoming Quote Requests (${state.quotes.length})</h3></div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>ID</th><th>Client</th><th>Space & Size</th><th>Budget</th><th>Quoted</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              ${state.quotes.map((q) => `
                <tr>
                  <td><strong>${S.esc(q.id)}</strong><div class="cell-sub">${S.formatDate(q.createdAt)}</div></td>
                  <td><strong>${S.esc(q.name)}</strong><div class="cell-sub">${S.esc(q.email)} • ${S.esc(q.phone)}</div></td>
                  <td>${S.esc(q.spaceType)} • ${S.esc(q.size)}<div class="cell-sub">${S.esc(q.message)}</div></td>
                  <td>${S.esc(q.budget)}</td>
                  <td><strong>${q.quotedAmount ? S.formatMoney(q.quotedAmount) : '—'}</strong></td>
                  <td>${statusBadge(q.status)}</td>
                  <td><button type="button" class="btn btn-outline btn-sm" data-manage-qt="${S.esc(q.id)}">Respond</button></td>
                </tr>
              `).join('') || '<tr><td colspan="7">No quote inquiries yet.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;
    el.querySelectorAll('[data-manage-qt]').forEach((b) => b.addEventListener('click', () => {
      const q = state.quotes.find((x) => x.id === b.dataset.manageQt);
      if (!q) return;
      openModal(`Respond to ${q.id}`, `
        <div style="background:var(--bg);padding:0.85rem;border-radius:8px;margin-bottom:1rem;font-size:0.84rem;">
          <strong>${S.esc(q.name)}</strong> (${S.esc(q.email)})<br/>
          ${S.esc(q.message)}
        </div>
        <div class="form-grid">
          <div class="field"><label>Status</label>
            <select id="qtSt" class="select">
              ${['new', 'quoted', 'approved', 'closed'].map((s) => `<option value="${s}" ${q.status === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </div>
          <div class="field"><label>Quoted Amount</label><input id="qtAmt" type="number" class="input" value="${q.quotedAmount || 0}" /></div>
        </div>
        <div class="field" style="margin-top:0.8rem;"><label>Admin / Engineering Notes</label><textarea id="qtNote" class="textarea">${S.esc(q.adminNote || '')}</textarea></div>
      `, `<button type="button" class="btn btn-outline" id="qtCan">Cancel</button><button type="button" class="btn btn-accent" id="qtSave">Save Response</button>`, true);
      $('qtCan').addEventListener('click', closeModal);
      $('qtSave').addEventListener('click', () => {
        q.status = $('qtSt').value;
        q.quotedAmount = Number($('qtAmt').value || 0);
        q.adminNote = $('qtNote').value.trim();
        persist(`Updated quote ${q.id} to ${q.status}`, 'quotes');
        closeModal();
        toast('Quote updated', 'success');
        renderView();
      });
    }));
  }

  /* ================== VENDORS & POs ================== */
  function renderVendors(el) {
    setHeader('Vendors & Purchase Orders', 'Manage manufacturing partners, commissions, payouts, and restock POs');
    const vendors = isVendor() ? state.vendors.filter((v) => v.id === session.vendorId) : state.vendors;
    const pos = isVendor() ? (state.purchaseOrders || []).filter((p) => p.vendorId === session.vendorId) : (state.purchaseOrders || []);

    el.innerHTML = `
      <div class="panel">
        <div class="panel-head">
          <h3>Partner Vendors (${vendors.length})</h3>
          ${isAdmin() ? `<div class="toolbar"><button type="button" class="btn btn-outline btn-sm" id="expVndCsv">Export CSV</button><button type="button" class="btn btn-accent btn-sm" id="addVndBtn">+ Add Vendor</button></div>` : ''}
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Vendor</th><th>Specialty</th><th>Commission</th><th>Paid Out</th><th>Pending</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              ${vendors.map((v) => `
                <tr>
                  <td><div class="cell-title">${S.esc(v.name)}</div><div class="cell-sub">${S.esc(v.contactPerson)} • ${S.esc(v.city)}</div></td>
                  <td>${S.esc(v.specialty)}<div class="cell-sub">${S.esc(v.email)}</div></td>
                  <td>${v.commissionPercent}%</td>
                  <td>${S.formatMoney(v.totalPayout || 0)}</td>
                  <td><strong>${S.formatMoney(v.pendingPayout || 0)}</strong></td>
                  <td>${statusBadge(v.status)}</td>
                  <td>
                    <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
                      ${isAdmin() && v.pendingPayout > 0 ? `<button type="button" class="btn btn-sage btn-sm" data-pay-vnd="${S.esc(v.id)}">Settle</button>` : ''}
                      ${isAdmin() ? `<button type="button" class="btn btn-outline btn-sm" data-edit-vnd="${S.esc(v.id)}">Edit</button>` : ''}
                      ${isAdmin() ? `<button type="button" class="btn btn-danger btn-sm" data-del-vnd="${S.esc(v.id)}">Del</button>` : ''}
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="panel">
        <div class="panel-head">
          <h3>Purchase Orders / Restock (${pos.length})</h3>
          ${isAdmin() ? `<button type="button" class="btn btn-primary btn-sm" id="addPoBtn">+ Create Restock PO</button>` : ''}
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>PO #</th><th>Vendor</th><th>Product</th><th>Qty</th><th>Total Cost</th><th>Expected</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              ${pos.map((po) => {
                const v = state.vendors.find((x) => x.id === po.vendorId);
                const p = state.products.find((x) => x.id === po.productId);
                return `
                  <tr>
                    <td><strong>${S.esc(po.id)}</strong></td>
                    <td>${S.esc(v ? v.name : '—')}</td>
                    <td>${S.esc(p ? p.name : '—')}</td>
                    <td>${po.qty}</td>
                    <td>${S.formatMoney(po.qty * po.unitCost)}</td>
                    <td>${S.formatDate(po.expectedDate)}</td>
                    <td>${statusBadge(po.status)}</td>
                    <td>
                      ${po.status !== 'received' ? `<button type="button" class="btn btn-sage btn-sm" data-recv-po="${S.esc(po.id)}">Mark Received (+Stock)</button>` : '<span class="cell-sub">Stocked</span>'}
                    </td>
                  </tr>
                `;
              }).join('') || '<tr><td colspan="8">No purchase orders yet.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;

    if (isAdmin()) {
      $('addVndBtn').addEventListener('click', () => openVendorModal(null));
      $('addPoBtn').addEventListener('click', openPoModal);
      $('expVndCsv').addEventListener('click', () => {
        S.exportCSV(state.vendors, [
          { key: 'name', label: 'Vendor' }, { key: 'contactPerson', label: 'Contact' },
          { key: 'email', label: 'Email' }, { key: 'city', label: 'City' },
          { key: 'commissionPercent', label: 'Commission%' }, { key: 'pendingPayout', label: 'Pending' }, { key: 'status', label: 'Status' }
        ], 'moducraft-vendors.csv');
      });
    }

    el.querySelectorAll('[data-pay-vnd]').forEach((b) => b.addEventListener('click', () => {
      const v = state.vendors.find((x) => x.id === b.dataset.payVnd);
      if (!v || !confirm(`Mark ${S.formatMoney(v.pendingPayout)} paid to ${v.name}?`)) return;
      v.totalPayout = Number(v.totalPayout || 0) + Number(v.pendingPayout || 0);
      v.pendingPayout = 0;
      persist(`Settled payout to vendor ${v.name}`, 'vendors');
      toast('Vendor payout settled!', 'success');
      renderView();
    }));
    el.querySelectorAll('[data-edit-vnd]').forEach((b) => b.addEventListener('click', () => openVendorModal(b.dataset.editVnd)));
    el.querySelectorAll('[data-del-vnd]').forEach((b) => b.addEventListener('click', () => {
      const v = state.vendors.find((x) => x.id === b.dataset.delVnd);
      if (!v || !confirm(`Remove vendor "${v.name}"?`)) return;
      state.vendors = state.vendors.filter((x) => x.id !== v.id);
      persist(`Deleted vendor ${v.name}`, 'vendors');
      renderView();
    }));
    el.querySelectorAll('[data-recv-po]').forEach((b) => b.addEventListener('click', () => {
      const po = state.purchaseOrders.find((x) => x.id === b.dataset.recvPo);
      if (!po) return;
      po.status = 'received';
      const p = state.products.find((x) => x.id === po.productId);
      if (p) p.stock = Number(p.stock || 0) + Number(po.qty || 0);
      const v = state.vendors.find((x) => x.id === po.vendorId);
      if (v) v.pendingPayout = Number(v.pendingPayout || 0) + Number(po.qty) * Number(po.unitCost);
      persist(`Received PO ${po.id} — added ${po.qty} units to stock`, 'inventory');
      toast(`Stock updated (+${po.qty} units)!`, 'success');
      renderView();
    }));
  }

  function openVendorModal(id) {
    const existing = id ? state.vendors.find((v) => v.id === id) : null;
    const v = existing || { name: '', contactPerson: '', email: '', phone: '', city: '', specialty: '', commissionPercent: 12, status: 'active', pendingPayout: 0, totalPayout: 0, upiRef: '' };
    openModal(existing ? 'Edit Vendor' : 'Add Partner Vendor', `
      <div class="form-grid">
        <div class="field"><label>Company Name *</label><input id="vnName" class="input" value="${S.esc(v.name)}" /></div>
        <div class="field"><label>Contact Person</label><input id="vnPerson" class="input" value="${S.esc(v.contactPerson)}" /></div>
        <div class="field"><label>Email *</label><input id="vnEmail" type="email" class="input" value="${S.esc(v.email)}" /></div>
        <div class="field"><label>Phone</label><input id="vnPhone" class="input" value="${S.esc(v.phone)}" /></div>
        <div class="field"><label>City</label><input id="vnCity" class="input" value="${S.esc(v.city)}" /></div>
        <div class="field"><label>Commission %</label><input id="vnComm" type="number" class="input" value="${v.commissionPercent}" /></div>
        <div class="field"><label>Specialty</label><input id="vnSpec" class="input" value="${S.esc(v.specialty)}" /></div>
        <div class="field"><label>Status</label><select id="vnSt" class="select">${['active', 'pending', 'paused'].map((s) => `<option value="${s}" ${v.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
        <div class="field"><label>UPI / Bank Ref</label><input id="vnUpi" class="input" value="${S.esc(v.upiRef || '')}" /></div>
        <div class="field"><label>Pending Payout</label><input id="vnPend" type="number" class="input" value="${v.pendingPayout || 0}" /></div>
      </div>
    `, `<button type="button" class="btn btn-outline" id="vnCan">Cancel</button><button type="button" class="btn btn-accent" id="vnSave">Save Vendor</button>`, true);

    $('vnCan').addEventListener('click', closeModal);
    $('vnSave').addEventListener('click', () => {
      const name = $('vnName').value.trim();
      if (!name) return toast('Vendor name is required.', 'error');
      const obj = {
        id: existing ? existing.id : S.genId('vnd'),
        name,
        contactPerson: $('vnPerson').value.trim(),
        email: $('vnEmail').value.trim(),
        phone: $('vnPhone').value.trim(),
        city: $('vnCity').value.trim(),
        specialty: $('vnSpec').value.trim(),
        commissionPercent: Number($('vnComm').value || 12),
        rating: existing ? existing.rating : 4.7,
        status: $('vnSt').value,
        upiRef: $('vnUpi').value.trim(),
        pendingPayout: Number($('vnPend').value || 0),
        totalPayout: existing ? existing.totalPayout : 0,
        joinedAt: existing ? existing.joinedAt : new Date().toISOString()
      };
      if (existing) state.vendors[state.vendors.findIndex((x) => x.id === existing.id)] = obj;
      else state.vendors.push(obj);
      persist(`Saved vendor ${name}`, 'vendors');
      closeModal();
      toast('Vendor saved', 'success');
      renderView();
    });
  }

  function openPoModal() {
    const exp = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
    openModal('Create Restock Purchase Order', `
      <div style="display:grid;gap:0.85rem;">
        <div class="field"><label>Product</label><select id="poProd" class="select">${state.products.map((p) => `<option value="${S.esc(p.id)}" data-vnd="${S.esc(p.vendorId)}" data-cost="${p.costPrice || 0}">${S.esc(p.name)} (Stock: ${p.stock})</option>`).join('')}</select></div>
        <div class="form-grid-3">
          <div class="field"><label>Qty</label><input id="poQty" type="number" class="input" min="1" value="3" /></div>
          <div class="field"><label>Unit Cost</label><input id="poCost" type="number" class="input" min="0" value="${state.products[0] ? state.products[0].costPrice : 0}" /></div>
          <div class="field"><label>Expected Date</label><input id="poExp" type="date" class="input" value="${exp}" /></div>
        </div>
      </div>
    `, `<button type="button" class="btn btn-outline" id="poCan">Cancel</button><button type="button" class="btn btn-accent" id="poSave">Issue PO</button>`, true);

    $('poProd').addEventListener('change', (e) => {
      const opt = e.target.selectedOptions[0];
      $('poCost').value = opt.dataset.cost || 0;
    });
    $('poCan').addEventListener('click', closeModal);
    $('poSave').addEventListener('click', () => {
      const opt = $('poProd').selectedOptions[0];
      const po = {
        id: 'PO-2026-' + Math.floor(200 + Math.random() * 799),
        productId: $('poProd').value,
        vendorId: opt.dataset.vnd,
        qty: Math.max(1, Number($('poQty').value || 1)),
        unitCost: Math.max(0, Number($('poCost').value || 0)),
        expectedDate: $('poExp').value,
        status: 'ordered',
        createdAt: new Date().toISOString()
      };
      state.purchaseOrders = state.purchaseOrders || [];
      state.purchaseOrders.unshift(po);
      persist(`Issued purchase order ${po.id}`, 'vendors');
      closeModal();
      toast('Purchase order created!', 'success');
      renderView();
    });
  }

  /* ================== USERS ================== */
  function renderUsers(el) {
    setHeader('Users & Role Access', 'Manage customer, vendor, and administrator accounts');
    el.innerHTML = `
      <div class="panel">
        <div class="panel-head">
          <div class="toolbar">
            <input id="uSearch" class="input" placeholder="Search name, email..." />
            <select id="uRole" class="select">
              <option value="all">All Roles</option>
              <option value="customer">Customer</option>
              <option value="vendor">Vendor</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <div class="toolbar">
            <button type="button" class="btn btn-outline btn-sm" id="expUsrCsv">Export CSV</button>
            <button type="button" class="btn btn-accent btn-sm" id="addUsrBtn">+ Add User</button>
          </div>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>User</th><th>Role</th><th>City</th><th>Orders / Spend</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody id="usrTbody"></tbody>
          </table>
        </div>
      </div>
    `;

    const draw = () => {
      const q = $('uSearch').value.trim().toLowerCase();
      const role = $('uRole').value;
      const list = state.users.filter((u) => {
        if (role !== 'all' && u.role !== role) return false;
        if (q && !`${u.name} ${u.email} ${u.city}`.toLowerCase().includes(q)) return false;
        return true;
      });
      $('usrTbody').innerHTML = list.map((u) => `
        <tr>
          <td><div class="cell-title">${S.esc(u.name)}</div><div class="cell-sub">${S.esc(u.email)}</div></td>
          <td><span class="badge ${u.role === 'admin' ? 'b-gold' : u.role === 'vendor' ? 'b-blue' : 'b-gray'}">${S.esc(u.role)}</span></td>
          <td>${S.esc(u.city || '—')}</td>
          <td>${u.totalOrders || 0} orders<div class="cell-sub">${S.formatMoney(u.totalSpent || 0)}</div></td>
          <td>${statusBadge(u.status)}</td>
          <td>
            <div style="display:flex;gap:0.35rem;">
              <button type="button" class="btn btn-outline btn-sm" data-edit-usr="${S.esc(u.id)}">Edit</button>
              <button type="button" class="btn btn-danger btn-sm" data-del-usr="${S.esc(u.id)}" ${u.id === session.id ? 'disabled' : ''}>Del</button>
            </div>
          </td>
        </tr>
      `).join('');
      $('usrTbody').querySelectorAll('[data-edit-usr]').forEach((b) => b.addEventListener('click', () => openUserModal(b.dataset.editUsr)));
      $('usrTbody').querySelectorAll('[data-del-usr]').forEach((b) => b.addEventListener('click', () => {
        const u = state.users.find((x) => x.id === b.dataset.delUsr);
        if (!u || !confirm(`Delete user "${u.name}"?`)) return;
        state.users = state.users.filter((x) => x.id !== u.id);
        persist(`Deleted user ${u.email}`, 'users');
        draw();
      }));
    };

    $('uSearch').addEventListener('input', draw);
    $('uRole').addEventListener('change', draw);
    $('addUsrBtn').addEventListener('click', () => openUserModal(null));
    $('expUsrCsv').addEventListener('click', () => {
      S.exportCSV(state.users, [
        { key: 'name', label: 'Name' }, { key: 'email', label: 'Email' },
        { key: 'role', label: 'Role' }, { key: 'city', label: 'City' },
        { key: 'status', label: 'Status' }, { key: 'totalOrders', label: 'Orders' }, { key: 'totalSpent', label: 'Spent' }
      ], 'moducraft-users.csv');
    });
    draw();
  }

  function openUserModal(id) {
    const existing = id ? state.users.find((u) => u.id === id) : null;
    const u = existing || { name: '', email: '', password: 'user123', role: 'customer', phone: '', city: '', status: 'active', vendorId: '' };
    openModal(existing ? 'Edit User' : 'Add User', `
      <div class="form-grid">
        <div class="field"><label>Full Name *</label><input id="usName" class="input" value="${S.esc(u.name)}" /></div>
        <div class="field"><label>Email *</label><input id="usEmail" type="email" class="input" value="${S.esc(u.email)}" /></div>
        <div class="field"><label>Role</label><select id="usRole" class="select">${['customer', 'vendor', 'admin'].map((r) => `<option value="${r}" ${u.role === r ? 'selected' : ''}>${r}</option>`).join('')}</select></div>
        <div class="field"><label>Status</label><select id="usSt" class="select">${['active', 'vip', 'blocked'].map((s) => `<option value="${s}" ${u.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
        <div class="field"><label>Phone</label><input id="usPhone" class="input" value="${S.esc(u.phone || '')}" /></div>
        <div class="field"><label>City</label><input id="usCity" class="input" value="${S.esc(u.city || '')}" /></div>
        <div class="field"><label>Password</label><input id="usPass" class="input" value="${S.esc(u.password || '')}" /></div>
        <div class="field"><label>Linked Vendor (for vendor role)</label><select id="usVnd" class="select"><option value="">None</option>${state.vendors.map((v) => `<option value="${S.esc(v.id)}" ${u.vendorId === v.id ? 'selected' : ''}>${S.esc(v.name)}</option>`).join('')}</select></div>
      </div>
    `, `<button type="button" class="btn btn-outline" id="usCan">Cancel</button><button type="button" class="btn btn-accent" id="usSave">Save User</button>`, true);
    $('usCan').addEventListener('click', closeModal);
    $('usSave').addEventListener('click', () => {
      const name = $('usName').value.trim();
      const email = $('usEmail').value.trim().toLowerCase();
      if (!name || !email) return toast('Name & email required.', 'error');
      const obj = {
        id: existing ? existing.id : S.genId('usr'),
        name, email,
        password: $('usPass').value || 'user123',
        role: $('usRole').value,
        status: $('usSt').value,
        phone: $('usPhone').value.trim(),
        city: $('usCity').value.trim(),
        vendorId: $('usVnd').value || null,
        totalOrders: existing ? existing.totalOrders : 0,
        totalSpent: existing ? existing.totalSpent : 0,
        joinedAt: existing ? existing.joinedAt : new Date().toISOString()
      };
      if (existing) state.users[state.users.findIndex((x) => x.id === existing.id)] = obj;
      else state.users.push(obj);
      persist(`Saved user account ${email} (${obj.role})`, 'users');
      closeModal();
      toast('User saved', 'success');
      renderView();
    });
  }

  /* ================== REVIEWS ================== */
  function renderReviews(el) {
    setHeader('Reviews Moderation', 'Approve, hide, or delete customer reviews before they appear publicly');
    el.innerHTML = `
      <div class="panel">
        <div class="panel-head"><h3>Customer Reviews (${state.reviews.length})</h3></div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Author</th><th>Product</th><th>Rating</th><th>Review</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              ${state.reviews.map((r) => {
                const p = state.products.find((x) => x.id === r.productId);
                return `
                  <tr>
                    <td><strong>${S.esc(r.author)}</strong><div class="cell-sub">${S.formatDate(r.createdAt)}</div></td>
                    <td>${S.esc(p ? p.name : '—')}</td>
                    <td style="color:#d4962b;">${'★'.repeat(r.rating)}</td>
                    <td style="max-width:300px;">${S.esc(r.comment)}</td>
                    <td>${statusBadge(r.status)}</td>
                    <td>
                      <div style="display:flex;gap:0.35rem;">
                        ${r.status !== 'approved' ? `<button type="button" class="btn btn-sage btn-sm" data-rev-st="${S.esc(r.id)}|approved">Approve</button>` : `<button type="button" class="btn btn-outline btn-sm" data-rev-st="${S.esc(r.id)}|hidden">Hide</button>`}
                        <button type="button" class="btn btn-danger btn-sm" data-rev-del="${S.esc(r.id)}">Del</button>
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
    el.querySelectorAll('[data-rev-st]').forEach((b) => b.addEventListener('click', () => {
      const [id, st] = b.dataset.revSt.split('|');
      const r = state.reviews.find((x) => x.id === id);
      if (r) { r.status = st; persist(`Set review ${id} to ${st}`, 'reviews'); renderView(); }
    }));
    el.querySelectorAll('[data-rev-del]').forEach((b) => b.addEventListener('click', () => {
      if (!confirm('Delete this review?')) return;
      state.reviews = state.reviews.filter((x) => x.id !== b.dataset.revDel);
      persist('Deleted customer review', 'reviews');
      renderView();
    }));
  }

  /* ================== SETTINGS & BACKUP ================== */
  function renderSettings(el) {
    setHeader('Store Settings & Backup', 'Customize branding, tax, shipping, currency, and export/restore your store data');
    const cfg = state.settings;

    el.innerHTML = `
      <div class="grid-2">
        <div class="panel">
          <div class="panel-head"><h3>Store Identity & Operations</h3></div>
          <div class="panel-body">
            <form id="settingsForm" style="display:grid;gap:0.85rem;">
              <div class="form-grid">
                <div class="field"><label>Store Name</label><input id="stName" class="input" value="${S.esc(cfg.storeName)}" /></div>
                <div class="field"><label>Store Status</label>
                  <select id="stStatus" class="select">
                    <option value="open" ${cfg.storeStatus === 'open' ? 'selected' : ''}>Open (Accepting Orders)</option>
                    <option value="paused" ${cfg.storeStatus === 'paused' ? 'selected' : ''}>Paused (Maintenance Mode)</option>
                  </select>
                </div>
              </div>
              <div class="field"><label>Tagline</label><input id="stTag" class="input" value="${S.esc(cfg.tagline)}" /></div>
              <div class="field"><label>Announcement Banner</label><input id="stAnn" class="input" value="${S.esc(cfg.announcement)}" /></div>
              <label style="display:flex;align-items:center;gap:0.5rem;font-size:0.84rem;"><input type="checkbox" id="stShowAnn" ${cfg.showAnnouncement ? 'checked' : ''} /> Show announcement bar on storefront</label>
              <div class="field"><label>Hero Headline</label><input id="stHeroT" class="input" value="${S.esc(cfg.heroTitle)}" /></div>
              <div class="field"><label>Hero Subheadline</label><textarea id="stHeroS" class="textarea">${S.esc(cfg.heroSubtitle)}</textarea></div>
              <div class="form-grid-3">
                <div class="field"><label>Tax / GST (%)</label><input id="stTax" type="number" class="input" value="${cfg.taxRate}" /></div>
                <div class="field"><label>Shipping Fee</label><input id="stShip" type="number" class="input" value="${cfg.shippingFee}" /></div>
                <div class="field"><label>Free Ship Above</label><input id="stFree" type="number" class="input" value="${cfg.freeShippingThreshold}" /></div>
              </div>
              <div class="form-grid-3">
                <div class="field"><label>Contact Email</label><input id="stEmail" class="input" value="${S.esc(cfg.contactEmail)}" /></div>
                <div class="field"><label>Contact Phone</label><input id="stPhone" class="input" value="${S.esc(cfg.contactPhone)}" /></div>
                <div class="field"><label>Accent Color</label><input id="stColor" type="color" class="input" style="padding:3px;" value="${S.esc(cfg.accentColor || '#b8864b')}" /></div>
              </div>
              <div class="field"><label>Studio Address</label><input id="stAddr" class="input" value="${S.esc(cfg.address)}" /></div>
              <button type="submit" class="btn btn-accent">Save Store Settings</button>
            </form>
          </div>
        </div>

        <div style="display:grid;gap:1rem;align-content:start;">
          <div class="panel">
            <div class="panel-head"><h3>Data Backup & Restore</h3></div>
            <div class="panel-body" style="display:grid;gap:0.75rem;">
              <p style="font-size:0.82rem;color:var(--ink-soft);margin:0;">All store data is currently stored in your browser's <code>localStorage</code>. Export a JSON snapshot anytime to back up or move between devices.</p>
              <button type="button" class="btn btn-primary btn-block" id="exportJsonBtn">↓ Export Full Store Backup (JSON)</button>
              <label class="btn btn-outline btn-block" style="cursor:pointer;">↑ Import Backup JSON<input id="importJsonFile" type="file" accept="application/json" hidden /></label>
              <button type="button" class="btn btn-danger btn-block" id="resetDemoBtn">↺ Reset Store to Default Seed Data</button>
            </div>
          </div>

          <div class="panel">
            <div class="panel-head"><h3>Audit Log (${(state.auditLog || []).length})</h3></div>
            <div class="panel-body" style="max-height:280px;overflow-y:auto;display:grid;gap:0.5rem;">
              ${(state.auditLog || []).slice(0, 20).map((l) => `
                <div style="font-size:0.78rem;border-bottom:1px solid #efeae1;padding-bottom:0.4rem;">
                  <strong>${S.esc(l.actor)}</strong>: ${S.esc(l.action)}
                  <div class="cell-sub">${S.formatDate(l.timestamp)} • ${S.esc(l.category)}</div>
                </div>
              `).join('')}
            </div>
          </div>
        </div>
      </div>
    `;

    $('settingsForm').addEventListener('submit', (e) => {
      e.preventDefault();
      Object.assign(state.settings, {
        storeName: $('stName').value.trim() || 'ModuCraft Studio',
        storeStatus: $('stStatus').value,
        tagline: $('stTag').value.trim(),
        announcement: $('stAnn').value.trim(),
        showAnnouncement: $('stShowAnn').checked,
        heroTitle: $('stHeroT').value.trim(),
        heroSubtitle: $('stHeroS').value.trim(),
        taxRate: Number($('stTax').value || 0),
        shippingFee: Number($('stShip').value || 0),
        freeShippingThreshold: Number($('stFree').value || 0),
        contactEmail: $('stEmail').value.trim(),
        contactPhone: $('stPhone').value.trim(),
        accentColor: $('stColor').value,
        address: $('stAddr').value.trim()
      });
      document.documentElement.style.setProperty('--accent', state.settings.accentColor);
      persist('Updated storefront settings', 'settings');
      toast('Store settings saved & live!', 'success');
    });

    $('exportJsonBtn').addEventListener('click', () => { S.exportJSON(); toast('Backup JSON downloaded', 'success'); });
    $('importJsonFile').addEventListener('change', (e) => {
      const f = e.target.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = (ev) => {
        try {
          state = S.importJSON(ev.target.result);
          toast('Store restored from backup!', 'success');
          renderNav();
          renderView();
        } catch (err) {
          toast('Invalid backup file: ' + err.message, 'error');
        }
      };
      r.readAsText(f);
    });
    $('resetDemoBtn').addEventListener('click', () => {
      if (!confirm('Reset ALL products, orders, vendors, users, and settings back to demo defaults?')) return;
      state = S.resetAll();
      toast('Store reset to defaults', 'success');
      renderNav();
      renderView();
    });
  }

  /* ================== INIT & AUTH ================== */
  function showApp() {
    $('authScreen').classList.add('hidden');
    $('adminShell').classList.remove('hidden');
    if (state.settings.accentColor) {
      document.documentElement.style.setProperty('--accent', state.settings.accentColor);
    }
    renderNav();
    renderView();
  }

  function showAuth() {
    $('authStoreName').textContent = state.settings.storeName;
    $('authScreen').classList.remove('hidden');
    $('adminShell').classList.add('hidden');
  }

  $('fillAdminBtn').addEventListener('click', () => {
    $('adminEmail').value = 'admin@moducraft.in';
    $('adminPass').value = 'admin123';
  });
  $('fillVendorBtn').addEventListener('click', () => {
    $('adminEmail').value = 'vendor@moducraft.in';
    $('adminPass').value = 'vendor123';
  });

  $('adminLoginForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const em = $('adminEmail').value.trim().toLowerCase();
    const pw = $('adminPass').value;
    const user = state.users.find((u) => u.email.toLowerCase() === em && u.password === pw && (u.role === 'admin' || u.role === 'vendor'));
    if (!user) return toast('Invalid Admin/Vendor credentials.', 'error');
    if (user.status === 'blocked') return toast('Account is suspended.', 'error');
    session = S.setSession(user);
    activeView = 'dashboard';
    showApp();
  });

  $('adminLogoutBtn').addEventListener('click', () => {
    S.setSession(null);
    session = null;
    showAuth();
  });

  $('mobileMenuBtn').addEventListener('click', () => $('sidebar').classList.toggle('open'));
  $('quickAddProductBtn').addEventListener('click', () => openProductEditor(null));
  $('adminCurrency').addEventListener('change', (e) => {
    state.settings.currency = e.target.value;
    persist(`Switched store display currency to ${e.target.value}`, 'settings');
    renderView();
  });

  window.addEventListener('resize', () => {
    if (activeView === 'dashboard') {
      drawRevenueChart($('revChart'), visibleOrders());
    }
  });

  if (session && (session.role === 'admin' || session.role === 'vendor')) {
    showApp();
  } else {
    showAuth();
  }
})();
