export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP';
export type UserRole = 'ADMIN' | 'MANAGER' | 'SUPERVISOR' | 'TELECALLER' | 'DESIGNER' | 'VENDOR' | 'CUSTOMER';
export type OrderSource = 'ONLINE' | 'OFFLINE_STORE' | 'PHONE_CALL' | 'WHATSAPP' | 'REFERRAL' | 'OTHER';

export type PermissionKey =
  | 'dashboard.view'
  | 'products.view' | 'products.manage' | 'inventory.manage' | 'pricing.manage' | 'discounts.manage'
  | 'vendors.manage' | 'vendor_quotes.view' | 'vendor_quotes.approve' | 'payouts.view'
  | 'orders.view' | 'orders.create' | 'orders.manage'
  | 'customers.view' | 'customers.create' | 'customers.manage'
  | 'contacts.manage'
  | 'staff.manage' | 'roles.manage'
  | 'designer.edit' | 'categories.manage' | 'reviews.manage'
  | 'settings.manage' | 'audit.view';

export type RolePermissionsMap = Record<UserRole, PermissionKey[]>;

export interface StoreSetting {
  storeName: string;
  tagline: string;
  announcement: string;
  showAnnouncement: boolean;
  currency: CurrencyCode;
  taxRate: number;
  shippingFee: number;
  freeShippingThreshold: number;
  contactEmail: string;
  contactPhone: string;
  address: string;
  accentColor: string;
  storeStatus: 'open' | 'paused';
  globalDiscountPercent: number;
  heroTitle: string;
  heroSubtitle: string;
  footerNote: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  discountPercent: number;
  active: boolean;
  productCount?: number;
}

export interface Vendor {
  id: string;
  name: string;
  contactPerson: string;
  email: string;
  phone: string;
  city: string;
  address?: string;
  gstin?: string;
  pan?: string;
  stateName?: string;
  stateCode?: string;
  pincode?: string;
  specialty: string;
  commissionPercent: number;
  rating: number;
  status: 'ACTIVE' | 'PENDING' | 'PAUSED';
  totalPayout: number;
  pendingPayout: number;
  upiRef: string;
  joinedAt?: string;
}

export interface ProductColor {
  name: string;
  hex: string;
}

export interface ProductAddon {
  id: string;
  name: string;
  price: number;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  categoryId: string;
  vendorId: string | null;
  vendor?: { id: string; name: string; city: string } | null;
  size: string;
  dimensions: string;
  material: string;
  mrp: number;
  price: number;
  costPrice?: number;
  stock: number;
  lowStockThreshold: number;
  status: 'ACTIVE' | 'DRAFT' | 'OUT_OF_STOCK';
  featured: boolean;
  badge: string;
  rating: number;
  reviewsCount: number;
  leadTime: string;
  warranty: string;
  image: string;
  colors: ProductColor[];
  addons: ProductAddon[];
  description: string;
  highlights: string[];
}

export interface Coupon {
  id: string;
  code: string;
  description: string;
  type: 'PERCENT' | 'FIXED';
  value: number;
  minOrder: number;
  maxDiscount: number;
  categoryScope: string;
  usageLimit: number;
  usedCount: number;
  expiresAt: string | null;
  active: boolean;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: 'ACTIVE' | 'VIP' | 'BLOCKED';
  phone: string;
  city: string;
  address?: string;
  companyName?: string;
  gstin?: string;
  pan?: string;
  stateName?: string;
  stateCode?: string;
  pincode?: string;
  source?: string;
  notes?: string;
  customPermissions?: PermissionKey[] | null;
  vendorId: string | null;
  totalOrders?: number;
  totalSpent?: number;
  accountActivated?: boolean;
  activatedAt?: string | null;
  joinedAt?: string;
}

export interface OrderItem {
  id?: string;
  productId: string;
  name: string;
  color: string;
  addons: string[];
  unitPrice: number;
  qty: number;
}

export interface OrderTrackingEvent {
  id: string;
  status: Order['status'];
  location: string;
  note: string;
  timestamp: string;
  updatedBy?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId?: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerGstin?: string;
  shippingAddress: string;
  subtotal: number;
  discount: number;
  couponCode: string;
  tax: number;
  shipping: number;
  total: number;
  paymentMethod: string;
  paymentStatus: 'PENDING' | 'PARTIAL' | 'PAID' | 'REFUNDED';
  status: 'PENDING' | 'CONFIRMED' | 'MANUFACTURING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';
  orderSource?: OrderSource;
  notes: string;
  courierName?: string;
  trackingNumber?: string;
  trackingUrl?: string;
  estimatedDelivery?: string;
  trackingLocation?: string;
  trackingEvents?: OrderTrackingEvent[];
  createdAt: string;
  items: OrderItem[];
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  vendorId: string;
  productId: string;
  vendor?: { name: string };
  product?: { name: string; sku: string };
  qty: number;
  unitCost: number;
  status: 'ORDERED' | 'RECEIVED' | 'CANCELLED';
  expectedDate: string | null;
  createdAt: string;
}

export interface Quote {
  id: string;
  quoteNumber: string;
  name: string;
  email: string;
  phone: string;
  spaceType: string;
  size: string;
  budget: string;
  message: string;
  status: 'NEW' | 'QUOTED' | 'APPROVED' | 'CLOSED';
  quotedAmount: number;
  adminNote: string;
  createdAt: string;
}

export interface Review {
  id: string;
  productId: string;
  product?: { name: string };
  author: string;
  rating: number;
  comment: string;
  status: 'PENDING' | 'APPROVED' | 'HIDDEN';
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actor: string;
  action: string;
  category: string;
  createdAt: string;
}

export interface NavMenuItem {
  label: string;
  href: string;
  visible: boolean;
}

export interface PageTheme {
  accentColor: string;
  canvasColor: string;
  inkColor: string;
  displayFont: string;
  buttonRadius: 'pill' | 'rounded' | 'sharp';
}

export interface PageContent {
  brandLogoLetter: string;
  brandLogoUrl: string;
  brandSubtext: string;
  navItems: NavMenuItem[];
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImage: string;
  heroPrimaryCta: string;
  heroSecondaryCta: string;
  heroStats: Array<{ value: string; label: string }>;
  categoriesEyebrow: string;
  categoriesTitle: string;
  categoriesSubtitle: string;
  catalogEyebrow: string;
  catalogTitle: string;
  catalogSubtitle: string;
  pillars: Array<{ title: string; desc: string }>;
  quoteEyebrow: string;
  quoteTitle: string;
  quoteSubtitle: string;
  quoteBullets: string[];
  quoteButtonText: string;
  reviewsEyebrow: string;
  reviewsTitle: string;
  theme: PageTheme;
}

export interface Promotion {
  id: string;
  title: string;
  subtitle: string;
  bannerImage: string;
  ctaText: string;
  ctaLink: string;
  discountPercent: number;
  categoryScope: string;
  couponCode: string;
  startsAt?: string | null;
  endsAt?: string | null;
  active: boolean;
  showBanner: boolean;
}

export interface ContactQuery {
  id: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  status: 'NEW' | 'IN_PROGRESS' | 'RESOLVED';
  adminNote: string;
  createdAt: string;
}

export interface VendorQuote {
  id: string;
  quoteNumber: string;
  vendorId: string;
  vendorName: string;
  productId?: string | null;
  productName: string;
  categoryId: string;
  size: string;
  image: string;
  description: string;
  unitPrice: number;
  proposedQty: number;
  approvedQty: number;
  notes: string;
  status: 'PENDING' | 'APPROVED' | 'DENIED';
  adminNote: string;
  createdAt: string;
}

export interface CartItem {
  key: string;
  productId: string;
  name: string;
  image: string;
  color: string;
  addonIds: string[];
  addonNames: string[];
  unitPrice: number;
  qty: number;
}

export type InvoiceDocType =
  | 'TAX_INVOICE'
  | 'EWAY_BILL'
  | 'PROFORMA'
  | 'DELIVERY_CHALLAN'
  | 'CREDIT_NOTE'
  | 'DEBIT_NOTE'
  | 'QUOTATION';

export type DocBlockType = 'text' | 'image' | 'badge' | 'divider' | 'box';
export type DocBlockPlacement = 'above_header' | 'after_header' | 'after_party' | 'after_table' | 'footer' | 'floating';
export type DocSectionKey = 'header' | 'party' | 'table' | 'summary' | 'footer';
export type DocHeaderLayout = 'split-right' | 'split-left' | 'stacked' | 'centered';

export interface DocCustomBlock {
  id: string;
  type: DocBlockType;
  content: string;
  title?: string;
  placement: DocBlockPlacement;
  align: 'left' | 'center' | 'right';
  color: string;
  bgColor: string;
  fontSize: number;
  bold?: boolean;
  italic?: boolean;
  bordered?: boolean;
  widthPx?: number;
  x?: number;
  y?: number;
  rotate?: number;
  opacity?: number;
}

export interface DocTypeConfig {
  subtitle: string;
  terms: string;
  extraNote: string;
  validityLabel: string;
  headerLayout?: DocHeaderLayout;
  sectionOrder?: DocSectionKey[];
  customBlocks?: DocCustomBlock[];
}

export interface InvoiceTemplate {
  companyName: string;
  motto: string;
  logoUrl: string;
  gstin: string;
  pan: string;
  cin: string;
  phone: string;
  email: string;
  address: string;
  stateName: string;
  stateCode: string;
  bankName: string;
  accountHolder: string;
  accountNumber: string;
  ifsc: string;
  upiId: string;
  accentColor: string;
  layout: 'classic' | 'modern' | 'minimal';
  signatoryLabel: string;
  terms: string;
  footerNote: string;
  showLogo: boolean;
  showMotto: boolean;
  showGstin: boolean;
  showCustomerGstin: boolean;
  showHsn: boolean;
  showBankDetails: boolean;
  showSignature: boolean;
  showTerms: boolean;
  showChannel: boolean;
  docConfigs?: Partial<Record<InvoiceDocType, DocTypeConfig>>;
}

export interface BillingDocItem {
  name: string;
  hsnCode: string;
  color?: string;
  qty: number;
  unitPrice: number;
  taxPercent: number;
}

export interface BillingDocument {
  id: string;
  docNumber: string;
  docType: InvoiceDocType;
  linkedOrderId?: string | null;
  linkedOrderNumber?: string;
  docDate: string;
  dueDate?: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerAddress: string;
  customerGstin: string;
  placeOfSupply: string;
  orderSource?: string;
  taxMode: 'INTRA' | 'INTER';
  paymentTerms: string;
  paymentMethod: string;
  ewayBillNo: string;
  ewayValidUntil: string;
  vehicleNo: string;
  transporterName: string;
  transporterId: string;
  lrNumber: string;
  distanceKm: string;
  supplyType: string;
  reason?: string;
  originalRefNo?: string;
  originalRefDate?: string;
  driverName?: string;
  driverPhone?: string;
  vehicleType?: string;
  validDays?: string;
  paymentSchedule?: string;
  deliveryTime?: string;
  warrantyNote?: string;
  copyLabel?: string;
  items: BillingDocItem[];
  discount: number;
  shipping: number;
  subtotal: number;
  tax: number;
  total: number;
  notes: string;
  status: 'DRAFT' | 'ISSUED' | 'PAID' | 'CANCELLED';
  createdAt: string;
}

export interface EmailTriggers {
  orderPlaced: boolean;
  orderStatusChanged: boolean;
  paymentStatusChanged: boolean;
  invoiceGenerated: boolean;
  customerSignup: boolean;
  vendorQuoteDecision: boolean;
  vendorPayoutSettled: boolean;
  contactUpdates: boolean;
}

export interface EmailTemplate {
  subject: string;
  body: string;
}

export interface EmailSettings {
  senderName: string;
  fromEmail: string;
  replyToEmail: string;
  adminNotifyEmail: string;
  ccAdminOnOrders: boolean;
  smtpHost: string;
  smtpPort: number;
  smtpUser: string;
  provider: 'preview' | 'resend' | 'smtp';
  autoSendEnabled: boolean;
  emailActivated?: boolean;
  requireStaffOtp?: boolean;
  requireAdminActivationOtp?: boolean;
  triggers: EmailTriggers;
  templates?: Partial<Record<keyof EmailTriggers, EmailTemplate>>;
  signature: string;
}

export interface OtpChallengeInfo {
  challengeId: string;
  email: string;
  name: string;
  role: UserRole;
  purpose: 'staff_login' | 'admin_activation';
  expiresAt: number;
  previewOtp?: string;
}

export interface EmailLogEntry {
  id: string;
  fromEmail: string;
  toEmail: string;
  ccEmail: string;
  subject: string;
  body: string;
  event: string;
  status: 'SENT' | 'LOGGED' | 'FAILED';
  createdAt: string;
}
