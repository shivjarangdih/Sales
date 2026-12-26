import crypto from 'crypto';
import { prisma } from '../db.js';

export function generateSixDigitOtp(): string {
  return String(crypto.randomInt(100000, 999999));
}

export function hashOtp(code: string): string {
  return crypto.createHash('sha256').update(code.trim()).digest('hex');
}

export async function getEmailSecuritySettings(): Promise<{
  senderName: string;
  fromEmail: string;
  replyToEmail: string;
  adminNotifyEmail: string;
  emailActivated: boolean;
  requireStaffOtp: boolean;
  requireAdminActivationOtp: boolean;
}> {
  const row = await prisma.pageContent.findUnique({ where: { id: 'email_settings' } });
  const cfg = (row?.contentJson as any) || {};
  return {
    senderName: cfg.senderName || 'Aditya Decor',
    fromEmail: cfg.fromEmail || 'orders@adityadecor.in',
    replyToEmail: cfg.replyToEmail || 'hello@adityadecor.in',
    adminNotifyEmail: cfg.adminNotifyEmail || 'admin@adityadecor.in',
    emailActivated: Boolean(cfg.emailActivated),
    requireStaffOtp: cfg.requireStaffOtp !== false,
    requireAdminActivationOtp: cfg.requireAdminActivationOtp !== false
  };
}

export async function deliverOtpEmail(params: {
  toEmail: string;
  ccEmail?: string;
  subject: string;
  body: string;
  event: string;
}): Promise<'SENT' | 'LOGGED' | 'FAILED'> {
  const cfg = await getEmailSecuritySettings();
  let status: 'SENT' | 'LOGGED' | 'FAILED' = 'LOGGED';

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
          from: `${cfg.senderName} <${cfg.fromEmail}>`,
          to: [params.toEmail],
          ...(params.ccEmail ? { cc: [params.ccEmail] } : {}),
          ...(cfg.replyToEmail ? { reply_to: cfg.replyToEmail } : {}),
          subject: params.subject,
          text: params.body
        })
      });
      status = resp.ok ? 'SENT' : 'FAILED';
    } catch {
      status = 'FAILED';
    }
  }

  await prisma.emailLog.create({
    data: {
      fromEmail: cfg.fromEmail,
      toEmail: params.toEmail,
      ccEmail: params.ccEmail || '',
      subject: params.subject,
      body: params.body,
      event: params.event,
      status
    }
  });

  return status;
}
