import { Router } from 'express';
import { z } from 'zod';
import { prisma, logAudit } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

export const quotesRouter = Router();

quotesRouter.post('/', async (req, res) => {
  const schema = z.object({
    name: z.string().min(2),
    email: z.string().email(),
    phone: z.string().min(5),
    spaceType: z.string().default('home'),
    size: z.string().default('Custom'),
    budget: z.string().default('TBD'),
    message: z.string().min(5)
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'Please complete all required quote fields.' }); return; }
  const quote = await prisma.quote.create({
    data: {
      quoteNumber: 'QT-' + Math.floor(1100 + Math.random() * 8800),
      ...parsed.data
    }
  });
  await logAudit({ actor: quote.name, action: `Submitted quote inquiry ${quote.quoteNumber}`, category: 'quotes' });
  res.status(201).json({ ...quote, quotedAmount: Number(quote.quotedAmount) });
});

quotesRouter.get('/', requireAuth, requireRole('ADMIN'), async (_req, res) => {
  const list = await prisma.quote.findMany({ orderBy: { createdAt: 'desc' } });
  res.json(list.map((q) => ({ ...q, quotedAmount: Number(q.quotedAmount) })));
});

quotesRouter.patch('/:id', requireAuth, requireRole('ADMIN'), async (req, res) => {
  const schema = z.object({
    status: z.enum(['NEW', 'QUOTED', 'APPROVED', 'CLOSED']).optional(),
    quotedAmount: z.number().min(0).optional(),
    adminNote: z.string().optional()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'Invalid quote update.' }); return; }
  const updated = await prisma.quote.update({ where: { id: String(req.params.id) }, data: parsed.data });
  await logAudit({ userId: req.user!.id, actor: req.user!.name, action: `Updated quote ${updated.quoteNumber}`, category: 'quotes' });
  res.json({ ...updated, quotedAmount: Number(updated.quotedAmount) });
});
