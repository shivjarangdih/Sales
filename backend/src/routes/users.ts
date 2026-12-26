import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma, logAudit } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { deliverOtpEmail, generateSixDigitOtp, getEmailSecuritySettings, hashOtp } from '../lib/otp.js';

export const usersRouter = Router();

const ROLE_ENUM = z.enum(['ADMIN', 'MANAGER', 'SUPERVISOR', 'TELECALLER', 'DESIGNER', 'VENDOR', 'CUSTOMER']);

function serializeUser(u: any) {
  const { customPermissionsJson, ...rest } = u;
  return {
    ...rest,
    accountActivated: u.accountActivated !== false,
    activatedAt: u.activatedAt || null,
    customPermissions: Array.isArray(customPermissionsJson) ? customPermissionsJson : null,
    totalSpent: Number(u.totalSpent)
  };
}

usersRouter.use(requireAuth);

usersRouter.get('/role-permissions', requireRole('ADMIN', 'MANAGER', 'SUPERVISOR', 'TELECALLER', 'DESIGNER', 'VENDOR'), async (_req, res) => {
  const rows = await prisma.rolePermission.findMany();
  const map: Record<string, string[]> = {};
  for (const r of rows) {
    map[r.role] = Array.isArray(r.permissionsJson) ? (r.permissionsJson as string[]) : [];
  }
  res.json(map);
});

usersRouter.put('/role-permissions', requireRole('ADMIN'), async (req, res) => {
  const schema = z.record(ROLE_ENUM, z.array(z.string()));
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'Invalid role permissions map.' }); return; }
  for (const [role, perms] of Object.entries(parsed.data)) {
    if (role === 'ADMIN') continue;
    await prisma.rolePermission.upsert({
      where: { role },
      update: { permissionsJson: perms, updatedBy: req.user!.name },
      create: { role, permissionsJson: perms, updatedBy: req.user!.name }
    });
  }
  await logAudit({ userId: req.user!.id, actor: req.user!.name, action: 'Updated role permission rights matrix', category: 'roles' });
  res.json(parsed.data);
});

usersRouter.get('/', requireRole('ADMIN', 'MANAGER', 'SUPERVISOR', 'TELECALLER'), async (_req, res) => {
  const list = await prisma.user.findMany({
    select: {
      id: true, name: true, email: true, role: true, status: true, phone: true, city: true,
      address: true, companyName: true, gstin: true, pan: true, stateName: true, stateCode: true,
      pincode: true, source: true, notes: true, customPermissionsJson: true,
      vendorId: true, totalOrders: true, totalSpent: true, accountActivated: true, activatedAt: true, joinedAt: true
    },
    orderBy: { joinedAt: 'desc' }
  });
  res.json(list.map(serializeUser));
});

usersRouter.post('/', requireRole('ADMIN', 'MANAGER', 'SUPERVISOR', 'TELECALLER'), async (req, res) => {
  const schema = z.object({
    name: z.string().min(2),
    email: z.string().email().optional().or(z.literal('')),
    password: z.string().min(6).optional().or(z.literal('')),
    role: ROLE_ENUM.default('CUSTOMER'),
    status: z.enum(['ACTIVE', 'VIP', 'BLOCKED']).default('ACTIVE'),
    phone: z.string().default(''),
    city: z.string().default(''),
    address: z.string().default(''),
    companyName: z.string().default(''),
    gstin: z.string().default(''),
    pan: z.string().default(''),
    stateName: z.string().default(''),
    stateCode: z.string().default(''),
    pincode: z.string().default(''),
    source: z.string().default('ONLINE'),
    notes: z.string().default(''),
    customPermissions: z.array(z.string()).nullable().optional(),
    vendorId: z.string().nullable().optional()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'Invalid user data.' }); return; }

  // Only Admin can create non-customer staff accounts
  if (parsed.data.role !== 'CUSTOMER' && req.user!.role !== 'ADMIN') {
    res.status(403).json({ error: 'Only Admin can create staff accounts.' });
    return;
  }

  const email = parsed.data.email?.trim()
    ? parsed.data.email.trim().toLowerCase()
    : `offline-${parsed.data.phone.replace(/\D/g, '') || Date.now()}@adityadecor.local`;
  const rawPass = parsed.data.password?.trim() || 'user123';
  const passwordHash = await bcrypt.hash(rawPass, 10);

  const created = await prisma.user.create({
    data: {
      name: parsed.data.name.trim(),
      email,
      passwordHash,
      role: parsed.data.role,
      status: parsed.data.status,
      phone: parsed.data.phone.trim(),
      city: parsed.data.city.trim(),
      address: parsed.data.address.trim(),
      companyName: parsed.data.companyName.trim(),
      gstin: parsed.data.gstin.trim().toUpperCase(),
      pan: parsed.data.pan.trim().toUpperCase(),
      stateName: parsed.data.stateName.trim(),
      stateCode: parsed.data.stateCode.trim(),
      pincode: parsed.data.pincode.trim(),
      source: parsed.data.source.trim(),
      notes: parsed.data.notes.trim(),
      customPermissionsJson: parsed.data.customPermissions === undefined ? undefined : (parsed.data.customPermissions ?? undefined),
      vendorId: parsed.data.vendorId || null,
      accountActivated: false,
      activatedAt: null
    },
    select: {
      id: true, name: true, email: true, role: true, status: true, phone: true, city: true,
      address: true, source: true, notes: true, customPermissionsJson: true,
      vendorId: true, totalOrders: true, totalSpent: true, accountActivated: true, activatedAt: true, joinedAt: true
    }
  });
  await logAudit({ userId: req.user!.id, actor: req.user!.name, action: `Created user ${created.email} (${created.role})`, category: 'users' });
  res.status(201).json(serializeUser(created));
});

usersRouter.patch('/:id', requireRole('ADMIN', 'MANAGER', 'SUPERVISOR', 'TELECALLER'), async (req, res) => {
  const schema = z.object({
    name: z.string().min(2).optional(),
    email: z.string().email().optional(),
    role: ROLE_ENUM.optional(),
    status: z.enum(['ACTIVE', 'VIP', 'BLOCKED']).optional(),
    phone: z.string().optional(),
    city: z.string().optional(),
    address: z.string().optional(),
    companyName: z.string().optional(),
    gstin: z.string().optional(),
    pan: z.string().optional(),
    stateName: z.string().optional(),
    stateCode: z.string().optional(),
    pincode: z.string().optional(),
    source: z.string().optional(),
    notes: z.string().optional(),
    customPermissions: z.array(z.string()).nullable().optional(),
    vendorId: z.string().nullable().optional(),
    password: z.string().min(6).optional()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'Invalid user update.' }); return; }

  const existing = await prisma.user.findUnique({ where: { id: String(req.params.id) } });
  if (!existing) { res.status(404).json({ error: 'User not found.' }); return; }
  if (req.user!.role !== 'ADMIN' && (existing.role !== 'CUSTOMER' || (parsed.data.role && parsed.data.role !== 'CUSTOMER') || parsed.data.customPermissions !== undefined)) {
    res.status(403).json({ error: 'Only Admin can modify staff roles or custom rights.' });
    return;
  }

  const data: any = { ...parsed.data };
  if (parsed.data.customPermissions !== undefined) {
    data.customPermissionsJson = parsed.data.customPermissions;
    delete data.customPermissions;
  }
  if (parsed.data.password) {
    data.passwordHash = await bcrypt.hash(parsed.data.password, 10);
    delete data.password;
  }
  const updated = await prisma.user.update({
    where: { id: String(req.params.id) },
    data,
    select: {
      id: true, name: true, email: true, role: true, status: true, phone: true, city: true,
      address: true, source: true, notes: true, customPermissionsJson: true,
      vendorId: true, totalOrders: true, totalSpent: true, accountActivated: true, activatedAt: true, joinedAt: true
    }
  });
  await logAudit({ userId: req.user!.id, actor: req.user!.name, action: `Updated user ${updated.email}`, category: 'users' });
  res.json(serializeUser(updated));
});

usersRouter.post('/:id/send-activation-otp', requireRole('ADMIN'), async (req, res) => {
  const target = await prisma.user.findUnique({ where: { id: String(req.params.id) } });
  if (!target) { res.status(404).json({ error: 'User not found.' }); return; }
  const emailCfg = await getEmailSecuritySettings();
  const code = generateSixDigitOtp();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
  const challenge = await prisma.otpToken.create({
    data: {
      userId: target.id,
      email: target.email,
      purpose: 'admin_activation',
      codeHash: hashOtp(code),
      expiresAt
    }
  });
  await deliverOtpEmail({
    toEmail: target.email,
    ccEmail: emailCfg.adminNotifyEmail,
    subject: `Account Activation OTP: ${code} (${target.name}) | ${emailCfg.senderName}`,
    body: `Hello,\n\nAn Admin activation OTP was requested for account:\n• Name: ${target.name}\n• Email: ${target.email}\n• Role: ${target.role}\n\n6-Digit Activation OTP: ${code}\n\nShare/enter this OTP in Admin Console to unlock and activate this account. Expires in 10 minutes.`,
    event: 'account_activation_otp'
  });
  await logAudit({ userId: req.user!.id, actor: req.user!.name, action: `Sent activation OTP for ${target.email} (${target.role})`, category: 'security' });
  res.json({ challengeId: challenge.id, email: target.email, name: target.name, role: target.role, expiresAt: expiresAt.getTime() });
});

usersRouter.post('/:id/activate-with-otp', requireRole('ADMIN'), async (req, res) => {
  const schema = z.object({
    challengeId: z.string().min(1),
    code: z.string().trim().length(6)
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'Enter a valid 6-digit OTP.' }); return; }
  const id = String(req.params.id);
  const challenge = await prisma.otpToken.findUnique({ where: { id: parsed.data.challengeId } });
  if (!challenge || challenge.userId !== id || challenge.purpose !== 'admin_activation' || challenge.consumedAt) {
    res.status(401).json({ error: 'Invalid or already used activation OTP.' });
    return;
  }
  if (challenge.expiresAt.getTime() < Date.now()) {
    res.status(401).json({ error: 'Activation OTP expired. Please resend OTP.' });
    return;
  }
  if (challenge.codeHash !== hashOtp(parsed.data.code)) {
    res.status(401).json({ error: 'Incorrect OTP code. Please try again.' });
    return;
  }
  await prisma.otpToken.update({ where: { id: challenge.id }, data: { consumedAt: new Date() } });
  const updated = await prisma.user.update({
    where: { id },
    data: { accountActivated: true, activatedAt: new Date() },
    select: {
      id: true, name: true, email: true, role: true, status: true, phone: true, city: true,
      address: true, source: true, notes: true, customPermissionsJson: true,
      vendorId: true, totalOrders: true, totalSpent: true, accountActivated: true, activatedAt: true, joinedAt: true
    }
  });
  const emailCfg = await getEmailSecuritySettings();
  await deliverOtpEmail({
    toEmail: updated.email,
    subject: `Your Account Is Now Activated | ${emailCfg.senderName}`,
    body: `Hi ${updated.name},\n\nYour ${emailCfg.senderName} account (${updated.role}) has been verified and activated by Admin. All features are now unlocked!\n\nWelcome aboard.`,
    event: 'account_activated'
  });
  await logAudit({ userId: req.user!.id, actor: req.user!.name, action: `Activated account ${updated.email} via Email OTP`, category: 'security' });
  res.json(serializeUser(updated));
});

usersRouter.delete('/:id', requireRole('ADMIN'), async (req, res) => {
  if (String(req.params.id) === req.user!.id) {
    res.status(400).json({ error: 'You cannot delete your own active admin account.' });
    return;
  }
  await prisma.user.delete({ where: { id: String(req.params.id) } });
  await logAudit({ userId: req.user!.id, actor: req.user!.name, action: `Deleted user ${String(req.params.id)}`, category: 'users' });
  res.status(204).send();
});
