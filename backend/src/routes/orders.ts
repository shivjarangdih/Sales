import { Router } from 'express';
import { z } from 'zod';
import { prisma, logAudit } from '../db.js';
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth.js';

export const ordersRouter = Router();

function serialize(o: any) {
  return {
    ...o,
    subtotal: Number(o.subtotal),
    discount: Number(o.discount),
    tax: Number(o.tax),
    shipping: Number(o.shipping),
    total: Number(o.total),
    courierName: o.courierName || '',
    trackingNumber: o.trackingNumber || '',
    trackingUrl: o.trackingUrl || '',
    estimatedDelivery: o.estimatedDelivery || '',
    trackingLocation: o.trackingLocation || '',
    trackingEvents: Array.isArray(o.trackingEventsJson) ? o.trackingEventsJson : [],
    items: (o.items || []).map((i: any) => ({ ...i, addons: i.addonsJson, unitPrice: Number(i.unitPrice) }))
  };
}

ordersRouter.get('/track/:orderNumber', async (req, res) => {
  const q = String(req.params.orderNumber).trim().toUpperCase();
  const order = await prisma.order.findFirst({
    where: {
      OR: [
        { orderNumber: q },
        { trackingNumber: q }
      ]
    },
    include: { items: true }
  });
  if (!order) { res.status(404).json({ error: 'Order not found.' }); return; }
  res.json(serialize(order));
});

ordersRouter.get('/mine', requireAuth, async (req, res) => {
  const list = await prisma.order.findMany({
    where: { OR: [{ userId: req.user!.id }, { customerEmail: req.user!.email }] },
    include: { items: true },
    orderBy: { createdAt: 'desc' }
  });
  res.json(list.map(serialize));
});

ordersRouter.get('/', requireAuth, requireRole('ADMIN', 'MANAGER', 'SUPERVISOR', 'TELECALLER', 'VENDOR'), async (req, res) => {
  const list = await prisma.order.findMany({
    where: req.user!.role === 'VENDOR'
      ? { items: { some: { product: { vendorId: req.user!.vendorId } } } }
      : {},
    include: { items: true },
    orderBy: { createdAt: 'desc' }
  });
  res.json(list.map(serialize));
});

ordersRouter.post('/manual', requireAuth, requireRole('ADMIN', 'MANAGER', 'SUPERVISOR', 'TELECALLER'), async (req, res) => {
  const schema = z.object({
    userId: z.string().nullable().optional(),
    customerName: z.string().min(2).max(120),
    customerEmail: z.string().email().optional().or(z.literal('')),
    customerPhone: z.string().min(5).max(40),
    customerGstin: z.string().max(32).optional().default(''),
    shippingAddress: z.string().min(4).max(600),
    orderSource: z.enum(['ONLINE', 'OFFLINE_STORE', 'PHONE_CALL', 'WHATSAPP', 'REFERRAL', 'OTHER']).default('OFFLINE_STORE'),
    paymentMethod: z.string().default('Cash'),
    paymentStatus: z.enum(['PENDING', 'PARTIAL', 'PAID', 'REFUNDED']).default('PENDING'),
    status: z.enum(['PENDING', 'CONFIRMED', 'MANUFACTURING', 'SHIPPED', 'DELIVERED', 'CANCELLED']).default('CONFIRMED'),
    discount: z.number().min(0).default(0),
    shipping: z.number().min(0).optional(),
    taxRate: z.number().min(0).max(50).optional(),
    couponCode: z.string().optional(),
    notes: z.string().max(600).optional(),
    items: z.array(z.object({
      productId: z.string(),
      color: z.string().default('Standard'),
      unitPrice: z.number().min(0).optional(),
      qty: z.number().int().positive()
    })).min(1)
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'Invalid manual order details.' }); return; }
  const d = parsed.data;
  const email = d.customerEmail?.trim() ? d.customerEmail.trim().toLowerCase() : `offline-${d.customerPhone.replace(/\D/g, '') || Date.now()}@adityadecor.local`;

  try {
    const created = await prisma.$transaction(async (tx) => {
      const settings = await tx.storeSetting.findUnique({ where: { id: 1 } });
      let subtotal = 0;
      const itemCreates: any[] = [];

      for (const reqItem of d.items) {
        const prod = await tx.product.findUnique({ where: { id: reqItem.productId } });
        if (!prod) throw new Error('Selected product not found.');
        const unitPrice = reqItem.unitPrice !== undefined ? Number(reqItem.unitPrice) : Number(prod.price);
        subtotal += unitPrice * reqItem.qty;
        itemCreates.push({
          productId: prod.id,
          name: prod.name,
          color: reqItem.color,
          addonsJson: [],
          unitPrice,
          qty: reqItem.qty
        });
        await tx.product.update({
          where: { id: prod.id },
          data: { stock: { decrement: reqItem.qty } }
        });
      }

      const discount = Math.min(subtotal, Number(d.discount || 0));
      const taxable = Math.max(0, subtotal - discount);
      const effectiveTaxRate = d.taxRate !== undefined ? d.taxRate : Number(settings?.taxRate ?? 18);
      const tax = Math.round((taxable * effectiveTaxRate) / 100);
      const shipping = d.shipping !== undefined ? Number(d.shipping) : 0;
      const total = taxable + tax + shipping;
      const orderNumber = 'ORD-2026-' + Math.floor(4100 + Math.random() * 5800);

      const order = await tx.order.create({
        data: {
          orderNumber,
          userId: d.userId || null,
          customerName: d.customerName.trim(),
          customerEmail: email,
          customerPhone: d.customerPhone.trim(),
          customerGstin: (d.customerGstin || '').trim().toUpperCase(),
          shippingAddress: d.shippingAddress.trim(),
          orderSource: d.orderSource,
          subtotal, discount, couponCode: (d.couponCode || '').toUpperCase(), tax, shipping, total,
          paymentMethod: d.paymentMethod,
          paymentStatus: d.paymentStatus,
          status: d.status,
          notes: d.notes?.trim() || '',
          trackingEventsJson: [{
            id: `trk-${Date.now()}`,
            status: d.status,
            location: d.orderSource.replace(/_/g, ' '),
            note: `Order created (${d.orderSource.replace(/_/g, ' ')}).`,
            timestamp: new Date().toISOString(),
            updatedBy: req.user!.name
          }],
          items: { create: itemCreates }
        },
        include: { items: true }
      });

      if (d.userId) {
        await tx.user.update({
          where: { id: d.userId },
          data: { totalOrders: { increment: 1 }, totalSpent: { increment: total } }
        });
      }
      return order;
    });

    await logAudit({ userId: req.user!.id, actor: req.user!.name, action: `Created ${d.orderSource} order ${created.orderNumber}`, category: 'orders' });
    res.status(201).json(serialize(created));
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Could not create offline order.' });
  }
});

ordersRouter.post('/', optionalAuth, async (req, res) => {
  const schema = z.object({
    customerName: z.string().min(2).max(120),
    customerEmail: z.string().email(),
    customerPhone: z.string().min(5).max(40),
    shippingAddress: z.string().min(5).max(600),
    paymentMethod: z.string().default('UPI / Card'),
    couponCode: z.string().optional(),
    notes: z.string().max(400).optional(),
    items: z.array(z.object({
      productId: z.string(),
      color: z.string().default('Standard'),
      addonIds: z.array(z.string()).default([]),
      qty: z.number().int().positive()
    })).min(1)
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'Invalid order details.' }); return; }
  const d = parsed.data;

  const created = await prisma.$transaction(async (tx) => {
    const settings = await tx.storeSetting.findUnique({ where: { id: 1 } });
    const categories = await tx.category.findMany();
    const catMap = new Map(categories.map((c) => [c.id, Number(c.discountPercent)]));
    const globalDisc = Number(settings?.globalDiscountPercent || 0);

    let subtotal = 0;
    const itemCreates: any[] = [];
    const prodSubtotals: Array<{ categoryId: string; amount: number }> = [];

    for (const reqItem of d.items) {
      const prod = await tx.product.findUnique({ where: { id: reqItem.productId } });
      if (!prod || prod.status !== 'ACTIVE') throw new Error(`Product unavailable.`);
      if (prod.stock < reqItem.qty) throw new Error(`Insufficient stock for ${prod.name} (${prod.stock} left).`);

      const catDisc = catMap.get(prod.categoryId) || 0;
      const appliedDisc = Math.max(catDisc, globalDisc);
      const baseUnit = appliedDisc > 0 ? Math.round(Number(prod.price) * (1 - appliedDisc / 100)) : Number(prod.price);
      const availAddons = Array.isArray(prod.addonsJson) ? (prod.addonsJson as Array<{ id: string; name: string; price: number }>) : [];
      const chosenAddons = availAddons.filter((a) => reqItem.addonIds.includes(a.id));
      const addonSum = chosenAddons.reduce((s, a) => s + Number(a.price || 0), 0);
      const unitPrice = baseUnit + addonSum;
      const lineTotal = unitPrice * reqItem.qty;

      subtotal += lineTotal;
      prodSubtotals.push({ categoryId: prod.categoryId, amount: lineTotal });
      itemCreates.push({
        productId: prod.id,
        name: prod.name,
        color: reqItem.color,
        addonsJson: chosenAddons.map((a) => a.name),
        unitPrice,
        qty: reqItem.qty
      });

      await tx.product.update({
        where: { id: prod.id },
        data: { stock: { decrement: reqItem.qty } }
      });
    }

    let discount = 0;
    let appliedCode = '';
    if (d.couponCode?.trim()) {
      const cpn = await tx.coupon.findUnique({ where: { code: d.couponCode.trim().toUpperCase() } });
      if (cpn && cpn.active && (!cpn.expiresAt || cpn.expiresAt >= new Date()) && (cpn.usageLimit === 0 || cpn.usedCount < cpn.usageLimit)) {
        const eligible = prodSubtotals
          .filter((ps) => cpn.categoryScope === 'all' || ps.categoryId === cpn.categoryScope)
          .reduce((s, ps) => s + ps.amount, 0);
        if (eligible >= Number(cpn.minOrder) && eligible > 0) {
          discount = cpn.type === 'PERCENT' ? Math.round((eligible * Number(cpn.value)) / 100) : Number(cpn.value);
          if (Number(cpn.maxDiscount) > 0) discount = Math.min(discount, Number(cpn.maxDiscount));
          discount = Math.min(discount, eligible);
          appliedCode = cpn.code;
          await tx.coupon.update({ where: { id: cpn.id }, data: { usedCount: { increment: 1 } } });
        }
      }
    }

    const taxable = Math.max(0, subtotal - discount);
    const tax = Math.round((taxable * Number(settings?.taxRate ?? 18)) / 100);
    const threshold = Number(settings?.freeShippingThreshold ?? 250000);
    const shipping = threshold > 0 && subtotal >= threshold ? 0 : Number(settings?.shippingFee ?? 12000);
    const total = taxable + tax + shipping;
    const orderNumber = 'ORD-2026-' + Math.floor(4100 + Math.random() * 5800);

    const order = await tx.order.create({
      data: {
        orderNumber,
        userId: req.user?.id || null,
        customerName: d.customerName.trim(),
        customerEmail: d.customerEmail.trim().toLowerCase(),
        customerPhone: d.customerPhone.trim(),
        shippingAddress: d.shippingAddress.trim(),
        subtotal, discount, couponCode: appliedCode, tax, shipping, total,
        paymentMethod: d.paymentMethod,
        paymentStatus: 'PENDING',
        status: 'CONFIRMED',
        notes: d.notes?.trim() || '',
        trackingEventsJson: [{
          id: `trk-${Date.now()}`,
          status: 'CONFIRMED',
          location: 'Online Storefront',
          note: 'Order placed online and confirmed.',
          timestamp: new Date().toISOString(),
          updatedBy: 'System'
        }],
        items: { create: itemCreates }
      },
      include: { items: true }
    });

    if (req.user?.id) {
      await tx.user.update({
        where: { id: req.user.id },
        data: { totalOrders: { increment: 1 }, totalSpent: { increment: total } }
      });
    }
    return order;
  });

  await logAudit({ userId: req.user?.id, actor: d.customerName, action: `Placed order ${created.orderNumber} (${created.total})`, category: 'orders' });
  res.status(201).json(serialize(created));
});

ordersRouter.patch('/:id', requireAuth, requireRole('ADMIN', 'MANAGER', 'SUPERVISOR', 'VENDOR'), async (req, res) => {
  const schema = z.object({
    customerName: z.string().min(2).max(120).optional(),
    customerEmail: z.string().optional(),
    customerPhone: z.string().optional(),
    customerGstin: z.string().max(32).optional(),
    shippingAddress: z.string().optional(),
    orderSource: z.enum(['ONLINE', 'OFFLINE_STORE', 'PHONE_CALL', 'WHATSAPP', 'REFERRAL', 'OTHER']).optional(),
    paymentMethod: z.string().optional(),
    status: z.enum(['PENDING', 'CONFIRMED', 'MANUFACTURING', 'SHIPPED', 'DELIVERED', 'CANCELLED']).optional(),
    paymentStatus: z.enum(['PENDING', 'PARTIAL', 'PAID', 'REFUNDED']).optional(),
    discount: z.number().min(0).optional(),
    shipping: z.number().min(0).optional(),
    tax: z.number().min(0).optional(),
    subtotal: z.number().min(0).optional(),
    total: z.number().min(0).optional(),
    notes: z.string().optional(),
    courierName: z.string().max(120).optional(),
    trackingNumber: z.string().max(120).optional(),
    trackingUrl: z.string().max(500).optional(),
    estimatedDelivery: z.string().max(40).optional(),
    trackingLocation: z.string().max(180).optional(),
    trackingEvents: z.array(z.object({
      id: z.string(),
      status: z.enum(['PENDING', 'CONFIRMED', 'MANUFACTURING', 'SHIPPED', 'DELIVERED', 'CANCELLED']),
      location: z.string().max(180),
      note: z.string().max(600),
      timestamp: z.string(),
      updatedBy: z.string().max(120).optional()
    })).optional()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'Invalid order update.' }); return; }
  const { trackingEvents, ...rest } = parsed.data;
  const data: any = { ...rest };
  if (trackingEvents !== undefined) data.trackingEventsJson = trackingEvents;
  const updated = await prisma.order.update({
    where: { id: String(req.params.id) },
    data,
    include: { items: true }
  });
  await logAudit({ userId: req.user!.id, actor: req.user!.name, action: `Updated order ${updated.orderNumber}`, category: 'orders' });
  res.json(serialize(updated));
});

ordersRouter.delete('/:id', requireAuth, requireRole('ADMIN', 'MANAGER'), async (req, res) => {
  const id = String(req.params.id);
  const existing = await prisma.order.findUnique({ where: { id }, include: { items: true } });
  if (!existing) { res.status(404).json({ error: 'Order not found.' }); return; }
  await prisma.$transaction(async (tx) => {
    if (existing.status !== 'CANCELLED') {
      for (const it of existing.items) {
        await tx.product.update({
          where: { id: it.productId },
          data: { stock: { increment: it.qty } }
        }).catch(() => {});
      }
    }
    await tx.order.delete({ where: { id } });
  });
  await logAudit({ userId: req.user!.id, actor: req.user!.name, action: `Deleted order ${existing.orderNumber}`, category: 'orders' });
  res.status(204).send();
});
