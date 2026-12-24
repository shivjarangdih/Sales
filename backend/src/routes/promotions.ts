import { Router } from 'express';
import { z } from 'zod';
import { prisma, logAudit } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

export const promotionsRouter = Router();

const promoSchema = z.object({
  title: z.string().min(2).max(160),
  subtitle: z.string().max(255).default(''),
  bannerImage: z.string().max(500).default(''),
  ctaText: z.string().max(60).default('Shop Offer'),
  ctaLink: z.string().max(200).default('#catalog'),
  discountPercent: z.number().min(0).max(80).default(0),
  categoryScope: z.string().default('all'),
  couponCode: z.string().max(48).default(''),
  startsAt: z.string().nullable().optional(),
  endsAt: z.string().nullable().optional(),
  active: z.boolean().default(true),
  showBanner: z.boolean().default(true)
});

promotionsRouter.get('/', async (_req, res) => {
  const list = await prisma.promotion.findMany({ orderBy: { createdAt: 'desc' } });
  res.json(list.map((p) => ({ ...p, discountPercent: Number(p.discountPercent) })));
});

promotionsRouter.post('/', requireAuth, requireRole('ADMIN', 'DESIGNER'), async (req, res) => {
  const parsed = promoSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'Invalid promotion data.' }); return; }
  const d = parsed.data;
  const created = await prisma.promotion.create({
    data: {
      ...d,
      startsAt: d.startsAt ? new Date(d.startsAt) : null,
      endsAt: d.endsAt ? new Date(d.endsAt) : null
    }
  });
  await logAudit({ userId: req.user!.id, actor: req.user!.name, action: `Created promotion "${created.title}"`, category: 'promotions' });
  res.status(201).json({ ...created, discountPercent: Number(created.discountPercent) });
});

promotionsRouter.patch('/:id', requireAuth, requireRole('ADMIN', 'DESIGNER'), async (req, res) => {
  const parsed = promoSchema.partial().safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'Invalid promotion update.' }); return; }
  const d: any = { ...parsed.data };
  if ('startsAt' in d) d.startsAt = d.startsAt ? new Date(d.startsAt) : null;
  if ('endsAt' in d) d.endsAt = d.endsAt ? new Date(d.endsAt) : null;
  const updated = await prisma.promotion.update({ where: { id: String(req.params.id) }, data: d });
  await logAudit({ userId: req.user!.id, actor: req.user!.name, action: `Updated promotion "${updated.title}"`, category: 'promotions' });
  res.json({ ...updated, discountPercent: Number(updated.discountPercent) });
});

promotionsRouter.delete('/:id', requireAuth, requireRole('ADMIN', 'DESIGNER'), async (req, res) => {
  await prisma.promotion.delete({ where: { id: String(req.params.id) } });
  await logAudit({ userId: req.user!.id, actor: req.user!.name, action: `Deleted promotion ${String(req.params.id)}`, category: 'promotions' });
  res.status(204).send();
});
