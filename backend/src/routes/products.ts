import { Router } from 'express';
import { z } from 'zod';
import { prisma, logAudit } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

export const productsRouter = Router();

function serialize(p: any) {
  return {
    id: p.id, sku: p.sku, name: p.name, categoryId: p.categoryId, vendorId: p.vendorId,
    vendor: p.vendor || null, size: p.size, dimensions: p.dimensions, material: p.material,
    mrp: Number(p.mrp), price: Number(p.price), costPrice: Number(p.costPrice),
    stock: p.stock, lowStockThreshold: p.lowStockThreshold, status: p.status, featured: p.featured,
    badge: p.badge, rating: Number(p.rating), reviewsCount: p.reviewsCount,
    leadTime: p.leadTime, warranty: p.warranty, image: p.image,
    colors: p.colorsJson, addons: p.addonsJson, description: p.description, highlights: p.highlightsJson,
    createdAt: p.createdAt, updatedAt: p.updatedAt
  };
}

const productSchema = z.object({
  sku: z.string().min(2).max(64),
  name: z.string().min(2).max(180),
  categoryId: z.string().min(1),
  vendorId: z.string().nullable().optional(),
  size: z.string().default('20 ft'),
  dimensions: z.string().default(''),
  material: z.string().default(''),
  mrp: z.number().min(0),
  price: z.number().min(0),
  costPrice: z.number().min(0).default(0),
  stock: z.number().int().min(0).default(0),
  lowStockThreshold: z.number().int().min(0).default(2),
  status: z.enum(['ACTIVE', 'DRAFT', 'OUT_OF_STOCK']).default('ACTIVE'),
  featured: z.boolean().default(false),
  badge: z.string().default(''),
  leadTime: z.string().default('14–18 days'),
  warranty: z.string().default('10 Years Structural'),
  image: z.string().default('/assets/home-container.jpg'),
  colors: z.array(z.object({ name: z.string(), hex: z.string() })).default([]),
  addons: z.array(z.object({ id: z.string().optional(), name: z.string(), price: z.number().min(0) })).default([]),
  description: z.string().default(''),
  highlights: z.array(z.string()).default([])
});

productsRouter.get('/', requireAuth, requireRole('ADMIN', 'VENDOR'), async (req, res) => {
  const where = req.user!.role === 'VENDOR' ? { vendorId: req.user!.vendorId } : {};
  const list = await prisma.product.findMany({
    where,
    include: { vendor: { select: { id: true, name: true, city: true } } },
    orderBy: { createdAt: 'desc' }
  });
  res.json(list.map(serialize));
});

productsRouter.post('/', requireAuth, requireRole('ADMIN', 'VENDOR'), async (req, res) => {
  const parsed = productSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid product data.', details: parsed.error.flatten() });
    return;
  }
  const d = parsed.data;
  const vendorId = req.user!.role === 'VENDOR' ? req.user!.vendorId : (d.vendorId || null);
  const created = await prisma.product.create({
    data: {
      sku: d.sku.trim(), name: d.name.trim(), categoryId: d.categoryId, vendorId,
      size: d.size, dimensions: d.dimensions, material: d.material,
      mrp: d.mrp, price: d.price, costPrice: d.costPrice, stock: d.stock,
      lowStockThreshold: d.lowStockThreshold, status: d.status, featured: d.featured, badge: d.badge,
      leadTime: d.leadTime, warranty: d.warranty, image: d.image,
      colorsJson: d.colors,
      addonsJson: d.addons.map((a, i) => ({ id: a.id || `ad-${Date.now()}-${i}`, name: a.name, price: a.price })),
      description: d.description, highlightsJson: d.highlights
    },
    include: { vendor: { select: { id: true, name: true, city: true } } }
  });
  await logAudit({ userId: req.user!.id, actor: req.user!.name, action: `Created product ${created.name} (${created.sku})`, category: 'products' });
  res.status(201).json(serialize(created));
});

productsRouter.post('/bulk-price', requireAuth, requireRole('ADMIN'), async (req, res) => {
  const schema = z.object({
    scope: z.string(), // 'all' | 'cat:<id>' | 'vnd:<id>'
    type: z.enum(['pct', 'flat']),
    value: z.number().refine((v) => v !== 0, 'Value must be non-zero')
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid bulk price request.' });
    return;
  }
  const { scope, type, value } = parsed.data;
  const where = scope.startsWith('cat:')
    ? { categoryId: scope.slice(4) }
    : scope.startsWith('vnd:')
      ? { vendorId: scope.slice(4) }
      : {};
  const list = await prisma.product.findMany({ where });
  await prisma.$transaction(
    list.map((p) => {
      const next = type === 'pct' ? Math.round(Number(p.price) * (1 + value / 100)) : Math.round(Number(p.price) + value);
      return prisma.product.update({ where: { id: p.id }, data: { price: Math.max(100, next) } });
    })
  );
  await logAudit({ userId: req.user!.id, actor: req.user!.name, action: `Bulk adjusted ${list.length} prices (${value}${type === 'pct' ? '%' : ' flat'})`, category: 'pricing' });
  res.json({ updatedCount: list.length });
});

productsRouter.patch('/:id', requireAuth, requireRole('ADMIN', 'VENDOR'), async (req, res) => {
  const existing = await prisma.product.findUnique({ where: { id: String(req.params.id) } });
  if (!existing) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  if (req.user!.role === 'VENDOR' && existing.vendorId !== req.user!.vendorId) {
    res.status(403).json({ error: 'Vendors can only edit their own products.' });
    return;
  }
  const parsed = productSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid product update.' });
    return;
  }
  const d = parsed.data;
  const data: any = { ...d };
  if (d.colors) { data.colorsJson = d.colors; delete data.colors; }
  if (d.addons) { data.addonsJson = d.addons.map((a, i) => ({ id: a.id || `ad-${Date.now()}-${i}`, name: a.name, price: a.price })); delete data.addons; }
  if (d.highlights) { data.highlightsJson = d.highlights; delete data.highlights; }
  if (req.user!.role === 'VENDOR') delete data.vendorId;

  const updated = await prisma.product.update({
    where: { id: String(req.params.id) },
    data,
    include: { vendor: { select: { id: true, name: true, city: true } } }
  });
  await logAudit({ userId: req.user!.id, actor: req.user!.name, action: `Updated product ${updated.name}`, category: 'products' });
  res.json(serialize(updated));
});

productsRouter.patch('/:id/stock', requireAuth, requireRole('ADMIN', 'VENDOR'), async (req, res) => {
  const schema = z.object({ delta: z.number().int() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid stock delta.' });
    return;
  }
  const existing = await prisma.product.findUnique({ where: { id: String(req.params.id) } });
  if (!existing) { res.status(404).json({ error: 'Product not found.' }); return; }
  if (req.user!.role === 'VENDOR' && existing.vendorId !== req.user!.vendorId) {
    res.status(403).json({ error: 'Access denied.' }); return;
  }
  const nextStock = Math.max(0, existing.stock + parsed.data.delta);
  const updated = await prisma.product.update({ where: { id: existing.id }, data: { stock: nextStock } });
  await logAudit({ userId: req.user!.id, actor: req.user!.name, action: `Adjusted stock for ${existing.sku} to ${nextStock}`, category: 'inventory' });
  res.json(serialize(updated));
});

productsRouter.delete('/:id', requireAuth, requireRole('ADMIN', 'VENDOR'), async (req, res) => {
  const existing = await prisma.product.findUnique({ where: { id: String(req.params.id) } });
  if (!existing) { res.status(404).json({ error: 'Product not found.' }); return; }
  if (req.user!.role === 'VENDOR' && existing.vendorId !== req.user!.vendorId) {
    res.status(403).json({ error: 'Access denied.' }); return;
  }
  await prisma.product.delete({ where: { id: existing.id } });
  await logAudit({ userId: req.user!.id, actor: req.user!.name, action: `Deleted product ${existing.name}`, category: 'products' });
  res.status(204).send();
});
