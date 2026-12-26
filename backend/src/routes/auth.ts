import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma, logAudit } from '../db.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { deliverOtpEmail, generateSixDigitOtp, getEmailSecuritySettings, hashOtp } from '../lib/otp.js';

export const authRouter = Router();

function serializeSafeUser(user: any) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    vendorId: user.vendorId,
    phone: user.phone,
    city: user.city,
    address: user.address,
    companyName: user.companyName,
    gstin: user.gstin,
    pan: user.pan,
    stateName: user.stateName,
    stateCode: user.stateCode,
    pincode: user.pincode,
    source: user.source,
    notes: user.notes,
    customPermissions: Array.isArray(user.customPermissionsJson) ? user.customPermissionsJson : null,
    status: user.status,
    accountActivated: user.accountActivated !== false,
    activatedAt: user.activatedAt || null
  };
}

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1)
});

const registerSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email(),
  password: z.string().min(6).max(100),
  phone: z.string().max(40).optional(),
  city: z.string().max(80).optional(),
  address: z.string().max(500).optional(),
  companyName: z.string().max(150).optional(),
  gstin: z.string().max(32).optional(),
  pan: z.string().max(20).optional(),
  stateName: z.string().max(80).optional(),
  stateCode: z.string().max(10).optional(),
  pincode: z.string().max(16).optional()
});

authRouter.post('/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a valid email and password.' });
    return;
  }
  const email = parsed.data.email.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  if (user.status === 'BLOCKED') {
    res.status(403).json({ error: 'Account is suspended. Please contact admin.' });
    return;
  }
  const ok = await bcrypt.compare(parsed.data.password, user.passwordHash);
  if (!ok) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  // Enforce Email OTP for ALL staff / created roles once Email is activated
  const emailCfg = await getEmailSecuritySettings();
  if (emailCfg.emailActivated && emailCfg.requireStaffOtp && user.role !== 'CUSTOMER') {
    const code = generateSixDigitOtp();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
    const challenge = await prisma.otpToken.create({
      data: {
        userId: user.id,
        email: user.email,
        purpose: 'staff_login',
        codeHash: hashOtp(code),
        expiresAt
      }
    });
    await deliverOtpEmail({
      toEmail: user.email,
      subject: `Login OTP: ${code} | ${emailCfg.senderName}`,
      body: `Hi ${user.name},\n\nYour 6-digit login verification OTP for ${emailCfg.senderName} (${user.role} portal) is:\n\n${code}\n\nThis code expires in 10 minutes. If you did not request this login, please notify Admin immediately.`,
      event: 'staff_login_otp'
    });
    await logAudit({ userId: user.id, actor: user.name, action: `Login OTP sent to ${user.email} (${user.role})`, category: 'security' });
    res.json({
      otpRequired: true,
      challengeId: challenge.id,
      email: user.email,
      name: user.name,
      role: user.role,
      expiresAt: expiresAt.getTime()
    });
    return;
  }

  const safeUser = serializeSafeUser(user);
  const token = signToken({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    vendorId: user.vendorId
  });
  res.json({ otpRequired: false, token, user: safeUser });
});

authRouter.post('/verify-otp', async (req, res) => {
  const schema = z.object({
    challengeId: z.string().min(1),
    code: z.string().trim().length(6)
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Enter a valid 6-digit OTP.' });
    return;
  }
  const challenge = await prisma.otpToken.findUnique({ where: { id: parsed.data.challengeId } });
  if (!challenge || challenge.purpose !== 'staff_login' || challenge.consumedAt) {
    res.status(401).json({ error: 'Invalid or already used OTP challenge.' });
    return;
  }
  if (challenge.expiresAt.getTime() < Date.now()) {
    res.status(401).json({ error: 'OTP has expired. Please click Resend OTP.' });
    return;
  }
  if (challenge.codeHash !== hashOtp(parsed.data.code)) {
    res.status(401).json({ error: 'Incorrect OTP code. Please try again.' });
    return;
  }
  const user = await prisma.user.findUnique({ where: { id: challenge.userId } });
  if (!user || user.status === 'BLOCKED') {
    res.status(403).json({ error: 'Account unavailable or suspended.' });
    return;
  }
  await prisma.otpToken.update({ where: { id: challenge.id }, data: { consumedAt: new Date() } });
  await logAudit({ userId: user.id, actor: user.name, action: `Verified Email OTP login (${user.role})`, category: 'security' });
  const token = signToken({ id: user.id, name: user.name, email: user.email, role: user.role, vendorId: user.vendorId });
  res.json({ token, user: serializeSafeUser(user) });
});

authRouter.post('/resend-otp', async (req, res) => {
  const schema = z.object({ challengeId: z.string().min(1) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'Missing challenge ID.' }); return; }
  const old = await prisma.otpToken.findUnique({ where: { id: parsed.data.challengeId } });
  if (!old || old.purpose !== 'staff_login') { res.status(404).json({ error: 'OTP session not found.' }); return; }
  const user = await prisma.user.findUnique({ where: { id: old.userId } });
  if (!user) { res.status(404).json({ error: 'User not found.' }); return; }

  const emailCfg = await getEmailSecuritySettings();
  const code = generateSixDigitOtp();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
  const next = await prisma.otpToken.create({
    data: { userId: user.id, email: user.email, purpose: 'staff_login', codeHash: hashOtp(code), expiresAt }
  });
  await deliverOtpEmail({
    toEmail: user.email,
    subject: `Login OTP (Resent): ${code} | ${emailCfg.senderName}`,
    body: `Hi ${user.name},\n\nYour new 6-digit login verification OTP for ${emailCfg.senderName} (${user.role}) is:\n\n${code}\n\nThis code expires in 10 minutes.`,
    event: 'staff_login_otp'
  });
  res.json({ challengeId: next.id, email: user.email, name: user.name, role: user.role, expiresAt: expiresAt.getTime() });
});

authRouter.post('/register', async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid registration details (password min 6 chars).' });
    return;
  }
  const email = parsed.data.email.trim().toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }
  const passwordHash = await bcrypt.hash(parsed.data.password, 10);
  const user = await prisma.user.create({
    data: {
      name: parsed.data.name.trim(),
      email,
      passwordHash,
      role: 'CUSTOMER',
      status: 'ACTIVE',
      phone: parsed.data.phone?.trim() || '',
      city: parsed.data.city?.trim() || '',
      address: parsed.data.address?.trim() || '',
      companyName: parsed.data.companyName?.trim() || '',
      gstin: (parsed.data.gstin || '').trim().toUpperCase(),
      pan: (parsed.data.pan || '').trim().toUpperCase(),
      stateName: parsed.data.stateName?.trim() || '',
      stateCode: parsed.data.stateCode?.trim() || '',
      pincode: parsed.data.pincode?.trim() || '',
      accountActivated: false,
      activatedAt: null
    }
  });
  await logAudit({ userId: user.id, actor: user.name, action: `Customer registered (pending Admin OTP activation): ${email}`, category: 'users' });
  const token = signToken({ id: user.id, name: user.name, email: user.email, role: user.role, vendorId: null });
  res.status(201).json({
    token,
    user: {
      id: user.id, name: user.name, email: user.email, role: user.role, vendorId: null,
      phone: user.phone, city: user.city, address: user.address, companyName: user.companyName,
      gstin: user.gstin, pan: user.pan, stateName: user.stateName, stateCode: user.stateCode,
      pincode: user.pincode, status: user.status, accountActivated: false, activatedAt: null
    }
  });
});

authRouter.get('/me', requireAuth, async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.id },
    select: {
      id: true, name: true, email: true, role: true, vendorId: true, phone: true, city: true,
      address: true, companyName: true, gstin: true, pan: true, stateName: true, stateCode: true,
      pincode: true, source: true, notes: true, customPermissionsJson: true, status: true,
      accountActivated: true, activatedAt: true, totalOrders: true, totalSpent: true
    }
  });
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  const { customPermissionsJson, ...rest } = user;
  res.json({
    ...rest,
    accountActivated: user.accountActivated !== false,
    customPermissions: Array.isArray(customPermissionsJson) ? customPermissionsJson : null,
    totalSpent: Number(user.totalSpent)
  });
});

authRouter.patch('/change-password', requireAuth, async (req, res) => {
  const schema = z.object({
    currentPassword: z.string().min(1),
    newPassword: z.string().min(6).max(100)
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'New password must be at least 6 characters.' });
    return;
  }
  const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
  if (!user) { res.status(404).json({ error: 'User not found.' }); return; }
  const ok = await bcrypt.compare(parsed.data.currentPassword, user.passwordHash);
  if (!ok) { res.status(401).json({ error: 'Current password is incorrect.' }); return; }
  const passwordHash = await bcrypt.hash(parsed.data.newPassword, 10);
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash } });
  await logAudit({ userId: user.id, actor: user.name, action: 'Changed own account password', category: 'users' });
  res.json({ ok: true });
});
