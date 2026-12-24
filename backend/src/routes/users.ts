import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma, logAudit } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

export const usersRouter = Router();

usersRouter.use(requireAuth, requireRole('ADMIN'));

usersRouter.get('/', async (_req, res) => {
  const list = await prisma.user.findMany({
    select: { id: true, name: true, email: true, role: true, status: true, phone: true, city: true, vendorId: true, totalOrders: true, totalSpent: true, joinedAt: true },
    orderBy: { joinedAt: 'desc' }
  });
  res.json(list.map((u) => ({ ...u, totalSpent: Number(u.totalSpent) })));
});

usersRouter.post('/', async (req, res) => {
  const schema = z.object({
    name: z.string().min(2),
    email: z.string().email(),
    password: z.string().min(6),
    role: z.enum(['ADMIN', 'DESIGNER', 'VENDOR', 'CUSTOMER']).default('CUSTOMER'),
    status: z.enum(['ACTIVE', 'VIP', 'BLOCKED']).default('ACTIVE'),
    phone: z.string().default(''),
    city: z.string().default(''),
    vendorId: z.string().nullable().optional()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'Invalid user data (password min 6 chars).' }); return; }
  const passwordHash = await bcrypt.hash(parsed.data.password, 10);
  const created = await prisma.user.create({
    data: {
      name: parsed.data.name,
      email: parsed.data.email.trim().toLowerCase(),
      passwordHash,
      role: parsed.data.role,
      status: parsed.data.status,
      phone: parsed.data.phone,
      city: parsed.data.city,
      vendorId: parsed.data.vendorId || null
    },
    select: { id: true, name: true, email: true, role: true, status: true, phone: true, city: true, vendorId: true, totalOrders: true, totalSpent: true, joinedAt: true }
  });
  await logAudit({ userId: req.user!.id, actor: req.user!.name, action: `Created user ${created.email} (${created.role})`, category: 'users' });
  res.status(201).json({ ...created, totalSpent: Number(created.totalSpent) });
});

usersRouter.patch('/:id', async (req, res) => {
  const schema = z.object({
    name: z.string().min(2).optional(),
    email: z.string().email().optional(),
    role: z.enum(['ADMIN', 'DESIGNER', 'VENDOR', 'CUSTOMER']).optional(),
    status: z.enum(['ACTIVE', 'VIP', 'BLOCKED']).optional(),
    phone: z.string().optional(),
    city: z.string().optional(),
    vendorId: z.string().nullable().optional(),
    password: z.string().min(6).optional()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'Invalid user update.' }); return; }
  const data: any = { ...parsed.data };
  if (parsed.data.password) {
    data.passwordHash = await bcrypt.hash(parsed.data.password, 10);
    delete data.password;
  }
  const updated = await prisma.user.update({
    where: { id: String(req.params.id) },
    data,
    select: { id: true, name: true, email: true, role: true, status: true, phone: true, city: true, vendorId: true, totalOrders: true, totalSpent: true, joinedAt: true }
  });
  await logAudit({ userId: req.user!.id, actor: req.user!.name, action: `Updated user ${updated.email}`, category: 'users' });
  res.json({ ...updated, totalSpent: Number(updated.totalSpent) });
});

usersRouter.delete('/:id', async (req, res) => {
  if (String(req.params.id) === req.user!.id) {
    res.status(400).json({ error: 'You cannot delete your own active admin account.' });
    return;
  }
  await prisma.user.delete({ where: { id: String(req.params.id) } });
  await logAudit({ userId: req.user!.id, actor: req.user!.name, action: `Deleted user ${String(req.params.id)}`, category: 'users' });
  res.status(204).send();
});
