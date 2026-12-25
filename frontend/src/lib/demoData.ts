import type {
  AuditLog,
  Category,
  ContactQuery,
  Coupon,
  Order,
  PageContent,
  Product,
  Promotion,
  PurchaseOrder,
  Quote,
  Review,
  StoreSetting,
  User,
  Vendor,
  VendorQuote
} from '../types';

export const DEMO_SETTINGS: StoreSetting = {
  storeName: 'Aditya Decor',
  tagline: 'Architectural Decoration Containers for Homes, Malls & Offices',
  announcement: 'Grand Launch Offer: Use code WELCOME10 for 10% off your first container order • Free delivery above ₹2,50,000',
  showAnnouncement: true,
  currency: 'INR',
  taxRate: 18,
  shippingFee: 12000,
  freeShippingThreshold: 250000,
  contactEmail: 'hello@adityadecor.in',
  contactPhone: '+91 98200 44120',
  address: 'Plot 14, Design District, Gurugram, Haryana 122002',
  accentColor: '#b8864b',
  storeStatus: 'open',
  globalDiscountPercent: 0,
  heroTitle: 'Spaces Reimagined in Architectural Steel.',
  heroSubtitle: 'Turnkey decorative containers tailored for luxury homes, vibrant shopping malls, and modern office campuses — built to install in days.',
  footerNote: '© 2026 Aditya Decor. Engineered for timeless spaces.'
};

export const DEMO_CATEGORIES: Category[] = [
  { id: 'home', name: 'Home Decor', slug: 'home', description: 'Garden studios, terrace lounges, poolside bars & guest suites.', image: '/assets/home-container.jpg', discountPercent: 0, active: true },
  { id: 'mall', name: 'Mall & Retail', slug: 'mall', description: 'Pop-up boutiques, atrium coffee kiosks & display pavilions.', image: '/assets/mall-container.jpg', discountPercent: 5, active: true },
  { id: 'office', name: 'Office Spaces', slug: 'office', description: 'Acoustic focus pods, boardroom suites & campus workspaces.', image: '/assets/office-container.jpg', discountPercent: 0, active: true },
  { id: 'addons', name: 'Decor Add-ons', slug: 'addons', description: 'Architectural lighting, planter walls, smart glazing & deck kits.', image: '/assets/garden-pavilion.jpg', discountPercent: 0, active: true }
];

export const DEMO_VENDORS: Vendor[] = [
  { id: 'vnd-1', name: 'Aether Steelworks', contactPerson: 'Rajesh Kulkarni', email: 'sales@aethersteel.in', phone: '+91 98111 22345', city: 'Pune', specialty: 'Structural Steel & Office Pods', commissionPercent: 12, rating: 4.9, status: 'ACTIVE', totalPayout: 1480000, pendingPayout: 185000, upiRef: 'aethersteel@icici' },
  { id: 'vnd-2', name: 'Timberline Modular', contactPerson: 'Meera Nair', email: 'meera@timberlinemod.in', phone: '+91 98450 67890', city: 'Bengaluru', specialty: 'Home Lounges & Cedar Cladding', commissionPercent: 10, rating: 4.8, status: 'ACTIVE', totalPayout: 960000, pendingPayout: 112000, upiRef: 'timberline@hdfcbank' },
  { id: 'vnd-3', name: 'Kroma Retail Pods', contactPerson: 'Vikram Sethi', email: 'partners@kromapods.in', phone: '+91 98712 33410', city: 'Mumbai', specialty: 'Mall Kiosks & Retail Showrooms', commissionPercent: 14, rating: 4.7, status: 'ACTIVE', totalPayout: 1220000, pendingPayout: 210000, upiRef: 'kromapods@axisbank' },
  { id: 'vnd-4', name: 'VerdeCraft Living', contactPerson: 'Ananya Deshmukh', email: 'hello@verdecraft.in', phone: '+91 99230 11902', city: 'Hyderabad', specialty: 'Biophilic Walls & Decor Add-ons', commissionPercent: 15, rating: 4.6, status: 'PENDING', totalPayout: 310000, pendingPayout: 48000, upiRef: 'verdecraft@ybl' }
];

export const DEMO_PRODUCTS: Product[] = [
  {
    id: 'prd-1', sku: 'MC-HM-201', name: 'Veranda Sage Garden Studio', categoryId: 'home', vendorId: 'vnd-2',
    vendor: { id: 'vnd-2', name: 'Timberline Modular', city: 'Bengaluru' },
    size: '20 ft', dimensions: '20 × 8 × 8.6 ft', material: 'Corten Steel & Kiln-Dried Oak',
    mrp: 385000, price: 325000, costPrice: 215000, stock: 8, lowStockThreshold: 3, status: 'ACTIVE', featured: true, badge: 'Bestseller', rating: 4.9, reviewsCount: 34,
    leadTime: '14–18 days', warranty: '10 Years Structural', image: '/assets/home-container.jpg',
    colors: [{ name: 'Sage Matte', hex: '#7a8f7c' }, { name: 'Charcoal Fluted', hex: '#2c3034' }, { name: 'Warm Sand', hex: '#c8b39a' }],
    addons: [{ id: 'ad-solar', name: '2kW Solar Roof Array', price: 48000 }, { id: 'ad-ac', name: 'Split Inverter AC (1.5T)', price: 32000 }, { id: 'ad-deck', name: 'Composite Timber Deck', price: 28000 }],
    description: 'Turn a backyard or courtyard into a serene architectural retreat with insulated sage steel panels, sliding glazing, and oak cladding.',
    highlights: ['Thermal rockwool insulation', 'Double-glazed sliding patio doors', 'Pre-wired LED & power conduits']
  },
  {
    id: 'prd-2', sku: 'MC-ML-304', name: 'Aurelia Mall Atrium Kiosk', categoryId: 'mall', vendorId: 'vnd-3',
    vendor: { id: 'vnd-3', name: 'Kroma Retail Pods', city: 'Mumbai' },
    size: '16 ft', dimensions: '16 × 8 × 9 ft', material: 'Champagne Aluminum & Black Steel',
    mrp: 440000, price: 379000, costPrice: 248000, stock: 5, lowStockThreshold: 2, status: 'ACTIVE', featured: true, badge: 'Mall Ready', rating: 4.8, reviewsCount: 22,
    leadTime: '12–15 days', warranty: '8 Years Structural', image: '/assets/mall-container.jpg',
    colors: [{ name: 'Champagne & Onyx', hex: '#c4a472' }, { name: 'Matte Obsidian', hex: '#1e1f22' }],
    addons: [{ id: 'ad-pos', name: 'Integrated POS Counter', price: 22000 }, { id: 'ad-sign', name: 'Backlit Acrylic Fascia', price: 18500 }, { id: 'ad-sec', name: 'Motorized Roller Shutter', price: 36000 }],
    description: 'Designed for high-footfall shopping malls and luxury retail exhibitions with backlit product niches and signage frame.',
    highlights: ['Fire-rated commercial interiors', 'Plug-and-play track lighting', 'Forklift & crane anchor points']
  },
  {
    id: 'prd-3', sku: 'MC-OF-401', name: 'Nexus Acoustic Office Pod', categoryId: 'office', vendorId: 'vnd-1',
    vendor: { id: 'vnd-1', name: 'Aether Steelworks', city: 'Pune' },
    size: '20 ft', dimensions: '20 × 8 × 8.8 ft', material: 'Graphite Steel & Walnut Acoustic Slats',
    mrp: 495000, price: 418000, costPrice: 272000, stock: 6, lowStockThreshold: 2, status: 'ACTIVE', featured: true, badge: 'Top Rated', rating: 4.9, reviewsCount: 41,
    leadTime: '16–20 days', warranty: '10 Years Structural', image: '/assets/office-container.jpg',
    colors: [{ name: 'Graphite Slate', hex: '#383d42' }, { name: 'Brushed Bronze', hex: '#6e5844' }],
    addons: [{ id: 'ad-moss', name: 'Biophilic Preserved Moss Wall', price: 24000 }, { id: 'ad-smart', name: 'Smart Glass Privacy Film', price: 54000 }],
    description: 'A whisper-quiet workspace engineered for hybrid teams and creative headquarters with acoustic walnut slats.',
    highlights: ['38 dB acoustic reduction', 'Fresh-air silent ventilation', 'CAT6 & USB-C floor boxes']
  },
  {
    id: 'prd-4', sku: 'MC-HM-209', name: 'Solstice Poolside Lounge Bar', categoryId: 'home', vendorId: 'vnd-2',
    vendor: { id: 'vnd-2', name: 'Timberline Modular', city: 'Bengaluru' },
    size: '20 ft', dimensions: '20 × 8 × 8.6 ft', material: 'Terracotta Steel & Sintered Stone',
    mrp: 360000, price: 299000, costPrice: 198000, stock: 4, lowStockThreshold: 2, status: 'ACTIVE', featured: true, badge: 'Save 17%', rating: 4.8, reviewsCount: 19,
    leadTime: '15–18 days', warranty: '8 Years Structural', image: '/assets/terrace-bar.jpg',
    colors: [{ name: 'Terracotta Rust', hex: '#9e5c47' }, { name: 'Espresso Matte', hex: '#3c2e28' }],
    addons: [{ id: 'ad-sink', name: 'Stainless Bar Sink & Plumbing', price: 26000 }, { id: 'ad-audio', name: 'Weatherproof 4-Speaker Audio', price: 21000 }],
    description: 'Hydraulic fold-out serving awning, monolithic stone counter, and warm outdoor string lighting.',
    highlights: ['Hydraulic gas-strut hatch', 'Marine-grade anti-rust coat', 'Outdoor IP65 sockets']
  },
  {
    id: 'prd-5', sku: 'MC-ML-312', name: 'VerdeBrew Espresso Kiosk Pod', categoryId: 'mall', vendorId: 'vnd-3',
    vendor: { id: 'vnd-3', name: 'Kroma Retail Pods', city: 'Mumbai' },
    size: '12 ft', dimensions: '12 × 7.5 × 8.6 ft', material: 'Ribbed Emerald Steel & White Oak',
    mrp: 310000, price: 265000, costPrice: 175000, stock: 7, lowStockThreshold: 3, status: 'ACTIVE', featured: false, badge: 'New', rating: 4.9, reviewsCount: 15,
    leadTime: '10–14 days', warranty: '8 Years Structural', image: '/assets/coffee-kiosk.jpg',
    colors: [{ name: 'Emerald Ribbed', hex: '#2d5a47' }, { name: 'Noir Matte', hex: '#222426' }],
    addons: [{ id: 'ad-plumb', name: 'Water Filtration Kit', price: 19000 }, { id: 'ad-fridge', name: 'Display Chiller', price: 38000 }],
    description: 'Compact specialty coffee pod with arched window, brass fixtures, and warm oak serving bar.',
    highlights: ['Stainless prep zone', '16A espresso circuit', 'Arched panoramic window']
  },
  {
    id: 'prd-6', sku: 'MC-OF-418', name: 'Meridian Executive Boardroom', categoryId: 'office', vendorId: 'vnd-1',
    vendor: { id: 'vnd-1', name: 'Aether Steelworks', city: 'Pune' },
    size: '40 ft', dimensions: '40 × 8 × 9.5 ft', material: 'Bronze Steel & Low-E Glass',
    mrp: 780000, price: 685000, costPrice: 465000, stock: 2, lowStockThreshold: 2, status: 'ACTIVE', featured: true, badge: 'Flagship', rating: 5.0, reviewsCount: 11,
    leadTime: '22–28 days', warranty: '12 Years Structural', image: '/assets/meeting-suite.jpg',
    colors: [{ name: 'Matte Bronze', hex: '#685443' }, { name: 'Anthracite', hex: '#2d3136' }],
    addons: [{ id: 'ad-av', name: '85" 4K Display & Video Bar', price: 115000 }, { id: 'ad-table', name: '12-Seat Conference Table', price: 82000 }],
    description: 'Glass-wrapped executive meeting suite tailored for corporate HQs and luxury industrial campuses.',
    highlights: ['Seats 10–14 comfortably', 'Linear dimmable LEDs', 'Integrated AV wall']
  },
  {
    id: 'prd-7', sku: 'MC-HM-215', name: 'CedarSky Rooftop Pavilion', categoryId: 'home', vendorId: 'vnd-4',
    vendor: { id: 'vnd-4', name: 'VerdeCraft Living', city: 'Hyderabad' },
    size: '16 ft', dimensions: '16 × 10 × 8.8 ft', material: 'Western Red Cedar & Dark Steel',
    mrp: 320000, price: 279000, costPrice: 184000, stock: 5, lowStockThreshold: 2, status: 'ACTIVE', featured: false, badge: 'Eco Line', rating: 4.8, reviewsCount: 27,
    leadTime: '14–16 days', warranty: '10 Years Frame', image: '/assets/garden-pavilion.jpg',
    colors: [{ name: 'Natural Cedar', hex: '#9e6b43' }, { name: 'Smoked Walnut', hex: '#523b2c' }],
    addons: [{ id: 'ad-drip', name: 'Automated Drip Planters', price: 16500 }],
    description: 'Open-air sanctuary with slatted cedar privacy screens, living wall planters, and built-in seating.',
    highlights: ['Modular green wall', 'Concealed bench storage', 'UV-treated timber oil']
  },
  {
    id: 'prd-8', sku: 'MC-OF-425', name: 'Monolith Courtyard Signature', categoryId: 'office', vendorId: 'vnd-1',
    vendor: { id: 'vnd-1', name: 'Aether Steelworks', city: 'Pune' },
    size: '40 ft', dimensions: '40 × 12 × 9.5 ft', material: 'Fluted Charcoal Steel & Cedar Soffits',
    mrp: 920000, price: 825000, costPrice: 560000, stock: 2, lowStockThreshold: 1, status: 'ACTIVE', featured: true, badge: 'Signature', rating: 5.0, reviewsCount: 8,
    leadTime: '28–35 days', warranty: '15 Years Structural', image: '/assets/hero-container.jpg',
    colors: [{ name: 'Fluted Charcoal', hex: '#26292d' }],
    addons: [{ id: 'ad-solar4', name: '5kW Solar + Battery Suite', price: 145000 }],
    description: 'Flagship architectural pavilion engineered for sales galleries, hospitality suites, and luxury villas.',
    highlights: ['Floor-to-ceiling thermal glass', 'Warm cove perimeter LEDs', 'White-glove crane install']
  },
  {
    id: 'prd-9', sku: 'MC-AD-501', name: 'Biophilic Vertical Planter Wall', categoryId: 'addons', vendorId: 'vnd-4',
    vendor: { id: 'vnd-4', name: 'VerdeCraft Living', city: 'Hyderabad' },
    size: '8 ft panel', dimensions: '8 × 6 × 0.6 ft', material: 'Powder-Coated Aluminum & Hydro Felt',
    mrp: 48000, price: 38500, costPrice: 22000, stock: 24, lowStockThreshold: 6, status: 'ACTIVE', featured: false, badge: 'Add-on', rating: 4.7, reviewsCount: 31,
    leadTime: '5–7 days', warranty: '3 Years', image: '/assets/garden-pavilion.jpg',
    colors: [{ name: 'Matte Black', hex: '#1e1f22' }, { name: 'Brushed Gold', hex: '#b89457' }],
    addons: [{ id: 'ad-water', name: 'Timer Drip Pump Kit', price: 6500 }],
    description: 'Clip-on modular green wall compatible with any Aditya Decor container interior or exterior facade.',
    highlights: ['Tool-free magnetic bracket', 'Concealed water catch tray', 'UV & moisture resistant']
  }
];

export const DEMO_COUPONS: Coupon[] = [
  { id: 'cpn-1', code: 'WELCOME10', description: '10% off first container order', type: 'PERCENT', value: 10, minOrder: 20000, maxDiscount: 50000, categoryScope: 'all', usageLimit: 200, usedCount: 34, expiresAt: '2027-03-31', active: true },
  { id: 'cpn-2', code: 'MALLPRO15', description: '15% off Mall & Retail containers', type: 'PERCENT', value: 15, minOrder: 200000, maxDiscount: 85000, categoryScope: 'mall', usageLimit: 50, usedCount: 9, expiresAt: '2027-02-28', active: true },
  { id: 'cpn-3', code: 'OFFICE50K', description: 'Flat ₹50,000 off Office pods above ₹3,50,000', type: 'FIXED', value: 50000, minOrder: 350000, maxDiscount: 50000, categoryScope: 'office', usageLimit: 30, usedCount: 7, expiresAt: '2027-02-15', active: true }
];

export const DEMO_USERS: User[] = [
  { id: 'usr-admin', name: 'Shiv Admin', email: 'admin@adityadecor.in', role: 'ADMIN', status: 'ACTIVE', phone: '+91 98200 44120', city: 'Gurugram', vendorId: null, totalOrders: 0, totalSpent: 0 },
  { id: 'usr-manager', name: 'Rohan Manager', email: 'manager@adityadecor.in', role: 'MANAGER', status: 'ACTIVE', phone: '+91 98200 44122', city: 'Gurugram', vendorId: null, totalOrders: 0, totalSpent: 0 },
  { id: 'usr-supervisor', name: 'Kavita Supervisor', email: 'supervisor@adityadecor.in', role: 'SUPERVISOR', status: 'ACTIVE', phone: '+91 98200 44123', city: 'Noida', vendorId: null, totalOrders: 0, totalSpent: 0 },
  { id: 'usr-telecaller', name: 'Neha Telecaller', email: 'telecaller@adityadecor.in', role: 'TELECALLER', status: 'ACTIVE', phone: '+91 98200 44124', city: 'Delhi', vendorId: null, totalOrders: 0, totalSpent: 0 },
  { id: 'usr-designer', name: 'Aarav Designer', email: 'designer@adityadecor.in', role: 'DESIGNER', status: 'ACTIVE', phone: '+91 98200 44121', city: 'Mumbai', vendorId: null, totalOrders: 0, totalSpent: 0 },
  { id: 'usr-vendor', name: 'Rajesh Kulkarni', email: 'vendor@adityadecor.in', role: 'VENDOR', status: 'ACTIVE', phone: '+91 98111 22345', city: 'Pune', vendorId: 'vnd-1', totalOrders: 0, totalSpent: 0 },
  { id: 'usr-1', name: 'Priya Sharma', email: 'priya@example.com', role: 'CUSTOMER', status: 'VIP', phone: '+91 98102 55411', city: 'New Delhi', source: 'ONLINE', vendorId: null, totalOrders: 1, totalSpent: 392350 },
  { id: 'usr-2', name: 'Arjun Malhotra', email: 'arjun.m@apexmalls.in', role: 'CUSTOMER', status: 'VIP', phone: '+91 98201 77882', city: 'Mumbai', source: 'OFFLINE_STORE', vendorId: null, totalOrders: 1, totalSpent: 896800 }
];

export const DEMO_ORDERS: Order[] = [
  {
    id: 'ord-1', orderNumber: 'ORD-2026-4081', userId: 'usr-2', customerName: 'Arjun Malhotra', customerEmail: 'arjun.m@apexmalls.in', customerPhone: '+91 98201 77882',
    shippingAddress: 'Skyline Mall Atrium, Lower Parel, Mumbai 400013',
    subtotal: 795000, discount: 35000, couponCode: 'MALLPRO15', tax: 136800, shipping: 0, total: 896800,
    paymentMethod: 'Bank Transfer / NEFT', paymentStatus: 'PAID', status: 'DELIVERED', orderSource: 'OFFLINE_STORE', notes: 'Nighttime crane slot confirmed.',
    courierName: 'Aditya Heavy Logistics',
    trackingNumber: 'AHL-MUM-2026-4081',
    trackingUrl: '',
    estimatedDelivery: new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10),
    trackingLocation: 'Lower Parel, Mumbai',
    trackingEvents: [
      { id: 'trk-1a', status: 'CONFIRMED', location: 'Gurugram HQ', note: 'Offline order confirmed and crane schedule reserved.', timestamp: new Date(Date.now() - 25 * 86400000).toISOString(), updatedBy: 'Shiv Admin' },
      { id: 'trk-1b', status: 'MANUFACTURING', location: 'Pune Fabrication Yard', note: 'Steel shell & backlit fascia fabrication completed.', timestamp: new Date(Date.now() - 16 * 86400000).toISOString(), updatedBy: 'Kavita Supervisor' },
      { id: 'trk-1c', status: 'SHIPPED', location: 'Pune → Mumbai NH-48', note: 'Dispatched via flatbed trailer MH-12-PQ-8841.', timestamp: new Date(Date.now() - 5 * 86400000).toISOString(), updatedBy: 'Rohan Manager' },
      { id: 'trk-1d', status: 'DELIVERED', location: 'Lower Parel, Mumbai', note: 'Delivered and craned into atrium slot. Signed off by client.', timestamp: new Date(Date.now() - 2 * 86400000).toISOString(), updatedBy: 'Shiv Admin' }
    ],
    createdAt: new Date(Date.now() - 25 * 86400000).toISOString(),
    items: [{ productId: 'prd-2', name: 'Aurelia Mall Atrium Kiosk', color: 'Champagne & Onyx', addons: ['Backlit Acrylic Fascia'], unitPrice: 397500, qty: 2 }]
  },
  {
    id: 'ord-2', orderNumber: 'ORD-2026-4082', userId: 'usr-1', customerName: 'Priya Sharma', customerEmail: 'priya@example.com', customerPhone: '+91 98102 55411',
    shippingAddress: '14 Gulmohar Enclave, New Delhi 110049',
    subtotal: 357000, discount: 24500, couponCode: 'WELCOME10', tax: 59850, shipping: 0, total: 392350,
    paymentMethod: 'UPI / Card', paymentStatus: 'PAID', status: 'SHIPPED', orderSource: 'ONLINE', notes: 'Flatbed dispatch from Pune yard.',
    courierName: 'SafeExpress Freight',
    trackingNumber: 'SEF-DEL-908214',
    trackingUrl: '',
    estimatedDelivery: new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10),
    trackingLocation: 'Jaipur Transit Hub, NH-48',
    trackingEvents: [
      { id: 'trk-2a', status: 'CONFIRMED', location: 'Online Storefront', note: 'Payment verified and order confirmed.', timestamp: new Date(Date.now() - 8 * 86400000).toISOString(), updatedBy: 'System' },
      { id: 'trk-2b', status: 'MANUFACTURING', location: 'Pune Fabrication Yard', note: 'Sage matte cladding, insulation, and AC pre-fit complete.', timestamp: new Date(Date.now() - 4 * 86400000).toISOString(), updatedBy: 'Kavita Supervisor' },
      { id: 'trk-2c', status: 'SHIPPED', location: 'Jaipur Transit Hub, NH-48', note: 'In transit toward New Delhi. Driver contact shared on phone.', timestamp: new Date(Date.now() - 1 * 86400000).toISOString(), updatedBy: 'Rohan Manager' }
    ],
    createdAt: new Date(Date.now() - 8 * 86400000).toISOString(),
    items: [{ productId: 'prd-1', name: 'Veranda Sage Garden Studio', color: 'Sage Matte', addons: ['Split Inverter AC (1.5T)'], unitPrice: 357000, qty: 1 }]
  }
];

export const DEMO_POS: PurchaseOrder[] = [
  { id: 'po-1', poNumber: 'PO-2026-101', vendorId: 'vnd-1', productId: 'prd-3', vendor: { name: 'Aether Steelworks' }, product: { name: 'Nexus Acoustic Office Pod', sku: 'MC-OF-401' }, qty: 4, unitCost: 272000, status: 'ORDERED', expectedDate: new Date(Date.now() + 10 * 86400000).toISOString(), createdAt: new Date().toISOString() }
];

export const DEMO_QUOTES: Quote[] = [
  { id: 'qt-1', quoteNumber: 'QT-1041', name: 'Siddharth Rao', email: 's.rao@urbanplaza.in', phone: '+91 98490 55101', spaceType: 'mall', size: '40 ft double-deck', budget: '₹18L – ₹25L', message: 'Need 3 interconnected pop-up retail containers for Hyderabad mall launch.', status: 'QUOTED', quotedAmount: 2150000, adminNote: 'Sent 3D layout & delivery schedule.', createdAt: new Date(Date.now() - 4 * 86400000).toISOString() }
];

export const DEMO_REVIEWS: Review[] = [
  { id: 'rev-1', productId: 'prd-1', product: { name: 'Veranda Sage Garden Studio' }, author: 'Priya Sharma', rating: 5, comment: 'Absolutely transformed our courtyard! Insulation keeps it cool even in peak afternoon sun.', status: 'APPROVED', createdAt: new Date(Date.now() - 18 * 86400000).toISOString() },
  { id: 'rev-2', productId: 'prd-2', product: { name: 'Aurelia Mall Atrium Kiosk' }, author: 'Arjun Malhotra', rating: 5, comment: 'Our mall footfall jumped immediately after installing the Aurelia kiosk.', status: 'APPROVED', createdAt: new Date(Date.now() - 22 * 86400000).toISOString() },
  { id: 'rev-3', productId: 'prd-3', product: { name: 'Nexus Acoustic Office Pod' }, author: 'Neha Verma', rating: 5, comment: 'The acoustic walnut slats make video calls sound studio-grade.', status: 'APPROVED', createdAt: new Date(Date.now() - 9 * 86400000).toISOString() }
];

export const DEMO_LOGS: AuditLog[] = [
  { id: 'log-1', actor: 'Shiv Admin', action: 'Updated Contact / Reach Us follow-up and role matrix', category: 'roles', createdAt: new Date(Date.now() - 2 * 3600000).toISOString() },
  { id: 'log-2', actor: 'Neha Telecaller', action: 'Followed up inquiry from Vikash Gupta (20ft Garden Studio)', category: 'contacts', createdAt: new Date(Date.now() - 1 * 86400000 - 3 * 3600000).toISOString() },
  { id: 'log-3', actor: 'Aarav Designer', action: 'Updated Website Designer Studio brand theme & header menus', category: 'design', createdAt: new Date(Date.now() - 1 * 86400000 - 6 * 3600000).toISOString() },
  { id: 'log-4', actor: 'Rohan Manager', action: 'Adjusted stock qty (+5) for Veranda Sage Garden Studio', category: 'inventory', createdAt: new Date(Date.now() - 3 * 86400000).toISOString() },
  { id: 'log-5', actor: 'Kavita Supervisor', action: 'Verified dispatch readiness for order ORD-2026-4082', category: 'orders', createdAt: new Date(Date.now() - 7 * 86400000).toISOString() },
  { id: 'log-6', actor: 'Rajesh Kulkarni', action: 'Submitted supply quote VQ-2026-101 for Nexus Acoustic Office Pod', category: 'quotes', createdAt: new Date(Date.now() - 12 * 86400000).toISOString() },
  { id: 'log-7', actor: 'Shiv Admin', action: 'Created offline order ORD-2026-4081 for Arjun Malhotra (Apex Malls)', category: 'orders', createdAt: new Date(Date.now() - 24 * 86400000).toISOString() }
];

export const DEMO_PAGE_CONTENT: PageContent = {
  brandLogoLetter: 'A',
  brandLogoUrl: '',
  brandSubtext: 'Decor Containers',
  navItems: [
    { label: 'Storefront', href: '#catalog', visible: true },
    { label: 'Custom Quote', href: '#quote', visible: true },
    { label: 'Reviews', href: '#reviews', visible: true },
    { label: 'Contact Us', href: '#contact', visible: true }
  ],
  heroEyebrow: 'Home • Mall • Office • Turnkey Delivery',
  heroTitle: 'Spaces Reimagined in Architectural Steel.',
  heroSubtitle: 'Turnkey decorative containers tailored for luxury homes, vibrant shopping malls, and modern office campuses — built to install in days.',
  heroImage: '/assets/hero-container.jpg',
  heroPrimaryCta: 'Explore Collection',
  heroSecondaryCta: 'Request Custom Build',
  heroStats: [
    { value: '12+', label: 'Curated Designs' },
    { value: '10–30d', label: 'Factory Install' },
    { value: '15 Yr', label: 'Structural Warranty' },
    { value: '4.9 / 5', label: 'Client Rating' }
  ],
  categoriesEyebrow: 'Browse by Environment',
  categoriesTitle: 'Designed for Every Setting',
  categoriesSubtitle: 'Engineered steel and timber containers crafted for homes, malls, and modern offices.',
  catalogEyebrow: 'Direct Factory Storefront',
  catalogTitle: 'Signature Container Catalog',
  catalogSubtitle: 'Live pricing, active discounts, custom finishes, and optional upgrades.',
  pillars: [
    { title: 'Multi-Vendor Network', desc: 'Verified steelworks, timber ateliers & retail fabricators managed centrally.' },
    { title: 'Turnkey Interiors', desc: 'Insulated walls, glazing, LEDs, and flooring arrive ready to drop & plug.' },
    { title: 'Verified Quality & Pricing', desc: 'Transparent GST invoicing, live promotions, and role-based portal controls.' },
    { title: 'End-to-End Tracking', desc: 'Follow orders from confirmation and fabrication through crane delivery.' }
  ],
  quoteEyebrow: 'Bespoke Architecture',
  quoteTitle: 'Custom Mall Pavilions, Office Blocks & Villas',
  quoteSubtitle: 'Submit your specs directly to our engineering desk for tailored pricing and 3D layout turnaround.',
  quoteBullets: [
    'Custom dimensions from 8 ft booths to stacked 40 ft suites',
    'Branded mall facades, acoustic glazing & roller shutters',
    'Corporate & multi-unit volume discounts'
  ],
  quoteButtonText: 'Submit Quote Request',
  reviewsEyebrow: 'Client Stories',
  reviewsTitle: 'Installed Across Homes, Malls & Campuses',
  theme: {
    accentColor: '#b8864b',
    canvasColor: '#faf8f4',
    inkColor: '#141618',
    displayFont: 'Cormorant Garamond',
    buttonRadius: 'pill'
  }
};

export const DEMO_PROMOTIONS: Promotion[] = [
  {
    id: 'promo-1',
    title: 'Grand Launch Retail Sale',
    subtitle: 'Extra 15% off Mall Atrium Kiosks & Pop-Up Boutique Containers.',
    bannerImage: '/assets/mall-container.jpg',
    ctaText: 'Shop Mall Deals',
    ctaLink: '#catalog',
    discountPercent: 15,
    categoryScope: 'mall',
    couponCode: 'MALLPRO15',
    active: true,
    showBanner: true
  },
  {
    id: 'promo-2',
    title: 'Executive Campus Upgrade',
    subtitle: 'Flat ₹50,000 off Office Acoustic Pods & Boardroom Suites above ₹3.5L.',
    bannerImage: '/assets/office-container.jpg',
    ctaText: 'Explore Office Pods',
    ctaLink: '#catalog',
    discountPercent: 10,
    categoryScope: 'office',
    couponCode: 'OFFICE50K',
    active: true,
    showBanner: true
  }
];

export const DEMO_CONTACTS: ContactQuery[] = [
  {
    id: 'cnt-1',
    name: 'Vikash Gupta',
    email: 'vikash@guptahomes.in',
    phone: '+91 98101 22449',
    subject: 'Delivery timeline for 20ft Garden Studio',
    message: 'Can you deliver to Noida Sector 150 within 2 weeks? Need pricing with solar option.',
    status: 'NEW',
    adminNote: '',
    createdAt: new Date(Date.now() - 2 * 86400000).toISOString()
  },
  {
    id: 'cnt-2',
    name: 'Sneha Joshi',
    email: 'sneha@citymall.in',
    phone: '+91 98200 77812',
    subject: 'Bulk Mall Kiosks',
    message: 'We need 6 matching coffee & retail kiosks for our upcoming atrium wing.',
    status: 'IN_PROGRESS',
    adminNote: 'Shared catalog PDF and bulk discount sheet.',
    createdAt: new Date(Date.now() - 5 * 86400000).toISOString()
  }
];

export const DEMO_VENDOR_QUOTES: VendorQuote[] = [
  {
    id: 'vq-1',
    quoteNumber: 'VQ-2026-101',
    vendorId: 'vnd-1',
    vendorName: 'Aether Steelworks',
    productId: 'prd-3',
    productName: 'Nexus Acoustic Office Pod',
    categoryId: 'office',
    size: '20 ft',
    image: '/assets/office-container.jpg',
    description: 'Bulk supply batch with upgraded acoustic slats.',
    unitPrice: 265000,
    proposedQty: 10,
    approvedQty: 0,
    notes: 'Discounted bulk batch price valid for 15 days. Ready to dispatch.',
    status: 'PENDING',
    adminNote: '',
    createdAt: new Date(Date.now() - 1 * 86400000).toISOString()
  },
  {
    id: 'vq-2',
    quoteNumber: 'VQ-2026-102',
    vendorId: 'vnd-2',
    vendorName: 'Timberline Modular',
    productId: null,
    productName: 'Teakwood Villa Cabana Pod',
    categoryId: 'home',
    size: '20 ft',
    image: '/assets/garden-pavilion.jpg',
    description: 'Weather-sealed Burma teak exterior cladding with sliding louver roof.',
    unitPrice: 228000,
    proposedQty: 6,
    approvedQty: 0,
    notes: 'New seasonal home decor container design.',
    status: 'PENDING',
    adminNote: '',
    createdAt: new Date(Date.now() - 3 * 86400000).toISOString()
  }
];
