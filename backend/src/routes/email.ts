import { Router } from 'express';
import { z } from 'zod';
import { prisma, logAudit } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

export const emailRouter = Router();

emailRouter.get('/settings', requireAuth, requireRole('ADMIN', 'MANAGER'), async (_req, res) => {
  const row = await prisma.pageContent.findUnique({ where: { id: 'email_settings' } });
  res.json(row ? row.contentJson : null);
});

emailRouter.put('/settings', requireAuth, requireRole('ADMIN'), async (req, res) => {
  const updated = await prisma.pageContent.upsert({
    where: { id: 'email_settings' },
    update: { contentJson: req.body, updatedBy: req.user!.name },
    create: { id: 'email_settings', contentJson: req.body, updatedBy: req.user!.name }
  });
  await logAudit({ userId: req.user!.id, actor: req.user!.name, action: 'Updated company email & notification settings', category: 'email' });
  res.json(updated.contentJson);
});

emailRouter.get('/logs', requireAuth, requireRole('ADMIN', 'MANAGER', 'SUPERVISOR'), async (_req, res) => {
  const list = await prisma.emailLog.findMany({ orderBy: { createdAt: 'desc' }, take: 200 });
  res.json(list);
});

emailRouter.post('/send', requireAuth, async (req, res) => {
  const schema = z.object({
    fromEmail: z.string().email().optional(),
    toEmail: z.string().email(),
    ccEmail: z.string().optional().default(''),
    subject: z.string().min(1).max(255),
    body: z.string().min(1).max(4000),
    event: z.string().default('manual')
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'Invalid email payload.' }); return; }

  const cfgRow = await prisma.pageContent.findUnique({ where: { id: 'email_settings' } });
  const cfg = (cfgRow?.contentJson as any) || {};
  const fromEmail = parsed.data.fromEmail || cfg.fromEmail || 'orders@adityadecor.in';
  let status = 'LOGGED';

  // Live delivery via Resend API when RESEND_API_KEY env var is configured on the server
  const resendKey = process.env.RESEND_API_KEY;
  if (resendKey) {
    try {
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: `${cfg.senderName || 'Aditya Decor'} <${fromEmail}>`,
          to: [parsed.data.toEmail],
          ...(parsed.data.ccEmail ? { cc: [parsed.data.ccEmail] } : {}),
          ...(cfg.replyToEmail ? { reply_to: cfg.replyToEmail } : {}),
          subject: parsed.data.subject,
          text: parsed.data.body
        })
      });
      status = resp.ok ? 'SENT' : 'FAILED';
    } catch {
      status = 'FAILED';
    }
  }

  const saved = await prisma.emailLog.create({
    data: {
      fromEmail,
      toEmail: parsed.data.toEmail,
      ccEmail: parsed.data.ccEmail || '',
      subject: parsed.data.subject,
      body: parsed.data.body,
      event: parsed.data.event,
      status
    }
  });
  res.status(201).json(saved);
});
