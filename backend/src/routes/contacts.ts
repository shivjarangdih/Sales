import { Router } from 'express';
import { z } from 'zod';
import { prisma, logAudit } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

export const contactsRouter = Router();

contactsRouter.post('/', async (req, res) => {
  const schema = z.object({
    name: z.string().min(2).max(120),
    email: z.string().email(),
    phone: z.string().max(40).default(''),
    subject: z.string().max(160).default('General Inquiry'),
    message: z.string().min(4).max(2000)
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'Please complete all required fields.' }); return; }
  const created = await prisma.contactQuery.create({ data: parsed.data });
  await logAudit({ actor: created.name, action: `Submitted contact query: ${created.subject}`, category: 'contacts' });
  res.status(201).json(created);
});

contactsRouter.get('/', requireAuth, requireRole('ADMIN'), async (_req, res) => {
  const list = await prisma.contactQuery.findMany({ orderBy: { createdAt: 'desc' } });
  res.json(list);
});

contactsRouter.patch('/:id', requireAuth, requireRole('ADMIN'), async (req, res) => {
  const schema = z.object({
    name: z.string().min(2).max(120).optional(),
    email: z.string().email().optional(),
    phone: z.string().max(40).optional(),
    subject: z.string().min(1).max(160).optional(),
    message: z.string().min(1).max(2000).optional(),
    status: z.enum(['NEW', 'IN_PROGRESS', 'RESOLVED']).optional(),
    adminNote: z.string().max(1000).optional()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'Invalid update.' }); return; }
  const updated = await prisma.contactQuery.update({ where: { id: String(req.params.id) }, data: parsed.data });
  await logAudit({ userId: req.user!.id, actor: req.user!.name, action: `Updated contact query ${updated.id} (${updated.status})`, category: 'contacts' });
  res.json(updated);
});

contactsRouter.delete('/:id', requireAuth, requireRole('ADMIN'), async (req, res) => {
  await prisma.contactQuery.delete({ where: { id: String(req.params.id) } });
  res.status(204).send();
});
