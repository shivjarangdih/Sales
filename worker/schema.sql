-- Aditya Decor — Cloudflare D1 (SQLite) Complete Schema
-- Apply with: cf d1 raw <database> --file worker/schema.sql (or paste in D1 Console)

CREATE TABLE IF NOT EXISTS store_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  storeName TEXT NOT NULL DEFAULT 'Aditya Decor',
  tagline TEXT NOT NULL DEFAULT 'Architectural Decoration Containers',
  announcement TEXT NOT NULL DEFAULT '',
  showAnnouncement INTEGER NOT NULL DEFAULT 1,
  currency TEXT NOT NULL DEFAULT 'INR',
  taxRate REAL NOT NULL DEFAULT 18,
  shippingFee REAL NOT NULL DEFAULT 12000,
  freeShippingThreshold REAL NOT NULL DEFAULT 250000,
  contactEmail TEXT NOT NULL DEFAULT 'hello@adityadecor.in',
  contactPhone TEXT NOT NULL DEFAULT '+91 98200 44120',
  address TEXT NOT NULL DEFAULT 'Plot 14, Design District, Gurugram, Haryana 122002',
  accentColor TEXT NOT NULL DEFAULT '#b8864b',
  storeStatus TEXT NOT NULL DEFAULT 'open',
  globalDiscountPercent REAL NOT NULL DEFAULT 0,
  heroTitle TEXT NOT NULL DEFAULT '',
  heroSubtitle TEXT NOT NULL DEFAULT '',
  footerNote TEXT NOT NULL DEFAULT '© 2026 Aditya Decor',
  updatedAt TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS kv_documents (
  id TEXT PRIMARY KEY,
  contentJson TEXT NOT NULL,
  updatedBy TEXT NOT NULL DEFAULT 'System',
  updatedAt TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS role_permissions (
  role TEXT PRIMARY KEY,
  permissionsJson TEXT NOT NULL,
  updatedBy TEXT NOT NULL DEFAULT 'System',
  updatedAt TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  image TEXT NOT NULL DEFAULT '/assets/home-container.jpg',
  discountPercent REAL NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  sortOrder INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS vendors (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  contactPerson TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  gstin TEXT NOT NULL DEFAULT '',
  pan TEXT NOT NULL DEFAULT '',
  stateName TEXT NOT NULL DEFAULT '',
  stateCode TEXT NOT NULL DEFAULT '',
  pincode TEXT NOT NULL DEFAULT '',
  specialty TEXT NOT NULL DEFAULT '',
  commissionPercent REAL NOT NULL DEFAULT 12,
  rating REAL NOT NULL DEFAULT 4.8,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  totalPayout REAL NOT NULL DEFAULT 0,
  pendingPayout REAL NOT NULL DEFAULT 0,
  upiRef TEXT NOT NULL DEFAULT '',
  joinedAt TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  passwordHash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'CUSTOMER',
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  phone TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  companyName TEXT NOT NULL DEFAULT '',
  gstin TEXT NOT NULL DEFAULT '',
  pan TEXT NOT NULL DEFAULT '',
  stateName TEXT NOT NULL DEFAULT '',
  stateCode TEXT NOT NULL DEFAULT '',
  pincode TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'ONLINE',
  notes TEXT NOT NULL DEFAULT '',
  customPermissionsJson TEXT,
  vendorId TEXT REFERENCES vendors(id) ON DELETE SET NULL,
  totalOrders INTEGER NOT NULL DEFAULT 0,
  totalSpent REAL NOT NULL DEFAULT 0,
  accountActivated INTEGER NOT NULL DEFAULT 1,
  activatedAt TEXT,
  joinedAt TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  sku TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  categoryId TEXT NOT NULL REFERENCES categories(id),
  vendorId TEXT REFERENCES vendors(id) ON DELETE SET NULL,
  size TEXT NOT NULL,
  dimensions TEXT NOT NULL DEFAULT '',
  material TEXT NOT NULL DEFAULT '',
  mrp REAL NOT NULL,
  price REAL NOT NULL,
  costPrice REAL NOT NULL DEFAULT 0,
  stock INTEGER NOT NULL DEFAULT 0,
  lowStockThreshold INTEGER NOT NULL DEFAULT 2,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  featured INTEGER NOT NULL DEFAULT 0,
  badge TEXT NOT NULL DEFAULT '',
  rating REAL NOT NULL DEFAULT 4.8,
  reviewsCount INTEGER NOT NULL DEFAULT 0,
  leadTime TEXT NOT NULL DEFAULT '14–18 days',
  warranty TEXT NOT NULL DEFAULT '10 Years Structural',
  image TEXT NOT NULL DEFAULT '/assets/home-container.jpg',
  colorsJson TEXT NOT NULL DEFAULT '[]',
  addonsJson TEXT NOT NULL DEFAULT '[]',
  description TEXT NOT NULL DEFAULT '',
  highlightsJson TEXT NOT NULL DEFAULT '[]',
  createdAt TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(categoryId);
CREATE INDEX IF NOT EXISTS idx_products_vendor ON products(vendorId);

CREATE TABLE IF NOT EXISTS coupons (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  type TEXT NOT NULL DEFAULT 'PERCENT',
  value REAL NOT NULL,
  minOrder REAL NOT NULL DEFAULT 0,
  maxDiscount REAL NOT NULL DEFAULT 0,
  categoryScope TEXT NOT NULL DEFAULT 'all',
  usageLimit INTEGER NOT NULL DEFAULT 0,
  usedCount INTEGER NOT NULL DEFAULT 0,
  expiresAt TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  createdAt TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  orderNumber TEXT NOT NULL UNIQUE,
  userId TEXT REFERENCES users(id) ON DELETE SET NULL,
  customerName TEXT NOT NULL,
  customerEmail TEXT NOT NULL,
  customerPhone TEXT NOT NULL DEFAULT '',
  customerGstin TEXT NOT NULL DEFAULT '',
  shippingAddress TEXT NOT NULL DEFAULT '',
  subtotal REAL NOT NULL DEFAULT 0,
  discount REAL NOT NULL DEFAULT 0,
  couponCode TEXT NOT NULL DEFAULT '',
  tax REAL NOT NULL DEFAULT 0,
  shipping REAL NOT NULL DEFAULT 0,
  total REAL NOT NULL DEFAULT 0,
  paymentMethod TEXT NOT NULL DEFAULT 'UPI / Card',
  paymentStatus TEXT NOT NULL DEFAULT 'PENDING',
  status TEXT NOT NULL DEFAULT 'CONFIRMED',
  orderSource TEXT NOT NULL DEFAULT 'ONLINE',
  notes TEXT NOT NULL DEFAULT '',
  courierName TEXT NOT NULL DEFAULT '',
  trackingNumber TEXT NOT NULL DEFAULT '',
  trackingUrl TEXT NOT NULL DEFAULT '',
  estimatedDelivery TEXT NOT NULL DEFAULT '',
  trackingLocation TEXT NOT NULL DEFAULT '',
  trackingEventsJson TEXT NOT NULL DEFAULT '[]',
  createdAt TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(userId);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_tracking ON orders(trackingNumber);

CREATE TABLE IF NOT EXISTS order_items (
  id TEXT PRIMARY KEY,
  orderId TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  productId TEXT NOT NULL,
  name TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT 'Standard',
  addonsJson TEXT NOT NULL DEFAULT '[]',
  unitPrice REAL NOT NULL,
  qty INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(orderId);

CREATE TABLE IF NOT EXISTS quotes (
  id TEXT PRIMARY KEY,
  quoteNumber TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  spaceType TEXT NOT NULL DEFAULT 'home',
  size TEXT NOT NULL DEFAULT 'Custom',
  budget TEXT NOT NULL DEFAULT 'TBD',
  message TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'NEW',
  quotedAmount REAL NOT NULL DEFAULT 0,
  adminNote TEXT NOT NULL DEFAULT '',
  createdAt TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  productId TEXT NOT NULL,
  author TEXT NOT NULL,
  rating INTEGER NOT NULL DEFAULT 5,
  comment TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'PENDING',
  createdAt TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS contacts (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  subject TEXT NOT NULL DEFAULT 'General Inquiry',
  message TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'NEW',
  adminNote TEXT NOT NULL DEFAULT '',
  createdAt TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS vendor_quotes (
  id TEXT PRIMARY KEY,
  quoteNumber TEXT NOT NULL UNIQUE,
  vendorId TEXT NOT NULL,
  vendorName TEXT NOT NULL,
  productId TEXT,
  productName TEXT NOT NULL,
  categoryId TEXT NOT NULL DEFAULT 'home',
  size TEXT NOT NULL DEFAULT '20 ft',
  image TEXT NOT NULL DEFAULT '/assets/home-container.jpg',
  description TEXT NOT NULL DEFAULT '',
  unitPrice REAL NOT NULL,
  proposedQty INTEGER NOT NULL DEFAULT 1,
  approvedQty INTEGER NOT NULL DEFAULT 0,
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'PENDING',
  adminNote TEXT NOT NULL DEFAULT '',
  createdAt TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS promotions (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  bannerImage TEXT NOT NULL DEFAULT '',
  ctaText TEXT NOT NULL DEFAULT '',
  ctaLink TEXT NOT NULL DEFAULT '#catalog',
  discountPercent REAL NOT NULL DEFAULT 0,
  categoryScope TEXT NOT NULL DEFAULT 'all',
  couponCode TEXT NOT NULL DEFAULT '',
  startsAt TEXT,
  endsAt TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  showBanner INTEGER NOT NULL DEFAULT 0,
  createdAt TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS billing_documents (
  id TEXT PRIMARY KEY,
  docNumber TEXT NOT NULL UNIQUE,
  docType TEXT NOT NULL DEFAULT 'TAX_INVOICE',
  linkedOrderId TEXT,
  linkedOrderNumber TEXT NOT NULL DEFAULT '',
  docDate TEXT NOT NULL,
  customerName TEXT NOT NULL DEFAULT '',
  customerGstin TEXT NOT NULL DEFAULT '',
  dataJson TEXT NOT NULL,
  total REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'ISSUED',
  createdAt TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS email_logs (
  id TEXT PRIMARY KEY,
  fromEmail TEXT NOT NULL,
  toEmail TEXT NOT NULL,
  ccEmail TEXT NOT NULL DEFAULT '',
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  event TEXT NOT NULL DEFAULT 'manual',
  status TEXT NOT NULL DEFAULT 'LOGGED',
  createdAt TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_email_logs_created ON email_logs(createdAt);

CREATE TABLE IF NOT EXISTS otp_tokens (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  purpose TEXT NOT NULL,
  codeHash TEXT NOT NULL,
  expiresAt INTEGER NOT NULL,
  consumedAt TEXT,
  createdAt TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_otp_user ON otp_tokens(userId);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  userId TEXT,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'general',
  createdAt TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(createdAt);
