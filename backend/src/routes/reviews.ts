import { Router } from 'express';
import { z } from 'zod';
import { prisma, logAudit } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

export const reviewsRouter = Router();

reviewsRouter.post('/', async (req, res) => {
  const schema = z.object({
    productId: z.string(),
    author: z.string().min(2).max(120),
    rating: z.number().int().min(1).max(5),
    comment: z.string().min(4).max(1000)
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'Please complete your review details.' }); return; }
  const created = await prisma.review.create({
    data: { ...parsed.data, status: 'PENDING' }
  });
  await logAudit({ actor: created.author, action: `Submitted review awaiting moderation`, category: 'reviews' });
  res.status(201).json(created);
});

reviewsRouter.get('/', requireAuth, requireRole('ADMIN'), async (_req, res) => {
  const list = await prisma.review.findMany({
    include: { product: { select: { name: true } } },
    orderBy: { createdAt: 'desc' }
  });
  res.json(list);
});

reviewsRouter.patch('/:id', requireAuth, requireRole('ADMIN'), async (req, res) => {
  const schema = z.object({ status: z.enum(['PENDING', 'APPROVED', 'HIDDEN']) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'Invalid status.' }); return; }
  const updated = await prisma.review.update({ where: { id: String(req.params.id) }, data: parsed.data });
  res.json(updated);
});

reviewsRouter.delete('/:id', requireAuth, requireRole('ADMIN'), async (req, res) => {
  await prisma.review.delete({ where: { id: String(req.params.id) } });
  res.status(204).send();
});
