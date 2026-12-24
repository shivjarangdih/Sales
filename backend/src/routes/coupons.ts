import { Router } from 'express';
import { z } from 'zod';
import { prisma, logAudit } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

export const couponsRouter = Router();

couponsRouter.get('/', requireAuth, requireRole('ADMIN'), async (_req, res) => {
  const list = await prisma.coupon.findMany({ orderBy: { createdAt: 'desc' } });
  res.json(list.map((c) => ({ ...c, value: Number(c.value), minOrder: Number(c.minOrder), maxDiscount: Number(c.maxDiscount) })));
});

couponsRouter.post('/', requireAuth, requireRole('ADMIN'), async (req, res) => {
  const schema = z.object({
    code: z.string().min(2).max(48),
    description: z.string().default(''),
    type: z.enum(['PERCENT', 'FIXED']),
    value: z.number().positive(),
    minOrder: z.number().min(0).default(0),
    maxDiscount: z.number().min(0).default(0),
    categoryScope: z.string().default('all'),
    usageLimit: z.number().int().min(0).default(0),
    expiresAt: z.string().nullable().optional(),
    active: z.boolean().default(true)
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'Invalid coupon data.' }); return; }
  const d = parsed.data;
  const created = await prisma.coupon.create({
    data: {
      code: d.code.trim().toUpperCase(),
      description: d.description,
      type: d.type,
      value: d.value,
      minOrder: d.minOrder,
      maxDiscount: d.maxDiscount,
      categoryScope: d.categoryScope,
      usageLimit: d.usageLimit,
      expiresAt: d.expiresAt ? new Date(d.expiresAt) : null,
      active: d.active
    }
  });
  await logAudit({ userId: req.user!.id, actor: req.user!.name, action: `Created coupon ${created.code}`, category: 'discounts' });
  res.status(201).json({ ...created, value: Number(created.value), minOrder: Number(created.minOrder), maxDiscount: Number(created.maxDiscount) });
});

couponsRouter.patch('/:id', requireAuth, requireRole('ADMIN'), async (req, res) => {
  const schema = z.object({ active: z.boolean().optional(), value: z.number().positive().optional(), usageLimit: z.number().int().min(0).optional() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'Invalid coupon update.' }); return; }
  const updated = await prisma.coupon.update({ where: { id: String(req.params.id) }, data: parsed.data });
  res.json({ ...updated, value: Number(updated.value), minOrder: Number(updated.minOrder), maxDiscount: Number(updated.maxDiscount) });
});

couponsRouter.delete('/:id', requireAuth, requireRole('ADMIN'), async (req, res) => {
  await prisma.coupon.delete({ where: { id: String(req.params.id) } });
  await logAudit({ userId: req.user!.id, actor: req.user!.name, action: `Deleted coupon ${String(req.params.id)}`, category: 'discounts' });
  res.status(204).send();
});

couponsRouter.post('/validate', async (req, res) => {
  const schema = z.object({
    code: z.string(),
    items: z.array(z.object({ productId: z.string(), qty: z.number().int().positive(), unitPrice: z.number().min(0) }))
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ valid: false, error: 'Invalid request.' }); return; }

  const coupon = await prisma.coupon.findUnique({ where: { code: parsed.data.code.trim().toUpperCase() } });
  if (!coupon || !coupon.active) { res.json({ valid: false, error: 'Invalid or inactive coupon code.' }); return; }
  if (coupon.expiresAt && coupon.expiresAt < new Date()) { res.json({ valid: false, error: 'This coupon has expired.' }); return; }
  if (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit) { res.json({ valid: false, error: 'Coupon usage limit reached.' }); return; }

  const products = await prisma.product.findMany({ where: { id: { in: parsed.data.items.map((i) => i.productId) } } });
  let eligible = 0;
  for (const it of parsed.data.items) {
    const p = products.find((x) => x.id === it.productId);
    if (!p) continue;
    if (coupon.categoryScope === 'all' || p.categoryId === coupon.categoryScope) {
      eligible += it.unitPrice * it.qty;
    }
  }
  if (eligible <= 0) { res.json({ valid: false, error: `Applies only to ${coupon.categoryScope} items.` }); return; }
  if (eligible < Number(coupon.minOrder)) { res.json({ valid: false, error: `Minimum order of ${Number(coupon.minOrder)} required.` }); return; }

  let discount = coupon.type === 'PERCENT'
    ? Math.round((eligible * Number(coupon.value)) / 100)
    : Number(coupon.value);
  if (Number(coupon.maxDiscount) > 0) discount = Math.min(discount, Number(coupon.maxDiscount));
  discount = Math.min(discount, eligible);

  res.json({ valid: true, code: coupon.code, discount });
});
