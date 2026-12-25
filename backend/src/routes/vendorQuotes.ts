import { Router } from 'express';
import { z } from 'zod';
import { prisma, logAudit } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

export const vendorQuotesRouter = Router();

function serialize(q: any) {
  return { ...q, unitPrice: Number(q.unitPrice) };
}

vendorQuotesRouter.get('/', requireAuth, requireRole('ADMIN', 'VENDOR'), async (req, res) => {
  const where = req.user!.role === 'VENDOR' ? { vendorId: req.user!.vendorId || '__none__' } : {};
  const list = await prisma.vendorQuote.findMany({ where, orderBy: { createdAt: 'desc' } });
  res.json(list.map(serialize));
});

vendorQuotesRouter.post('/', requireAuth, requireRole('ADMIN', 'VENDOR'), async (req, res) => {
  const schema = z.object({
    productId: z.string().nullable().optional(),
    productName: z.string().min(2).max(180),
    categoryId: z.string().default('home'),
    size: z.string().default('20 ft'),
    image: z.string().default('/assets/home-container.jpg'),
    description: z.string().default(''),
    unitPrice: z.number().positive(),
    proposedQty: z.number().int().positive(),
    notes: z.string().default(''),
    vendorId: z.string().optional()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'Invalid vendor quote data.' }); return; }

  const d = parsed.data;
  const vendorId = req.user!.role === 'VENDOR' ? (req.user!.vendorId || '') : (d.vendorId || '');
  const vendor = vendorId ? await prisma.vendor.findUnique({ where: { id: vendorId } }) : null;
  const quoteNumber = 'VQ-2026-' + Math.floor(200 + Math.random() * 799);

  const created = await prisma.vendorQuote.create({
    data: {
      quoteNumber,
      vendorId: vendor?.id || vendorId || 'unknown',
      vendorName: vendor?.name || req.user!.name,
      productId: d.productId || null,
      productName: d.productName.trim(),
      categoryId: d.categoryId,
      size: d.size,
      image: d.image,
      description: d.description,
      unitPrice: d.unitPrice,
      proposedQty: d.proposedQty,
      notes: d.notes,
      status: 'PENDING'
    }
  });
  await logAudit({ userId: req.user!.id, actor: req.user!.name, action: `Submitted vendor quote ${quoteNumber} (${d.productName}, ${d.proposedQty} units @ ${d.unitPrice})`, category: 'vendor_quotes' });
  res.status(201).json(serialize(created));
});

vendorQuotesRouter.post('/:id/approve', requireAuth, requireRole('ADMIN'), async (req, res) => {
  const schema = z.object({
    approvedQty: z.number().int().positive(),
    sellingPrice: z.number().positive().optional(),
    adminNote: z.string().default('')
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'Please select a valid number of products (at least 1) to approve.' }); return; }

  const { approvedQty, sellingPrice, adminNote } = parsed.data;

  const result = await prisma.$transaction(async (tx) => {
    const quote = await tx.vendorQuote.findUnique({ where: { id: String(req.params.id) } });
    if (!quote) throw new Error('Vendor quote not found.');
    if (quote.status !== 'PENDING') throw new Error('Quote has already been processed.');

    let productId = quote.productId;
    const costPrice = Number(quote.unitPrice);

    if (productId) {
      await tx.product.update({
        where: { id: productId },
        data: { stock: { increment: approvedQty }, costPrice }
      });
    } else {
      const autoSku = 'MC-VQ-' + Math.floor(100 + Math.random() * 899);
      const sell = sellingPrice || Math.round(costPrice * 1.38);
      const mrp = Math.round(sell * 1.15);
      const createdProd = await tx.product.create({
        data: {
          sku: autoSku,
          name: quote.productName,
          categoryId: quote.categoryId,
          vendorId: quote.vendorId && quote.vendorId !== 'unknown' ? quote.vendorId : null,
          size: quote.size,
          dimensions: quote.size,
          material: 'Architectural Steel & Timber',
          mrp,
          price: sell,
          costPrice,
          stock: approvedQty,
          lowStockThreshold: 2,
          status: 'ACTIVE',
          badge: 'Vendor Approved',
          image: quote.image || '/assets/home-container.jpg',
          colorsJson: [{ name: 'Matte Charcoal', hex: '#282c30' }],
          addonsJson: [],
          description: quote.description || quote.notes || 'Approved vendor supply container.',
          highlightsJson: ['Verified vendor supply', 'Ready for delivery']
        }
      });
      productId = createdProd.id;
    }

    if (quote.vendorId && quote.vendorId !== 'unknown') {
      await tx.vendor.update({
        where: { id: quote.vendorId },
        data: { pendingPayout: { increment: costPrice * approvedQty } }
      }).catch(() => undefined);
    }

    return tx.vendorQuote.update({
      where: { id: quote.id },
      data: { status: 'APPROVED', approvedQty, productId, adminNote }
    });
  });

  await logAudit({ userId: req.user!.id, actor: req.user!.name, action: `Approved vendor quote ${result.quoteNumber} for ${approvedQty} unit(s)`, category: 'vendor_quotes' });
  res.json(serialize(result));
});

vendorQuotesRouter.post('/:id/deny', requireAuth, requireRole('ADMIN'), async (req, res) => {
  const schema = z.object({ adminNote: z.string().default('') });
  const parsed = schema.safeParse(req.body);
  const updated = await prisma.vendorQuote.update({
    where: { id: String(req.params.id) },
    data: { status: 'DENIED', approvedQty: 0, adminNote: parsed.success ? parsed.data.adminNote : '' }
  });
  await logAudit({ userId: req.user!.id, actor: req.user!.name, action: `Denied vendor quote ${updated.quoteNumber}`, category: 'vendor_quotes' });
  res.json(serialize(updated));
});
