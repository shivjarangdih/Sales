import { Router } from 'express';
import { z } from 'zod';
import { prisma, logAudit } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

export const storeRouter = Router();

export function serializeSetting(s: any) {
  if (!s) return null;
  return {
    ...s,
    taxRate: Number(s.taxRate),
    shippingFee: Number(s.shippingFee),
    freeShippingThreshold: Number(s.freeShippingThreshold),
    globalDiscountPercent: Number(s.globalDiscountPercent)
  };
}

export function serializeCategory(c: any) {
  return { ...c, discountPercent: Number(c.discountPercent) };
}

storeRouter.get('/bootstrap', async (_req, res) => {
  const [settings, categories, products, coupons, reviews, pageContent, promotions] = await Promise.all([
    prisma.storeSetting.findUnique({ where: { id: 1 } }),
    prisma.category.findMany({ where: { active: true }, orderBy: { sortOrder: 'asc' } }),
    prisma.product.findMany({
      where: { status: 'ACTIVE' },
      include: { vendor: { select: { id: true, name: true, city: true } } },
      orderBy: [{ featured: 'desc' }, { createdAt: 'desc' }]
    }),
    prisma.coupon.findMany({
      where: { active: true },
      select: { id: true, code: true, description: true, type: true, value: true, minOrder: true, maxDiscount: true, categoryScope: true, usageLimit: true, usedCount: true, expiresAt: true, active: true }
    }),
    prisma.review.findMany({ where: { status: 'APPROVED' }, orderBy: { createdAt: 'desc' }, take: 12 }),
    prisma.pageContent.findUnique({ where: { id: 'home' } }),
    prisma.promotion.findMany({ where: { active: true }, orderBy: { createdAt: 'desc' } })
  ]);

  res.json({
    settings: serializeSetting(settings),
    categories: categories.map(serializeCategory),
    products: products.map((p) => ({
      id: p.id, sku: p.sku, name: p.name, categoryId: p.categoryId, vendorId: p.vendorId, vendor: p.vendor,
      size: p.size, dimensions: p.dimensions, material: p.material,
      mrp: Number(p.mrp), price: Number(p.price), stock: p.stock, lowStockThreshold: p.lowStockThreshold,
      status: p.status, featured: p.featured, badge: p.badge, rating: Number(p.rating), reviewsCount: p.reviewsCount,
      leadTime: p.leadTime, warranty: p.warranty, image: p.image,
      colors: p.colorsJson, addons: p.addonsJson, description: p.description, highlights: p.highlightsJson
    })),
    coupons: coupons.map((c) => ({ ...c, value: Number(c.value), minOrder: Number(c.minOrder), maxDiscount: Number(c.maxDiscount) })),
    reviews,
    pageContent: pageContent ? pageContent.contentJson : null,
    promotions: promotions.map((pr) => ({ ...pr, discountPercent: Number(pr.discountPercent) }))
  });
});

storeRouter.get('/content', async (_req, res) => {
  const row = await prisma.pageContent.findUnique({ where: { id: 'home' } });
  res.json(row ? row.contentJson : null);
});

storeRouter.put('/content', requireAuth, requireRole('ADMIN', 'DESIGNER'), async (req, res) => {
  const updated = await prisma.pageContent.upsert({
    where: { id: 'home' },
    update: { contentJson: req.body, updatedBy: req.user!.name },
    create: { id: 'home', contentJson: req.body, updatedBy: req.user!.name }
  });
  await logAudit({ userId: req.user!.id, actor: req.user!.name, action: 'Published storefront page content & design updates', category: 'design' });
  res.json(updated.contentJson);
});

storeRouter.patch('/settings', requireAuth, requireRole('ADMIN', 'DESIGNER'), async (req, res) => {
  const schema = z.object({
    storeName: z.string().min(2).max(120).optional(),
    tagline: z.string().max(255).optional(),
    announcement: z.string().max(500).optional(),
    showAnnouncement: z.boolean().optional(),
    currency: z.enum(['INR', 'USD', 'EUR', 'GBP']).optional(),
    taxRate: z.number().min(0).max(50).optional(),
    shippingFee: z.number().min(0).optional(),
    freeShippingThreshold: z.number().min(0).optional(),
    contactEmail: z.string().email().optional(),
    contactPhone: z.string().max(40).optional(),
    address: z.string().max(255).optional(),
    accentColor: z.string().max(20).optional(),
    storeStatus: z.enum(['open', 'paused']).optional(),
    globalDiscountPercent: z.number().min(0).max(60).optional(),
    heroTitle: z.string().max(255).optional(),
    heroSubtitle: z.string().max(600).optional(),
    footerNote: z.string().max(255).optional()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid settings payload.', details: parsed.error.flatten() });
    return;
  }
  const updated = await prisma.storeSetting.update({ where: { id: 1 }, data: parsed.data });
  await logAudit({ userId: req.user!.id, actor: req.user!.name, action: 'Updated store settings', category: 'settings' });
  res.json(serializeSetting(updated));
});

storeRouter.get('/categories', async (_req, res) => {
  const list = await prisma.category.findMany({ orderBy: { sortOrder: 'asc' }, include: { _count: { select: { products: true } } } });
  res.json(list.map((c) => ({ ...serializeCategory(c), productCount: c._count.products })));
});

storeRouter.post('/categories', requireAuth, requireRole('ADMIN'), async (req, res) => {
  const schema = z.object({
    id: z.string().min(2).max(64).optional(),
    name: z.string().min(2).max(120),
    description: z.string().default(''),
    image: z.string().default('/assets/hero-container.jpg'),
    discountPercent: z.number().min(0).max(60).default(0),
    active: z.boolean().default(true)
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid category payload.' });
    return;
  }
  const slug = (parsed.data.id || parsed.data.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const cat = await prisma.category.create({
    data: { id: slug, slug, name: parsed.data.name, description: parsed.data.description, image: parsed.data.image, discountPercent: parsed.data.discountPercent, active: parsed.data.active }
  });
  await logAudit({ userId: req.user!.id, actor: req.user!.name, action: `Created category ${cat.name}`, category: 'categories' });
  res.status(201).json(serializeCategory(cat));
});

storeRouter.patch('/categories/:id', requireAuth, requireRole('ADMIN'), async (req, res) => {
  const schema = z.object({
    name: z.string().min(2).max(120).optional(),
    description: z.string().optional(),
    image: z.string().optional(),
    discountPercent: z.number().min(0).max(60).optional(),
    active: z.boolean().optional()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid category update.' });
    return;
  }
  const cat = await prisma.category.update({ where: { id: String(req.params.id) }, data: parsed.data });
  await logAudit({ userId: req.user!.id, actor: req.user!.name, action: `Updated category ${cat.name}`, category: 'categories' });
  res.json(serializeCategory(cat));
});

storeRouter.delete('/categories/:id', requireAuth, requireRole('ADMIN'), async (req, res) => {
  await prisma.category.delete({ where: { id: String(req.params.id) } });
  await logAudit({ userId: req.user!.id, actor: req.user!.name, action: `Deleted category ${String(req.params.id)}`, category: 'categories' });
  res.status(204).send();
});

storeRouter.get('/invoice-template', requireAuth, async (_req, res) => {
  const row = await prisma.pageContent.findUnique({ where: { id: 'invoice_template' } });
  res.json(row ? row.contentJson : null);
});

storeRouter.put('/invoice-template', requireAuth, requireRole('ADMIN', 'MANAGER'), async (req, res) => {
  const updated = await prisma.pageContent.upsert({
    where: { id: 'invoice_template' },
    update: { contentJson: req.body, updatedBy: req.user!.name },
    create: { id: 'invoice_template', contentJson: req.body, updatedBy: req.user!.name }
  });
  await logAudit({ userId: req.user!.id, actor: req.user!.name, action: 'Updated invoice & E-Way Bill template', category: 'billing' });
  res.json(updated.contentJson);
});

storeRouter.get('/documents', requireAuth, requireRole('ADMIN', 'MANAGER', 'SUPERVISOR', 'TELECALLER'), async (_req, res) => {
  const list = await prisma.billingDocument.findMany({ orderBy: { createdAt: 'desc' } });
  res.json(list.map((d) => ({ ...(d.dataJson as any), id: d.id, total: Number(d.total), status: d.status })));
});

storeRouter.post('/documents', requireAuth, requireRole('ADMIN', 'MANAGER', 'SUPERVISOR', 'TELECALLER'), async (req, res) => {
  const d = req.body;
  const saved = await prisma.billingDocument.upsert({
    where: { docNumber: String(d.docNumber) },
    update: {
      docType: String(d.docType || 'TAX_INVOICE'),
      linkedOrderId: d.linkedOrderId || null,
      linkedOrderNumber: String(d.linkedOrderNumber || ''),
      docDate: String(d.docDate || new Date().toISOString().slice(0, 10)),
      customerName: String(d.customerName || 'Customer'),
      customerGstin: String(d.customerGstin || ''),
      dataJson: d,
      total: Number(d.total || 0),
      status: String(d.status || 'ISSUED')
    },
    create: {
      docNumber: String(d.docNumber),
      docType: String(d.docType || 'TAX_INVOICE'),
      linkedOrderId: d.linkedOrderId || null,
      linkedOrderNumber: String(d.linkedOrderNumber || ''),
      docDate: String(d.docDate || new Date().toISOString().slice(0, 10)),
      customerName: String(d.customerName || 'Customer'),
      customerGstin: String(d.customerGstin || ''),
      dataJson: d,
      total: Number(d.total || 0),
      status: String(d.status || 'ISSUED')
    }
  });
  await logAudit({ userId: req.user!.id, actor: req.user!.name, action: `Saved ${saved.docType} ${saved.docNumber}`, category: 'billing' });
  res.status(201).json({ ...(saved.dataJson as any), id: saved.id, total: Number(saved.total) });
});

storeRouter.delete('/documents/:id', requireAuth, requireRole('ADMIN', 'MANAGER'), async (req, res) => {
  const id = String(req.params.id);
  await prisma.billingDocument.delete({ where: { id } });
  await logAudit({ userId: req.user!.id, actor: req.user!.name, action: `Deleted billing document ${id}`, category: 'billing' });
  res.status(204).send();
});
