import { PrismaClient } from '@prisma/client';

export const prisma = new PrismaClient();

export function toNumber(val: unknown): number {
  if (val == null) return 0;
  return Number(val);
}

export async function logAudit(params: { userId?: string | null; actor: string; action: string; category: string }) {
  try {
    await prisma.auditLog.create({
      data: {
        userId: params.userId || null,
        actor: params.actor,
        action: params.action,
        category: params.category
      }
    });
  } catch {
    // non-blocking audit write
  }
}
