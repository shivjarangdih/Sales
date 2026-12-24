/**
 * ModuCraft Studio — Shared Data & Persistence Engine
 * Uses localStorage with JSON Backup/Restore & CSV Export.
 * Designed so storage calls can be swapped cleanly with a backend REST/Firebase API later.
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'moducraft_sales_store_v1';
  const SESSION_KEY = 'moducraft_sales_session_v1';

  const CURRENCY_MAP = {
    INR: { code: 'INR', symbol: '₹', locale: 'en-IN', rate: 1 },
    USD: { code: 'USD', symbol: '$', locale: 'en-US', rate: 0.012 },
    EUR: { code: 'EUR', symbol: '€', locale: 'de-DE', rate: 0.011 },
    GBP: { code: 'GBP', symbol: '£', locale: 'en-GB', rate: 0.0095 }
  };

  function seedData() {
    const today = new Date();
    const daysAgo = (d) => {
      const dt = new Date(today);
      dt.setDate(dt.getDate() - d);
      return dt.toISOString();
    };
    const daysFromNow = (d) => {
      const dt = new Date(today);
      dt.setDate(dt.getDate() + d);
      return dt.toISOString().slice(0, 10);
    };

    return {
      meta: {
        version: '1.0.0',
        seededAt: today.toISOString()
      },
      settings: {
        storeName: 'ModuCraft Studio',
        tagline: 'Architectural Decoration Containers for Homes, Malls & Offices',
        announcement: 'Grand Launch Offer: Use code WELCOME10 for 10% off your first container order • Free delivery above ₹2,50,000',
        showAnnouncement: true,
        currency: 'INR',
        taxRate: 18,
        shippingFee: 12000,
        freeShippingThreshold: 250000,
        contactEmail: 'hello@moducraftstudio.in',
        contactPhone: '+91 98200 44120',
        address: 'Plot 14, Design District, Gurugram, Haryana 122002',
        whatsapp: '919820044120',
        accentColor: '#b8864b',
        storeStatus: 'open',
        globalDiscountPercent: 0,
        heroTitle: 'Spaces Reimagined in Architectural Steel.',
        heroSubtitle: 'Turnkey decorative containers tailored for luxury homes, vibrant shopping malls, and modern office campuses — built to install in days.',
        footerNote: '© 2026 ModuCraft Studio. Engineered for timeless spaces.'
      },
      categories: [
        {
          id: 'home',
          name: 'Home Decor',
          slug: 'home',
          description: 'Garden studios, terrace lounges, poolside bars & guest suites.',
          image: 'assets/home-container.jpg',
          discountPercent: 0,
          active: true
        },
        {
          id: 'mall',
          name: 'Mall & Retail',
          slug: 'mall',
          description: 'Pop-up boutiques, atrium coffee kiosks & display pavilions.',
          image: 'assets/mall-container.jpg',
          discountPercent: 5,
          active: true
        },
        {
          id: 'office',
          name: 'Office Spaces',
          slug: 'office',
          description: 'Acoustic focus pods, boardroom suites & campus workspaces.',
          image: 'assets/office-container.jpg',
          discountPercent: 0,
          active: true
        },
        {
          id: 'addons',
          name: 'Decor Add-ons',
          slug: 'addons',
          description: 'Architectural lighting, planter walls, smart glazing & deck kits.',
          image: 'assets/garden-pavilion.jpg',
          discountPercent: 0,
          active: true
        }
      ],
      vendors: [
        {
          id: 'vnd-1',
          name: 'Aether Steelworks',
          contactPerson: 'Rajesh Kulkarni',
          email: 'sales@aethersteel.in',
          phone: '+91 98111 22345',
          city: 'Pune',
          specialty: 'Structural Steel & Office Pods',
          commissionPercent: 12,
          rating: 4.9,
          status: 'active',
          totalPayout: 1480000,
          pendingPayout: 185000,
          upiRef: 'aethersteel@icici',
          joinedAt: daysAgo(180)
        },
        {
          id: 'vnd-2',
          name: 'Timberline Modular',
          contactPerson: 'Meera Nair',
          email: 'meera@timberlinemod.in',
          phone: '+91 98450 67890',
          city: 'Bengaluru',
          specialty: 'Home Lounges & Cedar Cladding',
          commissionPercent: 10,
          rating: 4.8,
          status: 'active',
          totalPayout: 960000,
          pendingPayout: 112000,
          upiRef: 'timberline@hdfcbank',
          joinedAt: daysAgo(150)
        },
        {
          id: 'vnd-3',
          name: 'Kroma Retail Pods',
          contactPerson: 'Vikram Sethi',
          email: 'partners@kromapods.in',
          phone: '+91 98712 33410',
          city: 'Mumbai',
          specialty: 'Mall Kiosks & Retail Showrooms',
          commissionPercent: 14,
          rating: 4.7,
          status: 'active',
          totalPayout: 1220000,
          pendingPayout: 210000,
          upiRef: 'kromapods@axisbank',
          joinedAt: daysAgo(120)
        },
        {
          id: 'vnd-4',
          name: 'VerdeCraft Living',
          contactPerson: 'Ananya Deshmukh',
          email: 'hello@verdecraft.in',
          phone: '+91 99230 11902',
          city: 'Hyderabad',
          specialty: 'Biophilic Walls & Decor Add-ons',
          commissionPercent: 15,
          rating: 4.6,
          status: 'pending',
          totalPayout: 310000,
          pendingPayout: 48000,
          upiRef: 'verdecraft@ybl',
          joinedAt: daysAgo(45)
        }
      ],
      purchaseOrders: [
        {
          id: 'PO-2026-101',
          vendorId: 'vnd-1',
          productId: 'prd-3',
          qty: 4,
          unitCost: 185000,
          status: 'ordered',
          expectedDate: daysFromNow(10),
          createdAt: daysAgo(4)
        },
        {
          id: 'PO-2026-102',
          vendorId: 'vnd-3',
          productId: 'prd-2',
          qty: 3,
          unitCost: 230000,
          status: 'received',
          expectedDate: daysAgo(2),
          createdAt: daysAgo(18)
        }
      ],
      products: [
        {
          id: 'prd-1',
          sku: 'MC-HM-201',
          name: 'Veranda Sage Garden Studio',
          category: 'home',
          vendorId: 'vnd-2',
          size: '20 ft',
          dimensions: '20 × 8 × 8.6 ft',
          material: 'Corten Steel & Kiln-Dried Oak',
          mrp: 385000,
          price: 325000,
          costPrice: 215000,
          stock: 8,
          lowStockThreshold: 3,
          status: 'active',
          featured: true,
          badge: 'Bestseller',
          rating: 4.9,
          reviewsCount: 34,
          leadTime: '14–18 days',
          warranty: '10 Years Structural',
          image: 'assets/home-container.jpg',
          colors: [
            { name: 'Sage Matte', hex: '#7a8f7c' },
            { name: 'Charcoal Fluted', hex: '#2c3034' },
            { name: 'Warm Sand', hex: '#c8b39a' }
          ],
          addons: [
            { id: 'ad-solar', name: '2kW Solar Roof Array', price: 48000 },
            { id: 'ad-ac', name: 'Split Inverter AC (1.5T)', price: 32000 },
            { id: 'ad-deck', name: 'Composite Timber Deck', price: 28000 }
          ],
          description: 'Turn a backyard or courtyard into a serene architectural retreat. Finished with insulated sage steel panels, full-height sliding glazing, recessed brass lighting, and warm oak wall cladding.',
          highlights: ['Thermal rockwool insulation', 'Double-glazed sliding patio doors', 'Pre-wired LED & power conduits', 'Weatherproof drainage roof']
        },
        {
          id: 'prd-2',
          sku: 'MC-ML-304',
          name: 'Aurelia Mall Atrium Kiosk',
          category: 'mall',
          vendorId: 'vnd-3',
          size: '16 ft',
          dimensions: '16 × 8 × 9 ft',
          material: 'Champagne Aluminum & Black Steel',
          mrp: 440000,
          price: 379000,
          costPrice: 248000,
          stock: 5,
          lowStockThreshold: 2,
          status: 'active',
          featured: true,
          badge: 'Mall Ready',
          rating: 4.8,
          reviewsCount: 22,
          leadTime: '12–15 days',
          warranty: '8 Years Structural',
          image: 'assets/mall-container.jpg',
          colors: [
            { name: 'Champagne & Onyx', hex: '#c4a472' },
            { name: 'Matte Obsidian', hex: '#1e1f22' },
            { name: 'Pearl Ivory', hex: '#eae5dc' }
          ],
          addons: [
            { id: 'ad-pos', name: 'Integrated POS Counter & Lockbox', price: 22000 },
            { id: 'ad-sign', name: 'Backlit Acrylic Fascia Panel', price: 18500 },
            { id: 'ad-sec', name: 'Motorized Roller Shutter', price: 36000 }
          ],
          description: 'Designed for high-footfall shopping malls and luxury retail exhibitions. Features backlit product niches, a customizable signage header, indoor tropical planter trough, and modular display shelving.',
          highlights: ['Fire-rated commercial interiors', 'Plug-and-play track lighting', 'Forklift & crane anchor points', 'Custom brand wrap compatible']
        },
        {
          id: 'prd-3',
          sku: 'MC-OF-401',
          name: 'Nexus Acoustic Office Pod',
          category: 'office',
          vendorId: 'vnd-1',
          size: '20 ft',
          dimensions: '20 × 8 × 8.8 ft',
          material: 'Graphite Steel & Walnut Acoustic Slats',
          mrp: 495000,
          price: 418000,
          costPrice: 272000,
          stock: 6,
          lowStockThreshold: 2,
          status: 'active',
          featured: true,
          badge: 'Top Rated',
          rating: 4.9,
          reviewsCount: 41,
          leadTime: '16–20 days',
          warranty: '10 Years Structural',
          image: 'assets/office-container.jpg',
          colors: [
            { name: 'Graphite Slate', hex: '#383d42' },
            { name: 'Brushed Bronze', hex: '#6e5844' },
            { name: 'Arctic Mist', hex: '#d8dde0' }
          ],
          addons: [
            { id: 'ad-moss', name: 'Biophilic Preserved Moss Wall', price: 24000 },
            { id: 'ad-smart', name: 'Smart Glass Privacy Film', price: 54000 },
            { id: 'ad-data', name: 'CAT6 + Fiber Rack & UPS Bay', price: 19500 }
          ],
          description: 'A whisper-quiet workspace engineered for hybrid teams and creative headquarters. Acoustic walnut slats, daylight glazing, recessed ventilation, and ergonomic cable management keep focus effortless.',
          highlights: ['38 dB acoustic reduction', 'Fresh-air silent ventilation', 'CAT6 & USB-C floor boxes', 'Anti-glare tempered glass']
        },
        {
          id: 'prd-4',
          sku: 'MC-HM-209',
          name: 'Solstice Poolside Lounge Bar',
          category: 'home',
          vendorId: 'vnd-2',
          size: '20 ft',
          dimensions: '20 × 8 × 8.6 ft',
          material: 'Terracotta Steel & Sintered Stone',
          mrp: 360000,
          price: 299000,
          costPrice: 198000,
          stock: 4,
          lowStockThreshold: 2,
          status: 'active',
          featured: true,
          badge: 'Save 17%',
          rating: 4.8,
          reviewsCount: 19,
          leadTime: '15–18 days',
          warranty: '8 Years Structural',
          image: 'assets/terrace-bar.jpg',
          colors: [
            { name: 'Terracotta Rust', hex: '#9e5c47' },
            { name: 'Espresso Matte', hex: '#3c2e28' },
            { name: 'Coastal Navy', hex: '#283d52' }
          ],
          addons: [
            { id: 'ad-sink', name: 'Stainless Bar Sink & Mini Plumbing', price: 26000 },
            { id: 'ad-audio', name: 'Weatherproof 4-Speaker Audio', price: 21000 },
            { id: 'ad-stool', name: 'Set of 6 Woven Bar Stools', price: 32000 }
          ],
          description: 'Elevate rooftops, villas, and poolside gardens with a hydraulic fold-out serving awning, monolithic stone counter, under-bar refrigeration bay, and warm festoon lighting hooks.',
          highlights: ['Hydraulic gas-strut serving hatch', 'Marine-grade anti-rust coat', 'Integrated bottle shelving', 'Outdoor IP65 socket bank']
        },
        {
          id: 'prd-5',
          sku: 'MC-ML-312',
          name: 'VerdeBrew Espresso Kiosk Pod',
          category: 'mall',
          vendorId: 'vnd-3',
          size: '12 ft',
          dimensions: '12 × 7.5 × 8.6 ft',
          material: 'Ribbed Emerald Steel & White Oak',
          mrp: 310000,
          price: 265000,
          costPrice: 175000,
          stock: 7,
          lowStockThreshold: 3,
          status: 'active',
          featured: false,
          badge: 'New',
          rating: 4.9,
          reviewsCount: 15,
          leadTime: '10–14 days',
          warranty: '8 Years Structural',
          image: 'assets/coffee-kiosk.jpg',
          colors: [
            { name: 'Emerald Ribbed', hex: '#2d5a47' },
            { name: 'Saffron Cream', hex: '#d8be8a' },
            { name: 'Noir Matte', hex: '#222426' }
          ],
          addons: [
            { id: 'ad-plumb', name: 'Food-Grade Water Filtration Kit', price: 19000 },
            { id: 'ad-fridge', name: 'Under-Counter Display Chiller', price: 38000 }
          ],
          description: 'Purpose-built for specialty coffee, bakeries, and dessert concepts inside malls, plazas, and airports. Compact footprint with arched service window, warm oak bar, and globe pendants.',
          highlights: ['FSSAI-friendly stainless prep zone', '16A heavy-duty espresso circuit', 'Arched panoramic service window', 'Quick-deploy leveling feet']
        },
        {
          id: 'prd-6',
          sku: 'MC-OF-418',
          name: 'Meridian Executive Boardroom',
          category: 'office',
          vendorId: 'vnd-1',
          size: '40 ft',
          dimensions: '40 × 8 × 9.5 ft',
          material: 'Bronze Architectural Steel & Low-E Glass',
          mrp: 780000,
          price: 685000,
          costPrice: 465000,
          stock: 2,
          lowStockThreshold: 2,
          status: 'active',
          featured: true,
          badge: 'Flagship',
          rating: 5.0,
          reviewsCount: 11,
          leadTime: '22–28 days',
          warranty: '12 Years Structural',
          image: 'assets/meeting-suite.jpg',
          colors: [
            { name: 'Matte Bronze', hex: '#685443' },
            { name: 'Anthracite', hex: '#2d3136' }
          ],
          addons: [
            { id: 'ad-av', name: '85" 4K Display & Video Bar Wall', price: 115000 },
            { id: 'ad-table', name: '12-Seat Solid Ash Conference Table', price: 82000 },
            { id: 'ad-hvac', name: 'Dual-Zone Concealed Cassette AC', price: 68000 }
          ],
          description: 'Command presence with a glass-wrapped executive meeting suite tailored for corporate headquarters, real estate experience centers, and luxury industrial campuses.',
          highlights: ['Seats 10–14 comfortably', 'Linear dimmable architectural LEDs', 'Integrated AV & screen wall', 'Double-sealed stormproof entry']
        },
        {
          id: 'prd-7',
          sku: 'MC-HM-215',
          name: 'CedarSky Rooftop Pavilion',
          category: 'home',
          vendorId: 'vnd-4',
          size: '16 ft',
          dimensions: '16 × 10 × 8.8 ft',
          material: 'Western Red Cedar & Dark Steel',
          mrp: 320000,
          price: 279000,
          costPrice: 184000,
          stock: 5,
          lowStockThreshold: 2,
          status: 'active',
          featured: false,
          badge: 'Eco Line',
          rating: 4.8,
          reviewsCount: 27,
          leadTime: '14–16 days',
          warranty: '10 Years Frame',
          image: 'assets/garden-pavilion.jpg',
          colors: [
            { name: 'Natural Cedar', hex: '#9e6b43' },
            { name: 'Smoked Walnut', hex: '#523b2c' }
          ],
          addons: [
            { id: 'ad-drip', name: 'Automated Drip Irrigation Planters', price: 16500 },
            { id: 'ad-pergola', name: 'Retractable Louver Canopy', price: 42000 }
          ],
          description: 'An open-air living sanctuary featuring slatted cedar privacy screens, integrated biophilic planter walls, built-in timber lounge bench, and warm low-glare perimeter floor lights.',
          highlights: ['Modular living green wall', 'Concealed built-in bench storage', 'UV-treated exterior timber oil', 'Wind-load engineered frame']
        },
        {
          id: 'prd-8',
          sku: 'MC-OF-425',
          name: 'Monolith Courtyard Signature',
          category: 'office',
          vendorId: 'vnd-1',
          size: '40 ft',
          dimensions: '40 × 12 × 9.5 ft',
          material: 'Fluted Charcoal Steel & Cedar Soffits',
          mrp: 920000,
          price: 825000,
          costPrice: 560000,
          stock: 2,
          lowStockThreshold: 1,
          status: 'active',
          featured: true,
          badge: 'Signature',
          rating: 5.0,
          reviewsCount: 8,
          leadTime: '28–35 days',
          warranty: '15 Years Structural',
          image: 'assets/hero-container.jpg',
          colors: [
            { name: 'Fluted Charcoal', hex: '#26292d' },
            { name: 'Architectural Stone', hex: '#8f897e' }
          ],
          addons: [
            { id: 'ad-smartlock', name: 'Biometric Access & CCTV Suite', price: 34000 },
            { id: 'ad-solar4', name: '5kW Off-Grid Solar + Battery', price: 145000 }
          ],
          description: 'Our flagship architectural pavilion engineered for flagship sales galleries, hospitality suites, boutique corporate HQs, and luxury villa extensions.',
          highlights: ['Floor-to-ceiling thermal glass', 'Warm cove perimeter LEDs', 'Custom MEP & bathroom rough-in', 'White-glove crane installation']
        },
        {
          id: 'prd-9',
          sku: 'MC-AD-501',
          name: 'Biophilic Vertical Planter Wall',
          category: 'addons',
          vendorId: 'vnd-4',
          size: '8 ft panel',
          dimensions: '8 × 6 × 0.6 ft',
          material: 'Powder-Coated Aluminum & Hydro Felt',
          mrp: 48000,
          price: 38500,
          costPrice: 22000,
          stock: 24,
          lowStockThreshold: 6,
          status: 'active',
          featured: false,
          badge: 'Add-on',
          rating: 4.7,
          reviewsCount: 31,
          leadTime: '5–7 days',
          warranty: '3 Years',
          image: 'assets/garden-pavilion.jpg',
          colors: [
            { name: 'Matte Black Frame', hex: '#1e1f22' },
            { name: 'Brushed Gold Frame', hex: '#b89457' }
          ],
          addons: [
            { id: 'ad-auto-water', name: 'Timer Drip Pump Kit', price: 6500 }
          ],
          description: 'Clip-on modular green wall designed to fit any ModuCraft container interior or exterior facade, supporting live succulents, ferns, or zero-maintenance preserved moss.',
          highlights: ['Tool-free magnetic bracket rail', 'Concealed water catch tray', 'UV & moisture resistant', 'Fits 10/16/20/40 ft units']
        },
        {
          id: 'prd-10',
          sku: 'MC-AD-509',
          name: 'Warm Architectural LED Cove Kit',
          category: 'addons',
          vendorId: 'vnd-3',
          size: '20 ft pack',
          dimensions: '20 linear meters',
          material: 'Anodized Aluminum & 3000K Diffusers',
          mrp: 28000,
          price: 21500,
          costPrice: 12000,
          stock: 38,
          lowStockThreshold: 10,
          status: 'active',
          featured: false,
          badge: 'Smart Ready',
          rating: 4.8,
          reviewsCount: 47,
          leadTime: '3–5 days',
          warranty: '3 Years',
          image: 'assets/hero-container.jpg',
          colors: [
            { name: '3000K Warm White', hex: '#f4d6a0' },
            { name: '4000K Neutral', hex: '#f5f2ea' }
          ],
          addons: [
            { id: 'ad-dimmer', name: 'Wi-Fi App & Voice Dimmer Hub', price: 4200 }
          ],
          description: 'Elevate container ambiance with IP65 architectural recessed linear LED channels, glare-free opal diffusers, and dimmable drivers compatible with Alexa and Google Home.',
          highlights: ['CRI 95+ color accuracy', 'IP65 indoor/outdoor rated', 'Flicker-free drivers included', 'Easy snap-in tracks']
        },
        {
          id: 'prd-11',
          sku: 'MC-ML-328',
          name: 'Gallery Pop-Up Fashion Container',
          category: 'mall',
          vendorId: 'vnd-3',
          size: '20 ft',
          dimensions: '20 × 8 × 9 ft',
          material: 'Matte Steel & Fluted Glass',
          mrp: 490000,
          price: 429000,
          costPrice: 286000,
          stock: 3,
          lowStockThreshold: 2,
          status: 'active',
          featured: false,
          badge: 'Limited',
          rating: 4.7,
          reviewsCount: 13,
          leadTime: '14–18 days',
          warranty: '8 Years Structural',
          image: 'assets/mall-container.jpg',
          colors: [
            { name: 'Obsidian Black', hex: '#1d1f23' },
            { name: 'Warm Champagne', hex: '#ccb38f' }
          ],
          addons: [
            { id: 'ad-mirror', name: 'Backlit Fitting Mirror Suite', price: 24000 },
            { id: 'ad-rack', name: 'Modular Brass Hanging Rails', price: 18000 }
          ],
          description: 'A boutique-grade walk-in retail container complete with recessed changing alcove, backlit display shelving, terrazzo vinyl floor, and bold storefront framing.',
          highlights: ['Includes compact trial room', 'Reinforced jewelry/apparel rails', 'Zero-mess mall installation', 'Easy relocate between events']
        },
        {
          id: 'prd-12',
          sku: 'MC-HM-230',
          name: 'Atrium Guest Villa Suite',
          category: 'home',
          vendorId: 'vnd-2',
          size: '40 ft',
          dimensions: '40 × 8 × 9 ft',
          material: 'Insulated Corten Steel & Oak Paneling',
          mrp: 720000,
          price: 639000,
          costPrice: 430000,
          stock: 1,
          lowStockThreshold: 2,
          status: 'active',
          featured: false,
          badge: 'Low Stock',
          rating: 4.9,
          reviewsCount: 18,
          leadTime: '24–30 days',
          warranty: '12 Years Structural',
          image: 'assets/home-container.jpg',
          colors: [
            { name: 'Sage & Oak', hex: '#7a8f7c' },
            { name: 'Sandstone', hex: '#bfa98d' }
          ],
          addons: [
            { id: 'ad-bath', name: 'Compact Luxury Ensuite Bath', price: 98000 },
            { id: 'ad-kitchen', name: 'Minimalist Pantry Kitchenette', price: 64000 }
          ],
          description: 'Ready for boutique farmhouses, Airbnb retreats, or backyard guest suites. Combines full thermal comfort, expansive garden glass, warm lighting, and bespoke cabinetry.',
          highlights: ['Full residential insulation', 'King bedroom + lounge layout', 'Concealed wardrobe joinery', 'Ready for slab or pier mount']
        }
      ],
      coupons: [
        {
          id: 'cpn-1',
          code: 'WELCOME10',
          description: '10% off first container or add-on order',
          type: 'percent',
          value: 10,
          minOrder: 20000,
          maxDiscount: 50000,
          categoryScope: 'all',
          usageLimit: 200,
          usedCount: 34,
          expiresAt: daysFromNow(90),
          active: true
        },
        {
          id: 'cpn-2',
          code: 'MALLPRO15',
          description: '15% off Mall & Retail containers',
          type: 'percent',
          value: 15,
          minOrder: 200000,
          maxDiscount: 85000,
          categoryScope: 'mall',
          usageLimit: 50,
          usedCount: 9,
          expiresAt: daysFromNow(60),
          active: true
        },
        {
          id: 'cpn-3',
          code: 'OFFICE50K',
          description: 'Flat ₹50,000 off Office pods above ₹3,50,000',
          type: 'fixed',
          value: 50000,
          minOrder: 350000,
          maxDiscount: 50000,
          categoryScope: 'office',
          usageLimit: 30,
          usedCount: 7,
          expiresAt: daysFromNow(45),
          active: true
        },
        {
          id: 'cpn-4',
          code: 'FESTIVE20',
          description: 'Seasonal 20% off (max ₹60,000)',
          type: 'percent',
          value: 20,
          minOrder: 150000,
          maxDiscount: 60000,
          categoryScope: 'all',
          usageLimit: 100,
          usedCount: 100,
          expiresAt: daysAgo(5).slice(0, 10),
          active: false
        }
      ],
      users: [
        {
          id: 'usr-admin',
          name: 'Shiv Admin',
          email: 'admin@moducraft.in',
          password: 'admin123',
          role: 'admin',
          phone: '+91 98200 44120',
          city: 'Gurugram',
          status: 'active',
          totalOrders: 0,
          totalSpent: 0,
          joinedAt: daysAgo(210)
        },
        {
          id: 'usr-vendor',
          name: 'Rajesh Kulkarni',
          email: 'vendor@moducraft.in',
          password: 'vendor123',
          role: 'vendor',
          vendorId: 'vnd-1',
          phone: '+91 98111 22345',
          city: 'Pune',
          status: 'active',
          totalOrders: 0,
          totalSpent: 0,
          joinedAt: daysAgo(180)
        },
        {
          id: 'usr-1',
          name: 'Priya Sharma',
          email: 'priya@example.com',
          password: 'user123',
          role: 'customer',
          phone: '+91 98102 55411',
          city: 'New Delhi',
          status: 'vip',
          totalOrders: 2,
          totalSpent: 392350,
          joinedAt: daysAgo(92)
        },
        {
          id: 'usr-2',
          name: 'Arjun Malhotra',
          email: 'arjun.m@apexmalls.in',
          password: 'user123',
          role: 'customer',
          phone: '+91 98201 77882',
          city: 'Mumbai',
          status: 'vip',
          totalOrders: 2,
          totalSpent: 896800,
          joinedAt: daysAgo(75)
        },
        {
          id: 'usr-3',
          name: 'Neha Verma',
          email: 'neha@vermastudio.in',
          password: 'user123',
          role: 'customer',
          phone: '+91 97170 33219',
          city: 'Bengaluru',
          status: 'active',
          totalOrders: 1,
          totalSpent: 493240,
          joinedAt: daysAgo(40)
        },
        {
          id: 'usr-4',
          name: 'Rohan Patel',
          email: 'rohan@patelgroup.in',
          password: 'user123',
          role: 'customer',
          phone: '+91 98980 61204',
          city: 'Ahmedabad',
          status: 'active',
          totalOrders: 1,
          totalSpent: 312700,
          joinedAt: daysAgo(18)
        }
      ],
      orders: [
        {
          id: 'ORD-2026-4081',
          userId: 'usr-2',
          customerName: 'Arjun Malhotra',
          customerEmail: 'arjun.m@apexmalls.in',
          customerPhone: '+91 98201 77882',
          shippingAddress: 'Skyline Mall Atrium, Lower Parel, Mumbai 400013',
          items: [
            { productId: 'prd-2', name: 'Aurelia Mall Atrium Kiosk', color: 'Champagne & Onyx', addons: ['Backlit Acrylic Fascia Panel'], unitPrice: 397500, qty: 2 }
          ],
          subtotal: 795000,
          discount: 35000,
          couponCode: 'MALLPRO15',
          tax: 136800,
          shipping: 0,
          total: 896800,
          paymentMethod: 'Bank Transfer / NEFT',
          paymentStatus: 'paid',
          status: 'delivered',
          notes: 'Nighttime crane slot confirmed with mall operations.',
          createdAt: daysAgo(52)
        },
        {
          id: 'ORD-2026-4082',
          userId: 'usr-1',
          customerName: 'Priya Sharma',
          customerEmail: 'priya@example.com',
          customerPhone: '+91 98102 55411',
          shippingAddress: '14 Gulmohar Enclave, New Delhi 110049',
          items: [
            { productId: 'prd-1', name: 'Veranda Sage Garden Studio', color: 'Sage Matte', addons: ['Split Inverter AC (1.5T)'], unitPrice: 357000, qty: 1 }
          ],
          subtotal: 357000,
          discount: 24500,
          couponCode: 'WELCOME10',
          tax: 59850,
          shipping: 0,
          total: 392350,
          paymentMethod: 'UPI / Card',
          paymentStatus: 'paid',
          status: 'shipped',
          notes: 'Flatbed dispatch scheduled from Pune yard.',
          createdAt: daysAgo(14)
        },
        {
          id: 'ORD-2026-4083',
          userId: 'usr-3',
          customerName: 'Neha Verma',
          customerEmail: 'neha@vermastudio.in',
          customerPhone: '+91 97170 33219',
          shippingAddress: 'Indiranagar 100ft Rd, Bengaluru 560038',
          items: [
            { productId: 'prd-3', name: 'Nexus Acoustic Office Pod', color: 'Graphite Slate', addons: [], unitPrice: 418000, qty: 1 }
          ],
          subtotal: 418000,
          discount: 0,
          couponCode: '',
          tax: 75240,
          shipping: 0,
          total: 493240,
          paymentMethod: 'Corporate Invoice',
          paymentStatus: 'partial',
          status: 'manufacturing',
          notes: '50% advance received. Acoustic paneling in progress.',
          createdAt: daysAgo(7)
        },
        {
          id: 'ORD-2026-4084',
          userId: 'usr-4',
          customerName: 'Rohan Patel',
          customerEmail: 'rohan@patelgroup.in',
          customerPhone: '+91 98980 61204',
          shippingAddress: 'SG Highway Villa 9, Ahmedabad 380054',
          items: [
            { productId: 'prd-5', name: 'VerdeBrew Espresso Kiosk Pod', color: 'Emerald Ribbed', addons: [], unitPrice: 265000, qty: 1 }
          ],
          subtotal: 265000,
          discount: 0,
          couponCode: '',
          tax: 47700,
          shipping: 0,
          total: 312700,
          paymentMethod: 'UPI / Card',
          paymentStatus: 'pending',
          status: 'confirmed',
          notes: 'Awaiting site leveling photos before dispatch.',
          createdAt: daysAgo(3)
        },
        {
          id: 'ORD-2026-4085',
          userId: 'usr-1',
          customerName: 'Priya Sharma',
          customerEmail: 'priya@example.com',
          customerPhone: '+91 98102 55411',
          shippingAddress: '14 Gulmohar Enclave, New Delhi 110049',
          items: [
            { productId: 'prd-9', name: 'Biophilic Vertical Planter Wall', color: 'Matte Black Frame', addons: [], unitPrice: 38500, qty: 2 }
          ],
          subtotal: 77000,
          discount: 0,
          couponCode: '',
          tax: 13860,
          shipping: 12000,
          total: 102860,
          paymentMethod: 'UPI / Card',
          paymentStatus: 'paid',
          status: 'pending',
          notes: 'Include live succulent starter kit.',
          createdAt: daysAgo(1)
        }
      ],
      reviews: [
        {
          id: 'rev-1',
          productId: 'prd-1',
          author: 'Priya Sharma',
          rating: 5,
          comment: 'Absolutely transformed our courtyard! Insulation keeps it cool even in peak summer afternoon light.',
          status: 'approved',
          createdAt: daysAgo(25)
        },
        {
          id: 'rev-2',
          productId: 'prd-2',
          author: 'Arjun Malhotra',
          rating: 5,
          comment: 'Our mall footfall jumped immediately after setting up the Aurelia kiosk. Stunning champagne finish.',
          status: 'approved',
          createdAt: daysAgo(31)
        },
        {
          id: 'rev-3',
          productId: 'prd-3',
          author: 'Neha Verma',
          rating: 5,
          comment: 'The acoustic walnut slats make video calls sound studio-grade. Installed in a single afternoon.',
          status: 'approved',
          createdAt: daysAgo(12)
        },
        {
          id: 'rev-4',
          productId: 'prd-5',
          author: 'Karan Bedi',
          rating: 4,
          comment: 'Compact and super stylish coffee pod. Wish lead time was a couple days shorter, otherwise flawless.',
          status: 'pending',
          createdAt: daysAgo(2)
        }
      ],
      quotes: [
        {
          id: 'QT-1041',
          name: 'Siddharth Rao',
          email: 's.rao@urbanplaza.in',
          phone: '+91 98490 55101',
          spaceType: 'mall',
          size: '40 ft custom double-deck',
          budget: '₹18L – ₹25L',
          message: 'Need 3 interconnected pop-up retail containers for our Hyderabad mall festival launch.',
          status: 'quoted',
          quotedAmount: 2150000,
          adminNote: 'Sent 3D layout & delivery schedule for 4 weeks.',
          createdAt: daysAgo(5)
        },
        {
          id: 'QT-1042',
          name: 'Kavita Menon',
          email: 'kavita@menonarchitects.in',
          phone: '+91 98451 20091',
          spaceType: 'office',
          size: '20 ft acoustic suite',
          budget: '₹4L – ₹6L',
          message: 'Looking for custom sage exterior finish to match our campus facade.',
          status: 'new',
          quotedAmount: 0,
          adminNote: '',
          createdAt: daysAgo(1)
        }
      ],
      auditLog: [
        { id: 'log-1', actor: 'Shiv Admin', action: 'Store initialized with catalog seed data', category: 'system', timestamp: daysAgo(10) },
        { id: 'log-2', actor: 'Shiv Admin', action: 'Updated Mall & Retail category discount to 5%', category: 'pricing', timestamp: daysAgo(4) },
        { id: 'log-3', actor: 'Shiv Admin', action: 'Moved order ORD-2026-4083 to Manufacturing', category: 'orders', timestamp: daysAgo(2) }
      ],
      cart: [],
      wishlist: ['prd-1', 'prd-6']
    };
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const fresh = seedData();
        save(fresh);
        return fresh;
      }
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.products || !parsed.settings) {
        const fresh = seedData();
        save(fresh);
        return fresh;
      }
      return parsed;
    } catch (e) {
      const fresh = seedData();
      save(fresh);
      return fresh;
    }
  }

  function save(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return data;
  }

  function resetAll() {
    const fresh = seedData();
    save(fresh);
    return fresh;
  }

  function getSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function setSession(user) {
    if (!user) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
    const safeUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      vendorId: user.vendorId || null,
      phone: user.phone || '',
      city: user.city || ''
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(safeUser));
    return safeUser;
  }

  function logAudit(data, action, category = 'general', actorOverride) {
    const session = getSession();
    const actor = actorOverride || (session ? session.name : 'System');
    data.auditLog = data.auditLog || [];
    data.auditLog.unshift({
      id: 'log-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      actor,
      action,
      category,
      timestamp: new Date().toISOString()
    });
    if (data.auditLog.length > 150) {
      data.auditLog.length = 150;
    }
  }

  function formatMoney(amount, currencyOverride) {
    const data = load();
    const curCode = currencyOverride || data.settings.currency || 'INR';
    const cur = CURRENCY_MAP[curCode] || CURRENCY_MAP.INR;
    const converted = Number(amount || 0) * cur.rate;
    const hasDecimals = curCode !== 'INR' && Math.abs(converted % 1) > 0.001;
    return new Intl.NumberFormat(cur.locale, {
      style: 'currency',
      currency: cur.code,
      maximumFractionDigits: hasDecimals ? 2 : 0,
      minimumFractionDigits: 0
    }).format(converted);
  }

  function getEffectivePrice(product, data) {
    const store = data || load();
    const basePrice = Number(product.price || 0);
    const cat = (store.categories || []).find((c) => c.id === product.category);
    const catDisc = cat ? Number(cat.discountPercent || 0) : 0;
    const globalDisc = Number(store.settings.globalDiscountPercent || 0);
    const appliedDisc = Math.max(catDisc, globalDisc);
    const finalPrice = appliedDisc > 0 ? Math.round(basePrice * (1 - appliedDisc / 100)) : basePrice;
    const mrp = Math.max(Number(product.mrp || basePrice), basePrice);
    const savingsPercent = mrp > finalPrice ? Math.round(((mrp - finalPrice) / mrp) * 100) : 0;
    return { basePrice, finalPrice, mrp, appliedDisc, savingsPercent };
  }

  function validateCoupon(code, subtotal, items, data) {
    const store = data || load();
    const clean = String(code || '').trim().toUpperCase();
    if (!clean) return { valid: false, error: 'Please enter a coupon code.' };
    const coupon = (store.coupons || []).find((c) => c.code.toUpperCase() === clean);
    if (!coupon) return { valid: false, error: 'Invalid coupon code.' };
    if (!coupon.active) return { valid: false, error: 'This coupon is currently inactive.' };
    if (coupon.expiresAt) {
      const expStr = String(coupon.expiresAt).includes('T') ? coupon.expiresAt : coupon.expiresAt + 'T23:59:59';
      if (new Date(expStr) < new Date()) {
        return { valid: false, error: 'This coupon has expired.' };
      }
    }
    if (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit) {
      return { valid: false, error: 'This coupon has reached its usage limit.' };
    }
    let eligibleSubtotal = Number(subtotal || 0);
    if (coupon.categoryScope && coupon.categoryScope !== 'all' && Array.isArray(items)) {
      eligibleSubtotal = items.reduce((sum, item) => {
        const prod = store.products.find((p) => p.id === item.productId);
        if (prod && prod.category === coupon.categoryScope) {
          return sum + Number(item.unitPrice || 0) * Number(item.qty || 1);
        }
        return sum;
      }, 0);
      if (eligibleSubtotal <= 0) {
        return { valid: false, error: `Coupon applies only to ${coupon.categoryScope} items.` };
      }
    }
    if (eligibleSubtotal < Number(coupon.minOrder || 0)) {
      return { valid: false, error: `Minimum order of ${formatMoney(coupon.minOrder)} required.` };
    }
    let discount = 0;
    if (coupon.type === 'percent') {
      discount = Math.round((eligibleSubtotal * Number(coupon.value || 0)) / 100);
      if (coupon.maxDiscount > 0) discount = Math.min(discount, Number(coupon.maxDiscount));
    } else {
      discount = Number(coupon.value || 0);
    }
    discount = Math.min(discount, eligibleSubtotal);
    return { valid: true, coupon, discount };
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDate(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function genId(prefix) {
    return `${prefix}-${Date.now().toString(36)}-${Math.floor(Math.random() * 999)}`;
  }

  function downloadFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 500);
  }

  function exportCSV(rows, headers, filename) {
    const escapeCell = (val) => {
      const s = String(val == null ? '' : val);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const csv = [
      headers.map((h) => escapeCell(h.label)).join(','),
      ...rows.map((row) => headers.map((h) => escapeCell(typeof h.get === 'function' ? h.get(row) : row[h.key])).join(','))
    ].join('\n');
    downloadFile(filename, csv, 'text/csv;charset=utf-8;');
  }

  function exportJSON() {
    const data = load();
    downloadFile(
      `moducraft-backup-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(data, null, 2),
      'application/json'
    );
  }

  function importJSON(rawText) {
    const parsed = JSON.parse(rawText);
    if (!parsed || !Array.isArray(parsed.products) || !parsed.settings) {
      throw new Error('Invalid ModuCraft backup file format.');
    }
    logAudit(parsed, 'Restored store backup from JSON file', 'system');
    save(parsed);
    return parsed;
  }

  global.ModuStore = {
    STORAGE_KEY,
    SESSION_KEY,
    CURRENCY_MAP,
    load,
    save,
    resetAll,
    getSession,
    setSession,
    logAudit,
    formatMoney,
    formatDate,
    getEffectivePrice,
    validateCoupon,
    esc,
    genId,
    exportCSV,
    exportJSON,
    importJSON,
    downloadFile
  };
})(window);
