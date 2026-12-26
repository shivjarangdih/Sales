// Aditya Decor — Cloudflare Workers + D1 Serverless API
// Zero external dependencies • Web Crypto PBKDF2 + HS256 JWT + SHA-256 OTP • Full Frontend Parity

import { generateOtp6, hashPassword, sha256Hex, signJwt, timingSafeEqual, verifyJwt, verifyPassword, type JwtPayload } from './crypto';

export interface Env {
  DB: D1Database;
  JWT_SECRET: string;
  RESEND_API_KEY?: string;
  FRONTEND_URL?: string;
}

const DEFAULT_ROLES = ['ADMIN', 'MANAGER', 'SUPERVISOR', 'TELECALLER', 'DESIGNER', 'VENDOR', 'CUSTOMER'];
const STAFF_ROLES = new Set(['ADMIN', 'MANAGER', 'SUPERVISOR', 'TELECALLER', 'DESIGNER', 'VENDOR']);

function corsHeaders(req: Request, env: Env): Record<string, string> {
  const origin = req.headers.get('Origin') || '';
  const allowed = (env.FRONTEND_URL || 'https://aditya-decor.pages.dev,https://moducraft-modern.pages.dev,http://localhost:5173,http://127.0.0.1:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const allowOrigin =
    allowed.includes(origin) ||
    origin.endsWith('.aditya-decor.pages.dev') ||
    origin.endsWith('.moducraft-modern.pages.dev')
      ? origin
      : allowed[0] || '*';
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin'
  };
}

function json(data: unknown, status = 200, cors: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...cors }
  });
}

function parseJson<T>(val: unknown, fallback: T): T {
  if (typeof val !== 'string' || !val) return fallback;
  try { return JSON.parse(val) as T; } catch { return fallback; }
}

function uid(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 12)}`;
}

async function readBody(req: Request): Promise<any> {
  try { return await req.json(); } catch { return {}; }
}

async function getAuth(req: Request, env: Env): Promise<JwtPayload | null> {
  const hdr = req.headers.get('Authorization') || '';
  if (!hdr.startsWith('Bearer ')) return null;
  const token = hdr.slice(7).trim();
  if (!token || !env.JWT_SECRET) return null;
  return verifyJwt(token, env.JWT_SECRET);
}

async function audit(env: Env, userId: string | null, actor: string, action: string, category = 'general'): Promise<void> {
  await env.DB.prepare(
    'INSERT INTO audit_logs (id, userId, actor, action, category, createdAt) VALUES (?, ?, ?, ?, ?, ?)'
  ).bind(uid('log'), userId, actor, action, category, new Date().toISOString()).run();
}

function serializeUser(row: any) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    status: row.status,
    phone: row.phone || '',
    city: row.city || '',
    address: row.address || '',
    companyName: row.companyName || '',
    gstin: row.gstin || '',
    pan: row.pan || '',
    stateName: row.stateName || '',
    stateCode: row.stateCode || '',
    pincode: row.pincode || '',
    source: row.source || 'ONLINE',
    notes: row.notes || '',
    customPermissions: row.customPermissionsJson ? parseJson<string[] | null>(row.customPermissionsJson, null) : null,
    vendorId: row.vendorId || null,
    totalOrders: Number(row.totalOrders || 0),
    totalSpent: Number(row.totalSpent || 0),
    accountActivated: Number(row.accountActivated ?? 1) !== 0,
    activatedAt: row.activatedAt || null,
    joinedAt: row.joinedAt
  };
}

function serializeProduct(row: any) {
  return {
    id: row.id,
    sku: row.sku,
    name: row.name,
    categoryId: row.categoryId,
    vendorId: row.vendorId || null,
    size: row.size,
    dimensions: row.dimensions || '',
    material: row.material || '',
    mrp: Number(row.mrp || 0),
    price: Number(row.price || 0),
    costPrice: Number(row.costPrice || 0),
    stock: Number(row.stock || 0),
    lowStockThreshold: Number(row.lowStockThreshold || 2),
    status: row.status,
    featured: Boolean(row.featured),
    badge: row.badge || '',
    rating: Number(row.rating || 4.8),
    reviewsCount: Number(row.reviewsCount || 0),
    leadTime: row.leadTime || '',
    warranty: row.warranty || '',
    image: row.image || '/assets/home-container.jpg',
    colors: parseJson(row.colorsJson, []),
    addons: parseJson(row.addonsJson, []),
    description: row.description || '',
    highlights: parseJson(row.highlightsJson, [])
  };
}

async function loadOrdersWithItems(env: Env, whereSql = '', binds: unknown[] = []) {
  const ordRes = await env.DB.prepare(`SELECT * FROM orders ${whereSql} ORDER BY createdAt DESC`).bind(...binds).all();
  const orders = ordRes.results || [];
  if (orders.length === 0) return [];
  const itemRes = await env.DB.prepare('SELECT * FROM order_items').all();
  const byOrder = new Map<string, any[]>();
  for (const it of (itemRes.results || []) as any[]) {
    const list = byOrder.get(it.orderId) || [];
    list.push({
      id: it.id,
      productId: it.productId,
      name: it.name,
      color: it.color,
      addons: parseJson(it.addonsJson, []),
      unitPrice: Number(it.unitPrice || 0),
      qty: Number(it.qty || 1)
    });
    byOrder.set(it.orderId, list);
  }
  return orders.map((o: any) => ({
    ...o,
    subtotal: Number(o.subtotal || 0),
    discount: Number(o.discount || 0),
    tax: Number(o.tax || 0),
    shipping: Number(o.shipping || 0),
    total: Number(o.total || 0),
    trackingEvents: parseJson(o.trackingEventsJson, []),
    items: byOrder.get(o.id) || []
  }));
}

async function getKv<T>(env: Env, id: string): Promise<T | null> {
  const row = await env.DB.prepare('SELECT contentJson FROM kv_documents WHERE id = ?').bind(id).first<{ contentJson: string }>();
  return row ? parseJson<T>(row.contentJson, null as any) : null;
}

async function putKv(env: Env, id: string, value: unknown, updatedBy: string): Promise<void> {
  await env.DB.prepare(
    `INSERT INTO kv_documents (id, contentJson, updatedBy, updatedAt) VALUES (?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET contentJson = excluded.contentJson, updatedBy = excluded.updatedBy, updatedAt = excluded.updatedAt`
  ).bind(id, JSON.stringify(value), updatedBy, new Date().toISOString()).run();
}

async function getEmailCfg(env: Env) {
  const saved = (await getKv<any>(env, 'email_settings')) || {};
  return {
    senderName: saved.senderName || 'Aditya Decor',
    fromEmail: saved.fromEmail || 'orders@adityadecor.in',
    replyToEmail: saved.replyToEmail || 'hello@adityadecor.in',
    adminNotifyEmail: saved.adminNotifyEmail || 'admin@adityadecor.in',
    emailActivated: Boolean(saved.emailActivated),
    requireStaffOtp: saved.requireStaffOtp !== false,
    requireAdminActivationOtp: saved.requireAdminActivationOtp !== false
  };
}

async function deliverEmail(env: Env, toEmail: string, subject: string, body: string, event: string, ccEmail = ''): Promise<'SENT' | 'LOGGED' | 'FAILED'> {
  const cfg = await getEmailCfg(env);
  let status: 'SENT' | 'LOGGED' | 'FAILED' = 'LOGGED';
  if (env.RESEND_API_KEY) {
    try {
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: `${cfg.senderName} <${cfg.fromEmail}>`,
          to: [toEmail],
          ...(ccEmail ? { cc: [ccEmail] } : {}),
          ...(cfg.replyToEmail ? { reply_to: cfg.replyToEmail } : {}),
          subject,
          text: body
        })
      });
      status = resp.ok ? 'SENT' : 'FAILED';
    } catch {
      status = 'FAILED';
    }
  }
  await env.DB.prepare(
    'INSERT INTO email_logs (id, fromEmail, toEmail, ccEmail, subject, body, event, status, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
  ).bind(uid('eml'), cfg.fromEmail, toEmail, ccEmail, subject, body, event, status, new Date().toISOString()).run();
  return status;
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const cors = corsHeaders(req, env);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

    const url = new URL(req.url);
    const path = url.pathname.replace(/\/$/, '') || '/';
    const method = req.method.toUpperCase();

    try {
      if (path === '/health') {
        const check = await env.DB.prepare('SELECT 1 as ok').first();
        return json({ status: 'ok', runtime: 'cloudflare-workers-d1', db: Boolean(check) }, 200, cors);
      }

      if (!env.JWT_SECRET) {
        return json({ error: 'Server missing JWT_SECRET secret.' }, 500, cors);
      }

      /* ============ STORE BOOTSTRAP & SETTINGS ============ */
      if (path === '/api/store/bootstrap' && method === 'GET') {
        const [settings, cats, prods, cpns, revs, promos, pageContent] = await Promise.all([
          env.DB.prepare('SELECT * FROM store_settings WHERE id = 1').first<any>(),
          env.DB.prepare('SELECT * FROM categories ORDER BY sortOrder ASC, name ASC').all(),
          env.DB.prepare('SELECT * FROM products ORDER BY featured DESC, createdAt DESC').all(),
          env.DB.prepare('SELECT * FROM coupons WHERE active = 1').all(),
          env.DB.prepare('SELECT * FROM reviews WHERE status = ? ORDER BY createdAt DESC').bind('APPROVED').all(),
          env.DB.prepare('SELECT * FROM promotions WHERE active = 1 ORDER BY createdAt DESC').all(),
          getKv<any>(env, 'page_content')
        ]);
        return json({
          settings: settings ? { ...settings, showAnnouncement: Boolean(settings.showAnnouncement) } : null,
          categories: (cats.results || []).map((c: any) => ({ ...c, active: Boolean(c.active), discountPercent: Number(c.discountPercent || 0) })),
          products: (prods.results || []).map(serializeProduct),
          coupons: (cpns.results || []).map((c: any) => ({ ...c, active: Boolean(c.active), value: Number(c.value), minOrder: Number(c.minOrder), maxDiscount: Number(c.maxDiscount) })),
          reviews: revs.results || [],
          promotions: (promos.results || []).map((p: any) => ({ ...p, active: Boolean(p.active), showBanner: Boolean(p.showBanner) })),
          pageContent
        }, 200, cors);
      }

      /* ============ AUTH & EMAIL OTP ============ */
      if (path === '/api/auth/login' && method === 'POST') {
        const d = await readBody(req);
        const email = String(d.email || '').trim().toLowerCase();
        const password = String(d.password || '');
        if (!email || !password) return json({ error: 'Email and password are required.' }, 400, cors);
        const row = await env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(email).first<any>();
        if (!row) return json({ error: 'Invalid email or password.' }, 401, cors);
        if (row.status === 'BLOCKED') return json({ error: 'Account is suspended by Admin.' }, 403, cors);
        const ok = await verifyPassword(password, row.passwordHash);
        if (!ok) return json({ error: 'Invalid email or password.' }, 401, cors);

        const emailCfg = await getEmailCfg(env);
        if (emailCfg.emailActivated && emailCfg.requireStaffOtp && row.role !== 'CUSTOMER') {
          const code = generateOtp6();
          const challengeId = uid('otp');
          const expiresAt = Date.now() + 10 * 60 * 1000;
          await env.DB.prepare(
            'INSERT INTO otp_tokens (id, userId, email, purpose, codeHash, expiresAt) VALUES (?, ?, ?, ?, ?, ?)'
          ).bind(challengeId, row.id, row.email, 'staff_login', await sha256Hex(code), expiresAt).run();
          await deliverEmail(
            env,
            row.email,
            `Login OTP: ${code} | ${emailCfg.senderName}`,
            `Hi ${row.name},\n\nYour 6-digit login verification OTP for ${emailCfg.senderName} (${row.role}) is:\n\n${code}\n\nThis code expires in 10 minutes.`,
            'staff_login_otp'
          );
          await audit(env, row.id, row.name, `Login OTP sent to ${row.email} (${row.role})`, 'security');
          return json({ otpRequired: true, challengeId, email: row.email, name: row.name, role: row.role, expiresAt }, 200, cors);
        }

        const token = await signJwt({ id: row.id, name: row.name, email: row.email, role: row.role, vendorId: row.vendorId || null }, env.JWT_SECRET);
        return json({ otpRequired: false, token, user: serializeUser(row) }, 200, cors);
      }

      if (path === '/api/auth/verify-otp' && method === 'POST') {
        const { challengeId, code } = await readBody(req);
        if (!challengeId || String(code || '').trim().length !== 6) return json({ error: 'Enter a valid 6-digit OTP.' }, 400, cors);
        const ch = await env.DB.prepare('SELECT * FROM otp_tokens WHERE id = ?').bind(String(challengeId)).first<any>();
        if (!ch || ch.purpose !== 'staff_login' || ch.consumedAt) return json({ error: 'Invalid or already used OTP.' }, 401, cors);
        if (Number(ch.expiresAt) < Date.now()) return json({ error: 'OTP expired. Click Resend OTP.' }, 401, cors);
        if (!timingSafeEqual(ch.codeHash, await sha256Hex(String(code).trim()))) return json({ error: 'Incorrect 6-digit OTP.' }, 401, cors);
        const userRow = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(ch.userId).first<any>();
        if (!userRow || userRow.status === 'BLOCKED') return json({ error: 'Account unavailable.' }, 403, cors);
        await env.DB.prepare('UPDATE otp_tokens SET consumedAt = ? WHERE id = ?').bind(new Date().toISOString(), ch.id).run();
        await audit(env, userRow.id, userRow.name, `Verified Email OTP login (${userRow.role})`, 'security');
        const token = await signJwt({ id: userRow.id, name: userRow.name, email: userRow.email, role: userRow.role, vendorId: userRow.vendorId || null }, env.JWT_SECRET);
        return json({ token, user: serializeUser(userRow) }, 200, cors);
      }

      if (path === '/api/auth/resend-otp' && method === 'POST') {
        const { challengeId } = await readBody(req);
        const old = await env.DB.prepare('SELECT * FROM otp_tokens WHERE id = ?').bind(String(challengeId || '')).first<any>();
        if (!old || old.purpose !== 'staff_login') return json({ error: 'OTP session not found.' }, 404, cors);
        const row = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(old.userId).first<any>();
        if (!row) return json({ error: 'User not found.' }, 404, cors);
        const emailCfg = await getEmailCfg(env);
        const code = generateOtp6();
        const nextId = uid('otp');
        const expiresAt = Date.now() + 10 * 60 * 1000;
        await env.DB.prepare('INSERT INTO otp_tokens (id, userId, email, purpose, codeHash, expiresAt) VALUES (?, ?, ?, ?, ?, ?)').bind(nextId, row.id, row.email, 'staff_login', await sha256Hex(code), expiresAt).run();
        await deliverEmail(env, row.email, `Login OTP (Resent): ${code} | ${emailCfg.senderName}`, `Hi ${row.name},\n\nYour new 6-digit login OTP is:\n\n${code}\n\nExpires in 10 minutes.`, 'staff_login_otp');
        return json({ challengeId: nextId, email: row.email, name: row.name, role: row.role, expiresAt }, 200, cors);
      }

      if (path === '/api/auth/register' && method === 'POST') {
        const d = await readBody(req);
        const email = String(d.email || '').trim().toLowerCase();
        const password = String(d.password || '');
        if (!d.name || !email || password.length < 6) return json({ error: 'Invalid registration details (password min 6 chars).' }, 400, cors);
        const exists = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first();
        if (exists) return json({ error: 'An account with this email already exists.' }, 409, cors);
        const id = uid('usr');
        const hash = await hashPassword(password);
        await env.DB.prepare(
          `INSERT INTO users (id, name, email, passwordHash, role, status, phone, city, address, companyName, gstin, pan, stateName, stateCode, pincode, source, accountActivated)
           VALUES (?, ?, ?, ?, 'CUSTOMER', 'ACTIVE', ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ONLINE', 0)`
        ).bind(id, d.name.trim(), email, hash, d.phone || '', d.city || '', d.address || '', d.companyName || '', String(d.gstin || '').toUpperCase(), String(d.pan || '').toUpperCase(), d.stateName || '', d.stateCode || '', d.pincode || '').run();
        const created = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first<any>();
        await audit(env, id, d.name.trim(), `Customer registered (pending Admin OTP activation): ${email}`, 'users');
        const token = await signJwt({ id, name: d.name.trim(), email, role: 'CUSTOMER', vendorId: null }, env.JWT_SECRET);
        return json({ token, user: serializeUser(created) }, 201, cors);
      }

      /* ============ PUBLIC ENDPOINTS ============ */
      if (path.startsWith('/api/orders/track/') && method === 'GET') {
        const key = decodeURIComponent(path.slice('/api/orders/track/'.length)).trim().toUpperCase();
        const list = await loadOrdersWithItems(env, 'WHERE UPPER(orderNumber) = ? OR UPPER(trackingNumber) = ? LIMIT 1', [key, key]);
        if (!list[0]) return json({ error: 'Order not found.' }, 404, cors);
        return json(list[0], 200, cors);
      }

      if (path === '/api/coupons/validate' && method === 'POST') {
        const d = await readBody(req);
        const code = String(d.code || '').trim().toUpperCase();
        const cpn = await env.DB.prepare('SELECT * FROM coupons WHERE UPPER(code) = ? AND active = 1').bind(code).first<any>();
        if (!cpn) return json({ valid: false, error: 'Invalid or expired coupon.' }, 404, cors);
        const subtotal = Number(d.subtotal || 0);
        if (subtotal < Number(cpn.minOrder || 0)) return json({ valid: false, error: `Minimum order ₹${cpn.minOrder}` }, 400, cors);
        let discount = cpn.type === 'PERCENT' ? Math.round((subtotal * Number(cpn.value)) / 100) : Number(cpn.value);
        if (Number(cpn.maxDiscount) > 0) discount = Math.min(discount, Number(cpn.maxDiscount));
        return json({ valid: true, code: cpn.code, discount: Math.min(discount, subtotal) }, 200, cors);
      }

      if (path === '/api/contacts' && method === 'POST') {
        const d = await readBody(req);
        const id = uid('cnt');
        await env.DB.prepare('INSERT INTO contacts (id, name, email, phone, subject, message, status) VALUES (?, ?, ?, ?, ?, ?, ?)')
          .bind(id, d.name || '', d.email || '', d.phone || '', d.subject || 'General Inquiry', d.message || '', 'NEW').run();
        return json({ id, ...d, status: 'NEW' }, 201, cors);
      }

      if (path === '/api/quotes' && method === 'POST') {
        const d = await readBody(req);
        const id = uid('qt');
        const num = `QT-${Math.floor(1000 + Math.random() * 8999)}`;
        await env.DB.prepare('INSERT INTO quotes (id, quoteNumber, name, email, phone, spaceType, size, budget, message) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
          .bind(id, num, d.name || '', d.email || '', d.phone || '', d.spaceType || 'home', d.size || 'Custom', d.budget || 'TBD', d.message || '').run();
        return json({ id, quoteNumber: num, status: 'NEW' }, 201, cors);
      }

      if (path === '/api/reviews' && method === 'POST') {
        const d = await readBody(req);
        const id = uid('rev');
        await env.DB.prepare('INSERT INTO reviews (id, productId, author, rating, comment, status) VALUES (?, ?, ?, ?, ?, ?)')
          .bind(id, d.productId || '', d.author || 'Customer', Number(d.rating || 5), d.comment || '', 'PENDING').run();
        return json({ id, status: 'PENDING' }, 201, cors);
      }

      if (path === '/api/orders' && method === 'POST') {
        const authUser = await getAuth(req, env);
        const d = await readBody(req);
        const items: any[] = Array.isArray(d.items) ? d.items : [];
        if (items.length === 0) return json({ error: 'Order items required.' }, 400, cors);
        const settings = await env.DB.prepare('SELECT * FROM store_settings WHERE id = 1').first<any>();
        const catsRes = await env.DB.prepare('SELECT id, discountPercent FROM categories').all();
        const catMap = new Map<string, number>((catsRes.results || []).map((c: any) => [c.id, Number(c.discountPercent || 0)]));
        const globalDisc = Number(settings?.globalDiscountPercent || 0);

        let subtotal = 0;
        const lines: any[] = [];
        for (const reqItem of items) {
          const p = await env.DB.prepare('SELECT * FROM products WHERE id = ?').bind(reqItem.productId).first<any>();
          if (!p) return json({ error: 'Product unavailable.' }, 400, cors);
          const qty = Math.max(1, Number(reqItem.qty || 1));
          const appliedDisc = Math.max(catMap.get(p.categoryId) || 0, globalDisc);
          const base = appliedDisc > 0 ? Math.round(Number(p.price) * (1 - appliedDisc / 100)) : Number(p.price);
          const availAddons = parseJson<Array<{ id: string; name: string; price: number }>>(p.addonsJson, []);
          const chosen = availAddons.filter((a) => (reqItem.addonIds || []).includes(a.id));
          const unitPrice = base + chosen.reduce((s, a) => s + Number(a.price || 0), 0);
          subtotal += unitPrice * qty;
          lines.push({ id: uid('oi'), productId: p.id, name: p.name, color: reqItem.color || 'Standard', addonsJson: JSON.stringify(chosen.map((a) => a.name)), unitPrice, qty });
          await env.DB.prepare('UPDATE products SET stock = MAX(0, stock - ?) WHERE id = ?').bind(qty, p.id).run();
        }
        const discount = Math.min(subtotal, Number(d.discount || 0));
        const taxable = Math.max(0, subtotal - discount);
        const tax = Math.round((taxable * Number(settings?.taxRate ?? 18)) / 100);
        const threshold = Number(settings?.freeShippingThreshold ?? 250000);
        const shipping = threshold > 0 && subtotal >= threshold ? 0 : Number(settings?.shippingFee ?? 12000);
        const total = taxable + tax + shipping;
        const id = uid('ord');
        const orderNumber = 'ORD-2026-' + String(Math.floor(4100 + Math.random() * 5800));
        const now = new Date().toISOString();
        const events = [{ id: uid('trk'), status: 'CONFIRMED', location: 'Online Storefront', note: 'Order placed online and confirmed.', timestamp: now, updatedBy: 'System' }];
        await env.DB.prepare(
          `INSERT INTO orders (id, orderNumber, userId, customerName, customerEmail, customerPhone, customerGstin, shippingAddress, subtotal, discount, couponCode, tax, shipping, total, paymentMethod, paymentStatus, status, orderSource, notes, trackingLocation, trackingEventsJson, createdAt)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', 'CONFIRMED', 'ONLINE', ?, 'Order Desk', ?, ?)`
        ).bind(id, orderNumber, authUser?.id || null, d.customerName || '', String(d.customerEmail || '').toLowerCase(), d.customerPhone || '', String(d.customerGstin || '').toUpperCase(), d.shippingAddress || '', subtotal, discount, String(d.couponCode || '').toUpperCase(), tax, shipping, total, d.paymentMethod || 'UPI / Card', d.notes || '', JSON.stringify(events), now).run();
        for (const l of lines) {
          await env.DB.prepare('INSERT INTO order_items (id, orderId, productId, name, color, addonsJson, unitPrice, qty) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
            .bind(l.id, id, l.productId, l.name, l.color, l.addonsJson, l.unitPrice, l.qty).run();
        }
        await audit(env, authUser?.id || null, d.customerName || 'Customer', `Placed online order ${orderNumber}`, 'orders');
        const [created] = await loadOrdersWithItems(env, 'WHERE id = ?', [id]);
        return json(created, 201, cors);
      }

      /* ============ AUTHENTICATED ROUTES ============ */
      const auth = await getAuth(req, env);
      if (!auth) return json({ error: 'Authentication required.' }, 401, cors);

      const isAdmin = auth.role === 'ADMIN';
      const isStaff = STAFF_ROLES.has(auth.role);

      if (path === '/api/auth/me' && method === 'GET') {
        const row = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(auth.id).first<any>();
        if (!row) return json({ error: 'User not found.' }, 404, cors);
        return json(serializeUser(row), 200, cors);
      }

      if (path === '/api/auth/change-password' && method === 'PATCH') {
        const { currentPassword, newPassword } = await readBody(req);
        if (!newPassword || String(newPassword).length < 6) return json({ error: 'Password min 6 characters.' }, 400, cors);
        const row = await env.DB.prepare('SELECT passwordHash FROM users WHERE id = ?').bind(auth.id).first<any>();
        if (!row || !(await verifyPassword(String(currentPassword || ''), row.passwordHash))) return json({ error: 'Current password is incorrect.' }, 401, cors);
        await env.DB.prepare('UPDATE users SET passwordHash = ? WHERE id = ?').bind(await hashPassword(String(newPassword)), auth.id).run();
        return json({ ok: true }, 200, cors);
      }

      if (path === '/api/orders/mine' && method === 'GET') {
        const list = await loadOrdersWithItems(env, 'WHERE userId = ? OR LOWER(customerEmail) = ?', [auth.id, auth.email.toLowerCase()]);
        return json(list, 200, cors);
      }

      /* ============ ROLE PERMISSIONS ============ */
      if (path === '/api/users/role-permissions' && method === 'GET') {
        const res = await env.DB.prepare('SELECT role, permissionsJson FROM role_permissions').all();
        const map: Record<string, string[]> = {};
        for (const r of (res.results || []) as any[]) map[r.role] = parseJson(r.permissionsJson, []);
        return json(map, 200, cors);
      }

      if (path === '/api/users/role-permissions' && method === 'PUT') {
        if (!isAdmin) return json({ error: 'Admin access required.' }, 403, cors);
        const body = await readBody(req);
        for (const role of DEFAULT_ROLES) {
          if (role === 'ADMIN' || !Array.isArray(body[role])) continue;
          await env.DB.prepare(
            `INSERT INTO role_permissions (role, permissionsJson, updatedBy, updatedAt) VALUES (?, ?, ?, ?)
             ON CONFLICT(role) DO UPDATE SET permissionsJson = excluded.permissionsJson, updatedBy = excluded.updatedBy, updatedAt = excluded.updatedAt`
          ).bind(role, JSON.stringify(body[role]), auth.name, new Date().toISOString()).run();
        }
        await audit(env, auth.id, auth.name, 'Updated Role Rights Matrix', 'roles');
        return json(body, 200, cors);
      }

      /* ============ STORE / DESIGNER / DOCUMENTS ============ */
      if (path === '/api/store/settings' && method === 'PATCH') {
        if (!isStaff) return json({ error: 'Staff access required.' }, 403, cors);
        const d = await readBody(req);
        const allowed = ['storeName', 'tagline', 'announcement', 'showAnnouncement', 'currency', 'taxRate', 'shippingFee', 'freeShippingThreshold', 'contactEmail', 'contactPhone', 'address', 'accentColor', 'storeStatus', 'globalDiscountPercent', 'heroTitle', 'heroSubtitle', 'footerNote'];
        const sets: string[] = [];
        const vals: unknown[] = [];
        for (const k of allowed) {
          if (d[k] !== undefined) { sets.push(`${k} = ?`); vals.push(typeof d[k] === 'boolean' ? (d[k] ? 1 : 0) : d[k]); }
        }
        if (sets.length) await env.DB.prepare(`UPDATE store_settings SET ${sets.join(', ')}, updatedAt = ? WHERE id = 1`).bind(...vals, new Date().toISOString()).run();
        await audit(env, auth.id, auth.name, 'Updated store settings', 'settings');
        const updated = await env.DB.prepare('SELECT * FROM store_settings WHERE id = 1').first<any>();
        return json({ ...updated, showAnnouncement: Boolean(updated.showAnnouncement) }, 200, cors);
      }

      if (path === '/api/store/content' && method === 'PUT') {
        if (!isStaff) return json({ error: 'Staff access required.' }, 403, cors);
        const body = await readBody(req);
        await putKv(env, 'page_content', body, auth.name);
        await audit(env, auth.id, auth.name, 'Published Website Designer changes', 'design');
        return json(body, 200, cors);
      }

      if (path === '/api/store/invoice-template' && method === 'GET') {
        return json((await getKv(env, 'invoice_template')) || null, 200, cors);
      }
      if (path === '/api/store/invoice-template' && method === 'PUT') {
        if (!isStaff) return json({ error: 'Staff access required.' }, 403, cors);
        const body = await readBody(req);
        await putKv(env, 'invoice_template', body, auth.name);
        await audit(env, auth.id, auth.name, 'Updated Invoice & Billing Templates', 'billing');
        return json(body, 200, cors);
      }

      if (path === '/api/store/documents' && method === 'GET') {
        const res = await env.DB.prepare('SELECT dataJson FROM billing_documents ORDER BY createdAt DESC').all();
        return json((res.results || []).map((r: any) => parseJson(r.dataJson, {})), 200, cors);
      }
      if (path === '/api/store/documents' && method === 'POST') {
        if (!isStaff) return json({ error: 'Staff access required.' }, 403, cors);
        const doc = await readBody(req);
        const id = doc.id || uid('doc');
        await env.DB.prepare(
          `INSERT INTO billing_documents (id, docNumber, docType, linkedOrderId, linkedOrderNumber, docDate, customerName, customerGstin, dataJson, total, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(docNumber) DO UPDATE SET dataJson = excluded.dataJson, total = excluded.total, status = excluded.status`
        ).bind(id, doc.docNumber, doc.docType || 'TAX_INVOICE', doc.linkedOrderId || null, doc.linkedOrderNumber || '', doc.docDate || new Date().toISOString().slice(0, 10), doc.customerName || '', doc.customerGstin || '', JSON.stringify({ ...doc, id }), Number(doc.total || 0), doc.status || 'ISSUED').run();
        return json({ ...doc, id }, 201, cors);
      }
      if (path.startsWith('/api/store/documents/') && method === 'DELETE') {
        if (!isStaff) return json({ error: 'Staff access required.' }, 403, cors);
        await env.DB.prepare('DELETE FROM billing_documents WHERE id = ?').bind(path.slice('/api/store/documents/'.length)).run();
        return new Response(null, { status: 204, headers: cors });
      }

      if (path === '/api/store/categories' && method === 'POST') {
        if (!isStaff) return json({ error: 'Staff access required.' }, 403, cors);
        const d = await readBody(req);
        const id = d.id || uid('cat');
        await env.DB.prepare('INSERT INTO categories (id, name, slug, description, image, discountPercent, active) VALUES (?, ?, ?, ?, ?, ?, 1)')
          .bind(id, d.name, id, d.description || '', d.image || '/assets/home-container.jpg', Number(d.discountPercent || 0)).run();
        return json({ id, slug: id, ...d, active: true }, 201, cors);
      }
      if (path.startsWith('/api/store/categories/') && method === 'PATCH') {
        if (!isStaff) return json({ error: 'Staff access required.' }, 403, cors);
        const id = path.slice('/api/store/categories/'.length);
        const d = await readBody(req);
        await env.DB.prepare('UPDATE categories SET name = COALESCE(?, name), description = COALESCE(?, description), image = COALESCE(?, image), discountPercent = COALESCE(?, discountPercent) WHERE id = ?')
          .bind(d.name ?? null, d.description ?? null, d.image ?? null, d.discountPercent ?? null, id).run();
        return json({ ok: true }, 200, cors);
      }

      /* ============ EMAIL SETTINGS & LOGS ============ */
      if (path === '/api/email/settings' && method === 'GET') {
        return json((await getKv(env, 'email_settings')) || null, 200, cors);
      }
      if (path === '/api/email/settings' && method === 'PUT') {
        if (!isAdmin) return json({ error: 'Admin access required.' }, 403, cors);
        const body = await readBody(req);
        await putKv(env, 'email_settings', body, auth.name);
        await audit(env, auth.id, auth.name, 'Updated company email & OTP security settings', 'email');
        return json(body, 200, cors);
      }
      if (path === '/api/email/logs' && method === 'GET') {
        if (!isStaff) return json({ error: 'Staff access required.' }, 403, cors);
        const res = await env.DB.prepare('SELECT * FROM email_logs ORDER BY createdAt DESC LIMIT 200').all();
        return json(res.results || [], 200, cors);
      }
      if (path === '/api/email/send' && method === 'POST') {
        const d = await readBody(req);
        const status = await deliverEmail(env, d.toEmail, d.subject, d.body, d.event || 'manual', d.ccEmail || '');
        return json({ status, fromEmail: (await getEmailCfg(env)).fromEmail, toEmail: d.toEmail, subject: d.subject, body: d.body, event: d.event || 'manual', createdAt: new Date().toISOString() }, 201, cors);
      }

      /* ============ STAFF & USERS ============ */
      if (!isStaff) return json({ error: 'Staff access required.' }, 403, cors);

      if (path === '/api/users' && method === 'GET') {
        const res = await env.DB.prepare('SELECT * FROM users ORDER BY joinedAt DESC').all();
        return json((res.results || []).map(serializeUser), 200, cors);
      }
      if (path === '/api/users' && method === 'POST') {
        const d = await readBody(req);
        if ((d.role || 'CUSTOMER') !== 'CUSTOMER' && !isAdmin) return json({ error: 'Only Admin can create staff roles.' }, 403, cors);
        const email = String(d.email || '').trim().toLowerCase() || `offline-${String(d.phone || Date.now()).replace(/\D/g, '')}@adityadecor.local`;
        const id = uid('usr');
        const pwHash = await hashPassword(String(d.password || 'user123'));
        await env.DB.prepare(
          `INSERT INTO users (id, name, email, passwordHash, role, status, phone, city, address, companyName, gstin, pan, stateName, stateCode, pincode, source, notes, customPermissionsJson, vendorId, accountActivated)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`
        ).bind(id, d.name, email, pwHash, d.role || 'CUSTOMER', d.status || 'ACTIVE', d.phone || '', d.city || '', d.address || '', d.companyName || '', String(d.gstin || '').toUpperCase(), String(d.pan || '').toUpperCase(), d.stateName || '', d.stateCode || '', d.pincode || '', d.source || 'ONLINE', d.notes || '', d.customPermissions ? JSON.stringify(d.customPermissions) : null, d.vendorId || null).run();
        const created = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first<any>();
        await audit(env, auth.id, auth.name, `Created user ${email} (${d.role || 'CUSTOMER'})`, 'users');
        return json(serializeUser(created), 201, cors);
      }
      if (path.match(/^\/api\/users\/[^/]+\/send-activation-otp$/) && method === 'POST') {
        if (!isAdmin) return json({ error: 'Admin access required.' }, 403, cors);
        const userId = path.split('/')[3];
        const target = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(userId).first<any>();
        if (!target) return json({ error: 'User not found.' }, 404, cors);
        const cfg = await getEmailCfg(env);
        const code = generateOtp6();
        const chId = uid('otp');
        const expiresAt = Date.now() + 10 * 60 * 1000;
        await env.DB.prepare('INSERT INTO otp_tokens (id, userId, email, purpose, codeHash, expiresAt) VALUES (?, ?, ?, ?, ?, ?)').bind(chId, target.id, target.email, 'admin_activation', await sha256Hex(code), expiresAt).run();
        await deliverEmail(env, target.email, `Account Activation OTP: ${code} | ${cfg.senderName}`, `Hello,\n\nActivation OTP for ${target.name} (${target.role}): ${code}\n\nExpires in 10 minutes.`, 'account_activation_otp', cfg.adminNotifyEmail);
        return json({ challengeId: chId, email: target.email, name: target.name, role: target.role, expiresAt }, 200, cors);
      }
      if (path.match(/^\/api\/users\/[^/]+\/activate-with-otp$/) && method === 'POST') {
        if (!isAdmin) return json({ error: 'Admin access required.' }, 403, cors);
        const userId = path.split('/')[3];
        const { challengeId, code } = await readBody(req);
        const ch = await env.DB.prepare('SELECT * FROM otp_tokens WHERE id = ?').bind(String(challengeId || '')).first<any>();
        if (!ch || ch.userId !== userId || ch.purpose !== 'admin_activation' || ch.consumedAt) return json({ error: 'Invalid or already used OTP.' }, 401, cors);
        if (Number(ch.expiresAt) < Date.now()) return json({ error: 'Activation OTP expired.' }, 401, cors);
        if (!timingSafeEqual(ch.codeHash, await sha256Hex(String(code || '').trim()))) return json({ error: 'Incorrect OTP code.' }, 401, cors);
        const now = new Date().toISOString();
        await env.DB.prepare('UPDATE otp_tokens SET consumedAt = ? WHERE id = ?').bind(now, ch.id).run();
        await env.DB.prepare('UPDATE users SET accountActivated = 1, activatedAt = ? WHERE id = ?').bind(now, userId).run();
        const updated = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(userId).first<any>();
        await deliverEmail(env, updated.email, `Your Account Is Activated | ${(await getEmailCfg(env)).senderName}`, `Hi ${updated.name},\n\nYour account (${updated.role}) has been activated by Admin via Email OTP.`, 'account_activated');
        await audit(env, auth.id, auth.name, `Activated account ${updated.email} via Email OTP`, 'security');
        return json(serializeUser(updated), 200, cors);
      }
      if (path.match(/^\/api\/users\/[^/]+$/) && method === 'PATCH') {
        const id = path.split('/')[3];
        const d = await readBody(req);
        const fields = ['name', 'email', 'role', 'status', 'phone', 'city', 'address', 'companyName', 'gstin', 'pan', 'stateName', 'stateCode', 'pincode', 'source', 'notes', 'vendorId'];
        const sets: string[] = [];
        const vals: unknown[] = [];
        for (const k of fields) { if (d[k] !== undefined) { sets.push(`${k} = ?`); vals.push(d[k]); } }
        if (d.customPermissions !== undefined) { sets.push('customPermissionsJson = ?'); vals.push(d.customPermissions ? JSON.stringify(d.customPermissions) : null); }
        if (d.password) { sets.push('passwordHash = ?'); vals.push(await hashPassword(String(d.password))); }
        if (sets.length) await env.DB.prepare(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`).bind(...vals, id).run();
        const updated = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first<any>();
        return json(serializeUser(updated), 200, cors);
      }
      if (path.match(/^\/api\/users\/[^/]+$/) && method === 'DELETE') {
        if (!isAdmin) return json({ error: 'Admin access required.' }, 403, cors);
        const id = path.split('/')[3];
        if (id === auth.id) return json({ error: 'Cannot delete your own account.' }, 400, cors);
        await env.DB.prepare('DELETE FROM users WHERE id = ?').bind(id).run();
        return new Response(null, { status: 204, headers: cors });
      }

      /* ============ PRODUCTS ============ */
      if (path === '/api/products' && method === 'GET') {
        const res = await env.DB.prepare('SELECT * FROM products ORDER BY featured DESC, createdAt DESC').all();
        return json((res.results || []).map(serializeProduct), 200, cors);
      }
      if (path === '/api/products' && method === 'POST') {
        const d = await readBody(req);
        const id = uid('prd');
        await env.DB.prepare(
          `INSERT INTO products (id, sku, name, categoryId, vendorId, size, dimensions, material, mrp, price, costPrice, stock, lowStockThreshold, status, featured, badge, leadTime, warranty, image, colorsJson, addonsJson, description, highlightsJson)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).bind(id, d.sku, d.name, d.categoryId || 'home', d.vendorId || null, d.size || '20 ft', d.dimensions || '', d.material || '', Number(d.mrp || 0), Number(d.price || 0), Number(d.costPrice || 0), Number(d.stock || 0), Number(d.lowStockThreshold || 2), d.status || 'ACTIVE', d.featured ? 1 : 0, d.badge || '', d.leadTime || '14–18 days', d.warranty || '10 Years Structural', d.image || '/assets/home-container.jpg', JSON.stringify(d.colors || []), JSON.stringify(d.addons || []), d.description || '', JSON.stringify(d.highlights || [])).run();
        const created = await env.DB.prepare('SELECT * FROM products WHERE id = ?').bind(id).first<any>();
        return json(serializeProduct(created), 201, cors);
      }
      if (path === '/api/products/bulk-price' && method === 'POST') {
        const { scope, type, value } = await readBody(req);
        const val = Number(value || 0);
        const all = (await env.DB.prepare('SELECT id, categoryId, vendorId, price FROM products').all()).results || [];
        for (const p of all as any[]) {
          const match = scope === 'all' || (String(scope).startsWith('cat:') && p.categoryId === String(scope).slice(4)) || (String(scope).startsWith('vnd:') && p.vendorId === String(scope).slice(4));
          if (!match) continue;
          const next = Math.max(100, type === 'pct' ? Math.round(Number(p.price) * (1 + val / 100)) : Math.round(Number(p.price) + val));
          await env.DB.prepare('UPDATE products SET price = ? WHERE id = ?').bind(next, p.id).run();
        }
        return json({ ok: true }, 200, cors);
      }
      if (path.match(/^\/api\/products\/[^/]+\/stock$/) && method === 'PATCH') {
        const id = path.split('/')[3];
        const { delta } = await readBody(req);
        await env.DB.prepare('UPDATE products SET stock = MAX(0, stock + ?) WHERE id = ?').bind(Number(delta || 0), id).run();
        const row = await env.DB.prepare('SELECT * FROM products WHERE id = ?').bind(id).first<any>();
        return json(serializeProduct(row), 200, cors);
      }
      if (path.match(/^\/api\/products\/[^/]+$/) && method === 'PATCH') {
        const id = path.split('/')[3];
        const d = await readBody(req);
        const map: Record<string, unknown> = { ...d };
        if (d.colors !== undefined) { map.colorsJson = JSON.stringify(d.colors); delete map.colors; }
        if (d.addons !== undefined) { map.addonsJson = JSON.stringify(d.addons); delete map.addons; }
        if (d.highlights !== undefined) { map.highlightsJson = JSON.stringify(d.highlights); delete map.highlights; }
        const cols = ['sku', 'name', 'categoryId', 'vendorId', 'size', 'dimensions', 'material', 'mrp', 'price', 'costPrice', 'stock', 'lowStockThreshold', 'status', 'featured', 'badge', 'leadTime', 'warranty', 'image', 'colorsJson', 'addonsJson', 'description', 'highlightsJson'];
        const sets: string[] = []; const vals: unknown[] = [];
        for (const k of cols) { if (map[k] !== undefined) { sets.push(`${k} = ?`); vals.push(typeof map[k] === 'boolean' ? (map[k] ? 1 : 0) : map[k]); } }
        if (sets.length) await env.DB.prepare(`UPDATE products SET ${sets.join(', ')} WHERE id = ?`).bind(...vals, id).run();
        const row = await env.DB.prepare('SELECT * FROM products WHERE id = ?').bind(id).first<any>();
        return json(serializeProduct(row), 200, cors);
      }
      if (path.match(/^\/api\/products\/[^/]+$/) && method === 'DELETE') {
        await env.DB.prepare('DELETE FROM products WHERE id = ?').bind(path.split('/')[3]).run();
        return new Response(null, { status: 204, headers: cors });
      }

      /* ============ ORDERS (STAFF) ============ */
      if (path === '/api/orders' && method === 'GET') {
        return json(await loadOrdersWithItems(env), 200, cors);
      }
      if (path === '/api/orders/manual' && method === 'POST') {
        const d = await readBody(req);
        const id = uid('ord');
        const orderNumber = 'ORD-2026-' + String(Math.floor(4100 + Math.random() * 5800));
        const now = new Date().toISOString();
        const items: any[] = d.items || [];
        let subtotal = 0;
        const lines: any[] = [];
        for (const it of items) {
          const p = await env.DB.prepare('SELECT name, price FROM products WHERE id = ?').bind(it.productId).first<any>();
          const qty = Math.max(1, Number(it.qty || 1));
          const unitPrice = it.unitPrice !== undefined ? Number(it.unitPrice) : Number(p?.price || 0);
          subtotal += unitPrice * qty;
          lines.push({ id: uid('oi'), productId: it.productId, name: p?.name || 'Item', color: it.color || 'Standard', unitPrice, qty });
          await env.DB.prepare('UPDATE products SET stock = MAX(0, stock - ?) WHERE id = ?').bind(qty, it.productId).run();
        }
        const discount = Math.min(subtotal, Number(d.discount || 0));
        const taxable = Math.max(0, subtotal - discount);
        const tax = Math.round((taxable * Number(d.taxRate ?? 18)) / 100);
        const shipping = Number(d.shipping || 0);
        const total = taxable + tax + shipping;
        const events = [{ id: uid('trk'), status: d.status || 'CONFIRMED', location: String(d.orderSource || 'OFFLINE_STORE').replace(/_/g, ' '), note: `Order created (${d.orderSource || 'OFFLINE_STORE'}).`, timestamp: now, updatedBy: auth.name }];
        await env.DB.prepare(
          `INSERT INTO orders (id, orderNumber, userId, customerName, customerEmail, customerPhone, customerGstin, shippingAddress, subtotal, discount, couponCode, tax, shipping, total, paymentMethod, paymentStatus, status, orderSource, notes, trackingLocation, trackingEventsJson, createdAt)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).bind(id, orderNumber, d.userId || null, d.customerName || '', d.customerEmail || '', d.customerPhone || '', String(d.customerGstin || '').toUpperCase(), d.shippingAddress || '', subtotal, discount, String(d.couponCode || '').toUpperCase(), tax, shipping, total, d.paymentMethod || 'Cash', d.paymentStatus || 'PENDING', d.status || 'CONFIRMED', d.orderSource || 'OFFLINE_STORE', d.notes || '', String(d.orderSource || 'OFFLINE_STORE').replace(/_/g, ' '), JSON.stringify(events), now).run();
        for (const l of lines) await env.DB.prepare('INSERT INTO order_items (id, orderId, productId, name, color, addonsJson, unitPrice, qty) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(l.id, id, l.productId, l.name, l.color, '[]', l.unitPrice, l.qty).run();
        const [created] = await loadOrdersWithItems(env, 'WHERE id = ?', [id]);
        return json(created, 201, cors);
      }
      if (path.match(/^\/api\/orders\/[^/]+$/) && method === 'PATCH') {
        const id = path.split('/')[3];
        const d = await readBody(req);
        const cols = ['customerName', 'customerEmail', 'customerPhone', 'customerGstin', 'shippingAddress', 'orderSource', 'paymentMethod', 'paymentStatus', 'status', 'discount', 'shipping', 'tax', 'subtotal', 'total', 'notes', 'courierName', 'trackingNumber', 'trackingUrl', 'estimatedDelivery', 'trackingLocation'];
        const sets: string[] = []; const vals: unknown[] = [];
        for (const k of cols) { if (d[k] !== undefined) { sets.push(`${k} = ?`); vals.push(d[k]); } }
        if (d.trackingEvents !== undefined) { sets.push('trackingEventsJson = ?'); vals.push(JSON.stringify(d.trackingEvents)); }
        if (sets.length) await env.DB.prepare(`UPDATE orders SET ${sets.join(', ')} WHERE id = ?`).bind(...vals, id).run();
        const [updated] = await loadOrdersWithItems(env, 'WHERE id = ?', [id]);
        return json(updated, 200, cors);
      }
      if (path.match(/^\/api\/orders\/[^/]+$/) && method === 'DELETE') {
        await env.DB.prepare('DELETE FROM orders WHERE id = ?').bind(path.split('/')[3]).run();
        return new Response(null, { status: 204, headers: cors });
      }

      /* ============ VENDORS & QUOTES ============ */
      if (path === '/api/vendors' && method === 'GET') {
        return json((await env.DB.prepare('SELECT * FROM vendors ORDER BY joinedAt DESC').all()).results || [], 200, cors);
      }
      if (path === '/api/vendors' && method === 'POST') {
        const d = await readBody(req);
        const id = uid('vnd');
        await env.DB.prepare('INSERT INTO vendors (id, name, contactPerson, email, phone, city, address, gstin, pan, stateName, stateCode, pincode, specialty, commissionPercent, status, upiRef) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
          .bind(id, d.name, d.contactPerson || d.name, d.email, d.phone || '', d.city || '', d.address || '', String(d.gstin || '').toUpperCase(), String(d.pan || '').toUpperCase(), d.stateName || '', d.stateCode || '', d.pincode || '', d.specialty || '', Number(d.commissionPercent || 12), d.status || 'ACTIVE', d.upiRef || '').run();
        return json(await env.DB.prepare('SELECT * FROM vendors WHERE id = ?').bind(id).first(), 201, cors);
      }
      if (path.match(/^\/api\/vendors\/[^/]+\/settle$/) && method === 'POST') {
        const id = path.split('/')[3];
        await env.DB.prepare('UPDATE vendors SET totalPayout = totalPayout + pendingPayout, pendingPayout = 0 WHERE id = ?').bind(id).run();
        return json(await env.DB.prepare('SELECT * FROM vendors WHERE id = ?').bind(id).first(), 200, cors);
      }
      if (path.match(/^\/api\/vendors\/[^/]+$/) && method === 'PATCH') {
        const id = path.split('/')[3];
        const d = await readBody(req);
        const cols = ['name', 'contactPerson', 'email', 'phone', 'city', 'address', 'gstin', 'pan', 'stateName', 'stateCode', 'pincode', 'specialty', 'commissionPercent', 'status', 'upiRef', 'totalPayout', 'pendingPayout'];
        const sets: string[] = []; const vals: unknown[] = [];
        for (const k of cols) { if (d[k] !== undefined) { sets.push(`${k} = ?`); vals.push(d[k]); } }
        if (sets.length) await env.DB.prepare(`UPDATE vendors SET ${sets.join(', ')} WHERE id = ?`).bind(...vals, id).run();
        return json(await env.DB.prepare('SELECT * FROM vendors WHERE id = ?').bind(id).first(), 200, cors);
      }
      if (path.match(/^\/api\/vendors\/[^/]+$/) && method === 'DELETE') {
        await env.DB.prepare('DELETE FROM vendors WHERE id = ?').bind(path.split('/')[3]).run();
        return new Response(null, { status: 204, headers: cors });
      }

      if (path === '/api/vendor-quotes' && method === 'GET') {
        return json((await env.DB.prepare('SELECT * FROM vendor_quotes ORDER BY createdAt DESC').all()).results || [], 200, cors);
      }
      if (path === '/api/vendor-quotes' && method === 'POST') {
        const d = await readBody(req);
        const id = uid('vq');
        const num = 'VQ-2026-' + Math.floor(100 + Math.random() * 899);
        await env.DB.prepare('INSERT INTO vendor_quotes (id, quoteNumber, vendorId, vendorName, productId, productName, categoryId, size, image, description, unitPrice, proposedQty, notes, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
          .bind(id, num, d.vendorId || auth.vendorId || '', d.vendorName || auth.name, d.productId || null, d.productName, d.categoryId || 'home', d.size || '20 ft', d.image || '/assets/home-container.jpg', d.description || '', Number(d.unitPrice || 0), Number(d.proposedQty || 1), d.notes || '', 'PENDING').run();
        return json(await env.DB.prepare('SELECT * FROM vendor_quotes WHERE id = ?').bind(id).first(), 201, cors);
      }
      if (path.match(/^\/api\/vendor-quotes\/[^/]+\/approve$/) && method === 'POST') {
        if (!isAdmin) return json({ error: 'Admin access required.' }, 403, cors);
        const id = path.split('/')[3];
        const { approvedQty, sellingPrice, adminNote } = await readBody(req);
        const q = await env.DB.prepare('SELECT * FROM vendor_quotes WHERE id = ?').bind(id).first<any>();
        if (!q) return json({ error: 'Quote not found.' }, 404, cors);
        const qty = Math.max(1, Number(approvedQty || 1));
        await env.DB.prepare("UPDATE vendor_quotes SET status = 'APPROVED', approvedQty = ?, adminNote = ? WHERE id = ?").bind(qty, adminNote || '', id).run();
        await env.DB.prepare('UPDATE vendors SET pendingPayout = pendingPayout + ? WHERE id = ?').bind(qty * Number(q.unitPrice), q.vendorId).run();
        if (q.productId) {
          await env.DB.prepare('UPDATE products SET stock = stock + ? WHERE id = ?').bind(qty, q.productId).run();
        } else {
          await env.DB.prepare('INSERT INTO products (id, sku, name, categoryId, vendorId, size, mrp, price, costPrice, stock, status, image, description) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
            .bind(uid('prd'), `VQ-${Date.now().toString().slice(-5)}`, q.productName, q.categoryId, q.vendorId, q.size, Math.round(Number(sellingPrice || q.unitPrice * 1.38) * 1.15), Number(sellingPrice || q.unitPrice * 1.38), Number(q.unitPrice), qty, 'ACTIVE', q.image, q.description).run();
        }
        return json({ ok: true }, 200, cors);
      }
      if (path.match(/^\/api\/vendor-quotes\/[^/]+\/deny$/) && method === 'POST') {
        if (!isAdmin) return json({ error: 'Admin access required.' }, 403, cors);
        const id = path.split('/')[3];
        const { adminNote } = await readBody(req);
        await env.DB.prepare("UPDATE vendor_quotes SET status = 'DENIED', adminNote = ? WHERE id = ?").bind(adminNote || '', id).run();
        return json({ ok: true }, 200, cors);
      }

      /* ============ CONTACTS, COUPONS, REVIEWS, ANALYTICS ============ */
      if (path === '/api/contacts' && method === 'GET') {
        return json((await env.DB.prepare('SELECT * FROM contacts ORDER BY createdAt DESC').all()).results || [], 200, cors);
      }
      if (path.match(/^\/api\/contacts\/[^/]+$/) && method === 'PATCH') {
        const id = path.split('/')[3];
        const d = await readBody(req);
        const cols = ['name', 'email', 'phone', 'subject', 'message', 'status', 'adminNote'];
        const sets: string[] = []; const vals: unknown[] = [];
        for (const k of cols) { if (d[k] !== undefined) { sets.push(`${k} = ?`); vals.push(d[k]); } }
        if (sets.length) await env.DB.prepare(`UPDATE contacts SET ${sets.join(', ')} WHERE id = ?`).bind(...vals, id).run();
        return json(await env.DB.prepare('SELECT * FROM contacts WHERE id = ?').bind(id).first(), 200, cors);
      }
      if (path.match(/^\/api\/contacts\/[^/]+$/) && method === 'DELETE') {
        await env.DB.prepare('DELETE FROM contacts WHERE id = ?').bind(path.split('/')[3]).run();
        return new Response(null, { status: 204, headers: cors });
      }

      if (path === '/api/coupons' && method === 'GET') {
        return json(((await env.DB.prepare('SELECT * FROM coupons ORDER BY createdAt DESC').all()).results || []).map((c: any) => ({ ...c, active: Boolean(c.active) })), 200, cors);
      }
      if (path === '/api/coupons' && method === 'POST') {
        const d = await readBody(req);
        const id = uid('cpn');
        await env.DB.prepare('INSERT INTO coupons (id, code, description, type, value, minOrder, maxDiscount, categoryScope, usageLimit, active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)')
          .bind(id, String(d.code || '').toUpperCase(), d.description || '', d.type || 'PERCENT', Number(d.value || 10), Number(d.minOrder || 0), Number(d.maxDiscount || 50000), d.categoryScope || 'all', Number(d.usageLimit || 100)).run();
        return json(await env.DB.prepare('SELECT * FROM coupons WHERE id = ?').bind(id).first(), 201, cors);
      }

      if (path === '/api/reviews' && method === 'GET') {
        return json((await env.DB.prepare('SELECT * FROM reviews ORDER BY createdAt DESC').all()).results || [], 200, cors);
      }
      if (path.match(/^\/api\/reviews\/[^/]+$/) && method === 'PATCH') {
        const d = await readBody(req);
        await env.DB.prepare('UPDATE reviews SET status = ? WHERE id = ?').bind(d.status, path.split('/')[3]).run();
        return json({ ok: true }, 200, cors);
      }

      if (path === '/api/analytics/overview' && method === 'GET') {
        const since = new Date(Date.now() - 35 * 86400000).toISOString();
        const logs = await env.DB.prepare('SELECT * FROM audit_logs WHERE createdAt >= ? ORDER BY createdAt DESC LIMIT 500').bind(since).all();
        return json({ auditLogs: logs.results || [] }, 200, cors);
      }

      return json({ error: `Route not found: ${method} ${path}` }, 404, cors);
    } catch (err: any) {
      console.log(JSON.stringify({ level: 'error', path, method, message: err?.message || String(err) }));
      return json({ error: err?.message || 'Internal server error' }, 500, cors);
    }
  }
};
