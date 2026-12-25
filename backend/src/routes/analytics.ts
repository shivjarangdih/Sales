import { Router } from 'express';
import { prisma } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

export const analyticsRouter = Router();

analyticsRouter.get('/overview', requireAuth, requireRole('ADMIN', 'VENDOR'), async (req, res) => {
  const isVendor = req.user!.role === 'VENDOR';
  const prodWhere = isVendor ? { vendorId: req.user!.vendorId } : {};
  const ordWhere = isVendor ? { items: { some: { product: { vendorId: req.user!.vendorId } } } } : {};

  const thirtyFiveDaysAgo = new Date(Date.now() - 35 * 86400000);
  const [products, orders, vendorsCount, usersCount, openQuotesCount, pendingReviewsCount, auditLogs] = await Promise.all([
    prisma.product.findMany({ where: prodWhere }),
    prisma.order.findMany({ where: ordWhere, orderBy: { createdAt: 'desc' }, take: 200 }),
    prisma.vendor.count(),
    prisma.user.count(),
    prisma.quote.count({ where: { status: 'NEW' } }),
    prisma.review.count({ where: { status: 'PENDING' } }),
    isVendor ? Promise.resolve([]) : prisma.auditLog.findMany({
      where: { createdAt: { gte: thirtyFiveDaysAgo } },
      orderBy: { createdAt: 'desc' },
      take: 500
    })
  ]);

  const validOrders = orders.filter((o) => o.status !== 'CANCELLED');
  const revenue = validOrders.reduce((s, o) => s + Number(o.total), 0);
  const activeOrders = orders.filter((o) => !['DELIVERED', 'CANCELLED'].includes(o.status)).length;
  const stockValue = products.reduce((s, p) => s + Number(p.costPrice) * p.stock, 0);
  const lowStockCount = products.filter((p) => p.stock <= p.lowStockThreshold).length;

  const categoryMix: Record<string, number> = {};
  for (const p of products) {
    categoryMix[p.categoryId] = (categoryMix[p.categoryId] || 0) + Number(p.price) * Math.max(1, p.stock);
  }

  res.json({
    revenue,
    totalOrders: orders.length,
    activeOrders,
    avgOrderValue: validOrders.length ? Math.round(revenue / validOrders.length) : 0,
    stockValue,
    lowStockCount,
    productsCount: products.length,
    vendorsCount,
    usersCount,
    openQuotesCount,
    pendingReviewsCount,
    categoryMix: Object.entries(categoryMix).map(([category, value]) => ({ category, value })),
    monthlySeries: [
      { month: 'Jul', value: 420000 },
      { month: 'Aug', value: 680000 },
      { month: 'Sep', value: 540000 },
      { month: 'Oct', value: 890000 },
      { month: 'Nov', value: 760000 },
      { month: 'Dec', value: Math.max(revenue, 350000) }
    ],
    auditLogs
  });
});
