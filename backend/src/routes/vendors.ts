import { Router } from 'express';
import { z } from 'zod';
import { prisma, logAudit } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

export const vendorsRouter = Router();

function serializeVendor(v: any) {
  return {
    ...v,
    commissionPercent: Number(v.commissionPercent),
    rating: Number(v.rating),
    totalPayout: Number(v.totalPayout),
    pendingPayout: Number(v.pendingPayout)
  };
}

vendorsRouter.get('/', requireAuth, requireRole('ADMIN', 'VENDOR'), async (req, res) => {
  const where = req.user!.role === 'VENDOR' && req.user!.vendorId ? { id: req.user!.vendorId } : {};
  const list = await prisma.vendor.findMany({ where, orderBy: { joinedAt: 'desc' } });
  res.json(list.map(serializeVendor));
});

vendorsRouter.post('/', requireAuth, requireRole('ADMIN'), async (req, res) => {
  const schema = z.object({
    name: z.string().min(2),
    contactPerson: z.string().default(''),
    email: z.string().email(),
    phone: z.string().default(''),
    city: z.string().default(''),
    address: z.string().default(''),
    gstin: z.string().default(''),
    pan: z.string().default(''),
    stateName: z.string().default(''),
    stateCode: z.string().default(''),
    pincode: z.string().default(''),
    specialty: z.string().default(''),
    commissionPercent: z.number().min(0).max(50).default(12),
    status: z.enum(['ACTIVE', 'PENDING', 'PAUSED']).default('ACTIVE'),
    upiRef: z.string().default(''),
    pendingPayout: z.number().min(0).default(0)
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'Invalid vendor data.' }); return; }
  const created = await prisma.vendor.create({ data: parsed.data });
  await logAudit({ userId: req.user!.id, actor: req.user!.name, action: `Added vendor ${created.name}`, category: 'vendors' });
  res.status(201).json(serializeVendor(created));
});

vendorsRouter.patch('/:id', requireAuth, requireRole('ADMIN'), async (req, res) => {
  const schema = z.object({
    name: z.string().min(2).optional(),
    contactPerson: z.string().optional(),
    email: z.string().email().optional(),
    phone: z.string().optional(),
    city: z.string().optional(),
    address: z.string().optional(),
    gstin: z.string().optional(),
    pan: z.string().optional(),
    stateName: z.string().optional(),
    stateCode: z.string().optional(),
    pincode: z.string().optional(),
    specialty: z.string().optional(),
    commissionPercent: z.number().min(0).max(50).optional(),
    status: z.enum(['ACTIVE', 'PENDING', 'PAUSED']).optional(),
    upiRef: z.string().optional(),
    pendingPayout: z.number().min(0).optional()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'Invalid vendor update.' }); return; }
  const updated = await prisma.vendor.update({ where: { id: String(req.params.id) }, data: parsed.data });
  await logAudit({ userId: req.user!.id, actor: req.user!.name, action: `Updated vendor ${updated.name}`, category: 'vendors' });
  res.json(serializeVendor(updated));
});

vendorsRouter.post('/:id/settle', requireAuth, requireRole('ADMIN'), async (req, res) => {
  const updated = await prisma.$transaction(async (tx) => {
    const v = await tx.vendor.findUnique({ where: { id: String(req.params.id) } });
    if (!v) return null;
    const amt = Number(v.pendingPayout);
    return tx.vendor.update({
      where: { id: v.id },
      data: { totalPayout: { increment: amt }, pendingPayout: 0 }
    });
  });
  if (!updated) { res.status(404).json({ error: 'Vendor not found.' }); return; }
  await logAudit({ userId: req.user!.id, actor: req.user!.name, action: `Settled pending payout for vendor ${updated.name}`, category: 'vendors' });
  res.json(serializeVendor(updated));
});

vendorsRouter.delete('/:id', requireAuth, requireRole('ADMIN'), async (req, res) => {
  await prisma.vendor.delete({ where: { id: String(req.params.id) } });
  await logAudit({ userId: req.user!.id, actor: req.user!.name, action: `Deleted vendor ${String(req.params.id)}`, category: 'vendors' });
  res.status(204).send();
});

// Purchase Orders
vendorsRouter.get('/purchase-orders', requireAuth, requireRole('ADMIN', 'VENDOR'), async (req, res) => {
  const where = req.user!.role === 'VENDOR' && req.user!.vendorId ? { vendorId: req.user!.vendorId } : {};
  const list = await prisma.purchaseOrder.findMany({
    where,
    include: { vendor: { select: { name: true } }, product: { select: { name: true, sku: true } } },
    orderBy: { createdAt: 'desc' }
  });
  res.json(list.map((po) => ({ ...po, unitCost: Number(po.unitCost) })));
});

vendorsRouter.post('/purchase-orders', requireAuth, requireRole('ADMIN'), async (req, res) => {
  const schema = z.object({
    vendorId: z.string(),
    productId: z.string(),
    qty: z.number().int().positive(),
    unitCost: z.number().min(0),
    expectedDate: z.string().nullable().optional()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'Invalid purchase order.' }); return; }
  const po = await prisma.purchaseOrder.create({
    data: {
      poNumber: 'PO-2026-' + Math.floor(200 + Math.random() * 799),
      vendorId: parsed.data.vendorId,
      productId: parsed.data.productId,
      qty: parsed.data.qty,
      unitCost: parsed.data.unitCost,
      expectedDate: parsed.data.expectedDate ? new Date(parsed.data.expectedDate) : null
    },
    include: { vendor: { select: { name: true } }, product: { select: { name: true, sku: true } } }
  });
  await logAudit({ userId: req.user!.id, actor: req.user!.name, action: `Issued PO ${po.poNumber}`, category: 'vendors' });
  res.status(201).json({ ...po, unitCost: Number(po.unitCost) });
});

vendorsRouter.post('/purchase-orders/:id/receive', requireAuth, requireRole('ADMIN', 'VENDOR'), async (req, res) => {
  const updated = await prisma.$transaction(async (tx) => {
    const po = await tx.purchaseOrder.findUnique({ where: { id: String(req.params.id) } });
    if (!po || po.status === 'RECEIVED') return null;
    if (req.user!.role === 'VENDOR' && po.vendorId !== req.user!.vendorId) throw new Error('FORBIDDEN');
    await tx.product.update({ where: { id: po.productId }, data: { stock: { increment: po.qty } } });
    await tx.vendor.update({ where: { id: po.vendorId }, data: { pendingPayout: { increment: Number(po.unitCost) * po.qty } } });
    return tx.purchaseOrder.update({ where: { id: po.id }, data: { status: 'RECEIVED' } });
  });
  if (!updated) { res.status(404).json({ error: 'PO not found or already received.' }); return; }
  await logAudit({ userId: req.user!.id, actor: req.user!.name, action: `Received PO ${updated.poNumber} (+${updated.qty} stock)`, category: 'inventory' });
  res.json({ ...updated, unitCost: Number(updated.unitCost) });
});
