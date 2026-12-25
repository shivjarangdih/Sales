import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  await prisma.storeSetting.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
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
    }
  });

  const categories = [
    { id: 'home', name: 'Home Decor', slug: 'home', description: 'Garden studios, terrace lounges, poolside bars & guest suites.', image: '/assets/home-container.jpg', discountPercent: 0, sortOrder: 1 },
    { id: 'mall', name: 'Mall & Retail', slug: 'mall', description: 'Pop-up boutiques, atrium coffee kiosks & display pavilions.', image: '/assets/mall-container.jpg', discountPercent: 5, sortOrder: 2 },
    { id: 'office', name: 'Office Spaces', slug: 'office', description: 'Acoustic focus pods, boardroom suites & campus workspaces.', image: '/assets/office-container.jpg', discountPercent: 0, sortOrder: 3 },
    { id: 'addons', name: 'Decor Add-ons', slug: 'addons', description: 'Architectural lighting, planter walls, smart glazing & deck kits.', image: '/assets/garden-pavilion.jpg', discountPercent: 0, sortOrder: 4 }
  ];
  for (const c of categories) {
    await prisma.category.upsert({ where: { id: c.id }, update: {}, create: c });
  }

  const vendors = [
    { id: 'vnd-1', name: 'Aether Steelworks', contactPerson: 'Rajesh Kulkarni', email: 'sales@aethersteel.in', phone: '+91 98111 22345', city: 'Pune', specialty: 'Structural Steel & Office Pods', commissionPercent: 12, rating: 4.9, status: 'ACTIVE' as const, totalPayout: 1480000, pendingPayout: 185000, upiRef: 'aethersteel@icici' },
    { id: 'vnd-2', name: 'Timberline Modular', contactPerson: 'Meera Nair', email: 'meera@timberlinemod.in', phone: '+91 98450 67890', city: 'Bengaluru', specialty: 'Home Lounges & Cedar Cladding', commissionPercent: 10, rating: 4.8, status: 'ACTIVE' as const, totalPayout: 960000, pendingPayout: 112000, upiRef: 'timberline@hdfcbank' },
    { id: 'vnd-3', name: 'Kroma Retail Pods', contactPerson: 'Vikram Sethi', email: 'partners@kromapods.in', phone: '+91 98712 33410', city: 'Mumbai', specialty: 'Mall Kiosks & Retail Showrooms', commissionPercent: 14, rating: 4.7, status: 'ACTIVE' as const, totalPayout: 1220000, pendingPayout: 210000, upiRef: 'kromapods@axisbank' },
    { id: 'vnd-4', name: 'VerdeCraft Living', contactPerson: 'Ananya Deshmukh', email: 'hello@verdecraft.in', phone: '+91 99230 11902', city: 'Hyderabad', specialty: 'Biophilic Walls & Decor Add-ons', commissionPercent: 15, rating: 4.6, status: 'PENDING' as const, totalPayout: 310000, pendingPayout: 48000, upiRef: 'verdecraft@ybl' }
  ];
  for (const v of vendors) {
    await prisma.vendor.upsert({ where: { id: v.id }, update: {}, create: v });
  }

  const adminHash = await bcrypt.hash('admin123', 10);
  const managerHash = await bcrypt.hash('manager123', 10);
  const supervisorHash = await bcrypt.hash('supervisor123', 10);
  const telecallerHash = await bcrypt.hash('telecaller123', 10);
  const designerHash = await bcrypt.hash('designer123', 10);
  const vendorHash = await bcrypt.hash('vendor123', 10);
  const userHash = await bcrypt.hash('user123', 10);

  const users = [
    { id: 'usr-admin', name: 'Shiv Admin', email: 'admin@adityadecor.in', passwordHash: adminHash, role: 'ADMIN' as const, status: 'ACTIVE' as const, phone: '+91 98200 44120', city: 'Gurugram' },
    { id: 'usr-manager', name: 'Rohan Manager', email: 'manager@adityadecor.in', passwordHash: managerHash, role: 'MANAGER' as const, status: 'ACTIVE' as const, phone: '+91 98200 44122', city: 'Gurugram' },
    { id: 'usr-supervisor', name: 'Kavita Supervisor', email: 'supervisor@adityadecor.in', passwordHash: supervisorHash, role: 'SUPERVISOR' as const, status: 'ACTIVE' as const, phone: '+91 98200 44123', city: 'Noida' },
    { id: 'usr-telecaller', name: 'Neha Telecaller', email: 'telecaller@adityadecor.in', passwordHash: telecallerHash, role: 'TELECALLER' as const, status: 'ACTIVE' as const, phone: '+91 98200 44124', city: 'Delhi' },
    { id: 'usr-designer', name: 'Aarav Designer', email: 'designer@adityadecor.in', passwordHash: designerHash, role: 'DESIGNER' as const, status: 'ACTIVE' as const, phone: '+91 98200 44121', city: 'Mumbai' },
    { id: 'usr-vendor', name: 'Rajesh Kulkarni', email: 'vendor@adityadecor.in', passwordHash: vendorHash, role: 'VENDOR' as const, status: 'ACTIVE' as const, phone: '+91 98111 22345', city: 'Pune', vendorId: 'vnd-1' },
    { id: 'usr-1', name: 'Priya Sharma', email: 'priya@example.com', passwordHash: userHash, role: 'CUSTOMER' as const, status: 'VIP' as const, phone: '+91 98102 55411', city: 'New Delhi', totalOrders: 1, totalSpent: 392350 },
    { id: 'usr-2', name: 'Arjun Malhotra', email: 'arjun.m@apexmalls.in', passwordHash: userHash, role: 'CUSTOMER' as const, status: 'VIP' as const, phone: '+91 98201 77882', city: 'Mumbai', totalOrders: 1, totalSpent: 896800 }
  ];
  for (const u of users) {
    await prisma.user.upsert({ where: { email: u.email }, update: {}, create: u });
  }

  const products = [
    {
      id: 'prd-1', sku: 'MC-HM-201', name: 'Veranda Sage Garden Studio', categoryId: 'home', vendorId: 'vnd-2',
      size: '20 ft', dimensions: '20 × 8 × 8.6 ft', material: 'Corten Steel & Kiln-Dried Oak',
      mrp: 385000, price: 325000, costPrice: 215000, stock: 8, lowStockThreshold: 3, featured: true, badge: 'Bestseller', rating: 4.9, reviewsCount: 34,
      leadTime: '14–18 days', warranty: '10 Years Structural', image: '/assets/home-container.jpg',
      colorsJson: [{ name: 'Sage Matte', hex: '#7a8f7c' }, { name: 'Charcoal Fluted', hex: '#2c3034' }, { name: 'Warm Sand', hex: '#c8b39a' }],
      addonsJson: [{ id: 'ad-solar', name: '2kW Solar Roof Array', price: 48000 }, { id: 'ad-ac', name: 'Split Inverter AC (1.5T)', price: 32000 }, { id: 'ad-deck', name: 'Composite Timber Deck', price: 28000 }],
      description: 'Turn a backyard or courtyard into a serene architectural retreat with insulated sage steel panels, sliding glazing, recessed brass lighting, and oak cladding.',
      highlightsJson: ['Thermal rockwool insulation', 'Double-glazed sliding patio doors', 'Pre-wired LED & power conduits', 'Weatherproof drainage roof']
    },
    {
      id: 'prd-2', sku: 'MC-ML-304', name: 'Aurelia Mall Atrium Kiosk', categoryId: 'mall', vendorId: 'vnd-3',
      size: '16 ft', dimensions: '16 × 8 × 9 ft', material: 'Champagne Aluminum & Black Steel',
      mrp: 440000, price: 379000, costPrice: 248000, stock: 5, lowStockThreshold: 2, featured: true, badge: 'Mall Ready', rating: 4.8, reviewsCount: 22,
      leadTime: '12–15 days', warranty: '8 Years Structural', image: '/assets/mall-container.jpg',
      colorsJson: [{ name: 'Champagne & Onyx', hex: '#c4a472' }, { name: 'Matte Obsidian', hex: '#1e1f22' }],
      addonsJson: [{ id: 'ad-pos', name: 'Integrated POS Counter', price: 22000 }, { id: 'ad-sign', name: 'Backlit Acrylic Fascia', price: 18500 }, { id: 'ad-sec', name: 'Motorized Roller Shutter', price: 36000 }],
      description: 'Designed for high-footfall shopping malls and luxury retail exhibitions with backlit product niches, signage frame, and modular display shelving.',
      highlightsJson: ['Fire-rated commercial interiors', 'Plug-and-play track lighting', 'Forklift & crane anchor points']
    },
    {
      id: 'prd-3', sku: 'MC-OF-401', name: 'Nexus Acoustic Office Pod', categoryId: 'office', vendorId: 'vnd-1',
      size: '20 ft', dimensions: '20 × 8 × 8.8 ft', material: 'Graphite Steel & Walnut Acoustic Slats',
      mrp: 495000, price: 418000, costPrice: 272000, stock: 6, lowStockThreshold: 2, featured: true, badge: 'Top Rated', rating: 4.9, reviewsCount: 41,
      leadTime: '16–20 days', warranty: '10 Years Structural', image: '/assets/office-container.jpg',
      colorsJson: [{ name: 'Graphite Slate', hex: '#383d42' }, { name: 'Brushed Bronze', hex: '#6e5844' }],
      addonsJson: [{ id: 'ad-moss', name: 'Biophilic Preserved Moss Wall', price: 24000 }, { id: 'ad-smart', name: 'Smart Glass Privacy Film', price: 54000 }],
      description: 'A whisper-quiet workspace engineered for hybrid teams and creative headquarters with acoustic walnut slats and fresh-air ventilation.',
      highlightsJson: ['38 dB acoustic reduction', 'Fresh-air silent ventilation', 'CAT6 & USB-C floor boxes']
    },
    {
      id: 'prd-4', sku: 'MC-HM-209', name: 'Solstice Poolside Lounge Bar', categoryId: 'home', vendorId: 'vnd-2',
      size: '20 ft', dimensions: '20 × 8 × 8.6 ft', material: 'Terracotta Steel & Sintered Stone',
      mrp: 360000, price: 299000, costPrice: 198000, stock: 4, lowStockThreshold: 2, featured: true, badge: 'Save 17%', rating: 4.8, reviewsCount: 19,
      leadTime: '15–18 days', warranty: '8 Years Structural', image: '/assets/terrace-bar.jpg',
      colorsJson: [{ name: 'Terracotta Rust', hex: '#9e5c47' }, { name: 'Espresso Matte', hex: '#3c2e28' }],
      addonsJson: [{ id: 'ad-sink', name: 'Stainless Bar Sink & Plumbing', price: 26000 }, { id: 'ad-audio', name: 'Weatherproof 4-Speaker Audio', price: 21000 }],
      description: 'Elevate rooftops, villas, and poolside gardens with a hydraulic fold-out serving awning and monolithic stone counter.',
      highlightsJson: ['Hydraulic gas-strut serving hatch', 'Marine-grade anti-rust coat', 'Outdoor IP65 socket bank']
    },
    {
      id: 'prd-5', sku: 'MC-ML-312', name: 'VerdeBrew Espresso Kiosk Pod', categoryId: 'mall', vendorId: 'vnd-3',
      size: '12 ft', dimensions: '12 × 7.5 × 8.6 ft', material: 'Ribbed Emerald Steel & White Oak',
      mrp: 310000, price: 265000, costPrice: 175000, stock: 7, lowStockThreshold: 3, featured: false, badge: 'New', rating: 4.9, reviewsCount: 15,
      leadTime: '10–14 days', warranty: '8 Years Structural', image: '/assets/coffee-kiosk.jpg',
      colorsJson: [{ name: 'Emerald Ribbed', hex: '#2d5a47' }, { name: 'Noir Matte', hex: '#222426' }],
      addonsJson: [{ id: 'ad-plumb', name: 'Water Filtration Kit', price: 19000 }, { id: 'ad-fridge', name: 'Under-Counter Display Chiller', price: 38000 }],
      description: 'Purpose-built for specialty coffee and dessert concepts inside malls, plazas, and airports with arched window and warm oak counter.',
      highlightsJson: ['FSSAI-friendly stainless prep zone', '16A espresso circuit', 'Arched panoramic window']
    },
    {
      id: 'prd-6', sku: 'MC-OF-418', name: 'Meridian Executive Boardroom', categoryId: 'office', vendorId: 'vnd-1',
      size: '40 ft', dimensions: '40 × 8 × 9.5 ft', material: 'Bronze Steel & Low-E Glass',
      mrp: 780000, price: 685000, costPrice: 465000, stock: 2, lowStockThreshold: 2, featured: true, badge: 'Flagship', rating: 5.0, reviewsCount: 11,
      leadTime: '22–28 days', warranty: '12 Years Structural', image: '/assets/meeting-suite.jpg',
      colorsJson: [{ name: 'Matte Bronze', hex: '#685443' }, { name: 'Anthracite', hex: '#2d3136' }],
      addonsJson: [{ id: 'ad-av', name: '85" 4K Display & Video Bar', price: 115000 }, { id: 'ad-table', name: '12-Seat Ash Conference Table', price: 82000 }],
      description: 'Glass-wrapped executive meeting suite tailored for corporate headquarters and luxury industrial campuses.',
      highlightsJson: ['Seats 10–14 comfortably', 'Linear dimmable LEDs', 'Integrated AV wall']
    },
    {
      id: 'prd-7', sku: 'MC-HM-215', name: 'CedarSky Rooftop Pavilion', categoryId: 'home', vendorId: 'vnd-4',
      size: '16 ft', dimensions: '16 × 10 × 8.8 ft', material: 'Western Red Cedar & Dark Steel',
      mrp: 320000, price: 279000, costPrice: 184000, stock: 5, lowStockThreshold: 2, featured: false, badge: 'Eco Line', rating: 4.8, reviewsCount: 27,
      leadTime: '14–16 days', warranty: '10 Years Frame', image: '/assets/garden-pavilion.jpg',
      colorsJson: [{ name: 'Natural Cedar', hex: '#9e6b43' }, { name: 'Smoked Walnut', hex: '#523b2c' }],
      addonsJson: [{ id: 'ad-drip', name: 'Automated Drip Planters', price: 16500 }],
      description: 'Open-air living sanctuary featuring slatted cedar screens, integrated biophilic planter walls, and built-in bench seating.',
      highlightsJson: ['Modular living green wall', 'Concealed bench storage', 'UV-treated timber oil']
    },
    {
      id: 'prd-8', sku: 'MC-OF-425', name: 'Monolith Courtyard Signature', categoryId: 'office', vendorId: 'vnd-1',
      size: '40 ft', dimensions: '40 × 12 × 9.5 ft', material: 'Fluted Charcoal Steel & Cedar Soffits',
      mrp: 920000, price: 825000, costPrice: 560000, stock: 2, lowStockThreshold: 1, featured: true, badge: 'Signature', rating: 5.0, reviewsCount: 8,
      leadTime: '28–35 days', warranty: '15 Years Structural', image: '/assets/hero-container.jpg',
      colorsJson: [{ name: 'Fluted Charcoal', hex: '#26292d' }],
      addonsJson: [{ id: 'ad-solar4', name: '5kW Solar + Battery Suite', price: 145000 }],
      description: 'Flagship architectural pavilion engineered for sales galleries, hospitality suites, and luxury villa extensions.',
      highlightsJson: ['Floor-to-ceiling thermal glass', 'Warm cove perimeter LEDs', 'White-glove crane install']
    },
    {
      id: 'prd-9', sku: 'MC-AD-501', name: 'Biophilic Vertical Planter Wall', categoryId: 'addons', vendorId: 'vnd-4',
      size: '8 ft panel', dimensions: '8 × 6 × 0.6 ft', material: 'Powder-Coated Aluminum & Hydro Felt',
      mrp: 48000, price: 38500, costPrice: 22000, stock: 24, lowStockThreshold: 6, featured: false, badge: 'Add-on', rating: 4.7, reviewsCount: 31,
      leadTime: '5–7 days', warranty: '3 Years', image: '/assets/garden-pavilion.jpg',
      colorsJson: [{ name: 'Matte Black', hex: '#1e1f22' }, { name: 'Brushed Gold', hex: '#b89457' }],
      addonsJson: [{ id: 'ad-water', name: 'Timer Drip Pump Kit', price: 6500 }],
      description: 'Clip-on modular green wall compatible with all Aditya Decor containers for live plants or preserved moss.',
      highlightsJson: ['Tool-free magnetic bracket', 'Concealed water catch tray', 'UV & moisture resistant']
    }
  ];
  for (const p of products) {
    await prisma.product.upsert({ where: { sku: p.sku }, update: {}, create: p });
  }

  const now = new Date();
  const inDays = (d: number) => new Date(now.getTime() + d * 86400000);
  const coupons = [
    { id: 'cpn-1', code: 'WELCOME10', description: '10% off first container order', type: 'PERCENT' as const, value: 10, minOrder: 20000, maxDiscount: 50000, categoryScope: 'all', usageLimit: 200, usedCount: 34, expiresAt: inDays(90), active: true },
    { id: 'cpn-2', code: 'MALLPRO15', description: '15% off Mall & Retail containers', type: 'PERCENT' as const, value: 15, minOrder: 200000, maxDiscount: 85000, categoryScope: 'mall', usageLimit: 50, usedCount: 9, expiresAt: inDays(60), active: true },
    { id: 'cpn-3', code: 'OFFICE50K', description: 'Flat ₹50,000 off Office pods above ₹3,50,000', type: 'FIXED' as const, value: 50000, minOrder: 350000, maxDiscount: 50000, categoryScope: 'office', usageLimit: 30, usedCount: 7, expiresAt: inDays(45), active: true }
  ];
  for (const c of coupons) {
    await prisma.coupon.upsert({ where: { code: c.code }, update: {}, create: c });
  }

  await prisma.order.upsert({
    where: { orderNumber: 'ORD-2026-4081' },
    update: {},
    create: {
      orderNumber: 'ORD-2026-4081', userId: 'usr-2', customerName: 'Arjun Malhotra', customerEmail: 'arjun.m@apexmalls.in', customerPhone: '+91 98201 77882',
      shippingAddress: 'Skyline Mall Atrium, Lower Parel, Mumbai 400013',
      subtotal: 795000, discount: 35000, couponCode: 'MALLPRO15', tax: 136800, shipping: 0, total: 896800,
      paymentMethod: 'Bank Transfer / NEFT', paymentStatus: 'PAID', status: 'DELIVERED', notes: 'Nighttime crane slot confirmed.',
      items: { create: [{ productId: 'prd-2', name: 'Aurelia Mall Atrium Kiosk', color: 'Champagne & Onyx', addonsJson: ['Backlit Acrylic Fascia'], unitPrice: 397500, qty: 2 }] }
    }
  });

  await prisma.order.upsert({
    where: { orderNumber: 'ORD-2026-4082' },
    update: {},
    create: {
      orderNumber: 'ORD-2026-4082', userId: 'usr-1', customerName: 'Priya Sharma', customerEmail: 'priya@example.com', customerPhone: '+91 98102 55411',
      shippingAddress: '14 Gulmohar Enclave, New Delhi 110049',
      subtotal: 357000, discount: 24500, couponCode: 'WELCOME10', tax: 59850, shipping: 0, total: 392350,
      paymentMethod: 'UPI / Card', paymentStatus: 'PAID', status: 'SHIPPED', notes: 'Flatbed dispatch from Pune yard.',
      items: { create: [{ productId: 'prd-1', name: 'Veranda Sage Garden Studio', color: 'Sage Matte', addonsJson: ['Split Inverter AC (1.5T)'], unitPrice: 357000, qty: 1 }] }
    }
  });

  await prisma.quote.upsert({
    where: { quoteNumber: 'QT-1041' },
    update: {},
    create: {
      quoteNumber: 'QT-1041', name: 'Siddharth Rao', email: 's.rao@urbanplaza.in', phone: '+91 98490 55101',
      spaceType: 'mall', size: '40 ft double-deck', budget: '₹18L – ₹25L',
      message: 'Need 3 interconnected pop-up retail containers for Hyderabad mall launch.', status: 'QUOTED', quotedAmount: 2150000, adminNote: 'Sent 3D layout & delivery schedule.'
    }
  });

  const existingReviews = await prisma.review.count();
  if (existingReviews === 0) {
    await prisma.review.createMany({
      data: [
        { productId: 'prd-1', author: 'Priya Sharma', rating: 5, comment: 'Absolutely transformed our courtyard! Insulation keeps it cool even in peak afternoon sun.', status: 'APPROVED' },
        { productId: 'prd-2', author: 'Arjun Malhotra', rating: 5, comment: 'Our mall footfall jumped immediately after installing the Aurelia kiosk.', status: 'APPROVED' },
        { productId: 'prd-3', author: 'Neha Verma', rating: 5, comment: 'The acoustic walnut slats make video calls sound studio-grade.', status: 'APPROVED' }
      ]
    });
  }

  await prisma.pageContent.upsert({
    where: { id: 'home' },
    update: {},
    create: {
      id: 'home',
      updatedBy: 'Aarav Designer',
      contentJson: {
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
      }
    }
  });

  const existingPromos = await prisma.promotion.count();
  if (existingPromos === 0) {
    await prisma.promotion.createMany({
      data: [
        {
          title: 'Grand Launch Retail Sale',
          subtitle: 'Extra 15% off Mall Atrium Kiosks & Pop-Up Boutique Containers.',
          bannerImage: '/assets/mall-container.jpg',
          ctaText: 'Shop Mall Deals',
          ctaLink: '#catalog',
          discountPercent: 15,
          categoryScope: 'mall',
          couponCode: 'MALLPRO15',
          startsAt: now,
          endsAt: inDays(60),
          active: true,
          showBanner: true
        },
        {
          title: 'Executive Campus Upgrade',
          subtitle: 'Flat ₹50,000 off Office Acoustic Pods & Boardroom Suites above ₹3.5L.',
          bannerImage: '/assets/office-container.jpg',
          ctaText: 'Explore Office Pods',
          ctaLink: '#catalog',
          discountPercent: 10,
          categoryScope: 'office',
          couponCode: 'OFFICE50K',
          startsAt: now,
          endsAt: inDays(45),
          active: true,
          showBanner: true
        }
      ]
    });
  }

  const existingContacts = await prisma.contactQuery.count();
  if (existingContacts === 0) {
    await prisma.contactQuery.createMany({
      data: [
        { name: 'Vikash Gupta', email: 'vikash@guptahomes.in', phone: '+91 98101 22449', subject: 'Delivery timeline for 20ft Garden Studio', message: 'Can you deliver to Noida Sector 150 within 2 weeks? Need pricing with solar option.', status: 'NEW' },
        { name: 'Sneha Joshi', email: 'sneha@citymall.in', phone: '+91 98200 77812', subject: 'Bulk Mall Kiosks', message: 'We need 6 matching coffee & retail kiosks for our upcoming atrium wing.', status: 'IN_PROGRESS', adminNote: 'Shared catalog PDF and bulk discount sheet.' }
      ]
    });
  }

  const existingVendorQuotes = await prisma.vendorQuote.count();
  if (existingVendorQuotes === 0) {
    await prisma.vendorQuote.createMany({
      data: [
        { quoteNumber: 'VQ-2026-101', vendorId: 'vnd-1', vendorName: 'Aether Steelworks', productId: 'prd-3', productName: 'Nexus Acoustic Office Pod', categoryId: 'office', size: '20 ft', image: '/assets/office-container.jpg', unitPrice: 265000, proposedQty: 10, notes: 'Discounted bulk batch price valid for 15 days. Ready to dispatch.', status: 'PENDING' },
        { quoteNumber: 'VQ-2026-102', vendorId: 'vnd-2', vendorName: 'Timberline Modular', productId: null, productName: 'Teakwood Villa Cabana Pod', categoryId: 'home', size: '20 ft', image: '/assets/garden-pavilion.jpg', description: 'Weather-sealed Burma teak exterior cladding with sliding louver roof.', unitPrice: 228000, proposedQty: 6, notes: 'New seasonal home decor container design.', status: 'PENDING' }
      ]
    });
  }

  console.log('Seed completed successfully for Aditya Decor (MySQL).');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
