import type { Category, CurrencyCode, Product, StoreSetting } from '../types';

const CURRENCY_MAP: Record<CurrencyCode, { code: CurrencyCode; locale: string; rate: number }> = {
  INR: { code: 'INR', locale: 'en-IN', rate: 1 },
  USD: { code: 'USD', locale: 'en-US', rate: 0.012 },
  EUR: { code: 'EUR', locale: 'de-DE', rate: 0.011 },
  GBP: { code: 'GBP', locale: 'en-GB', rate: 0.0095 }
};

export function formatMoney(amount: number, currency: CurrencyCode = 'INR'): string {
  const cfg = CURRENCY_MAP[currency] || CURRENCY_MAP.INR;
  const converted = Number(amount || 0) * cfg.rate;
  return new Intl.NumberFormat(cfg.locale, {
    style: 'currency',
    currency: cfg.code,
    maximumFractionDigits: cfg.code === 'INR' ? 0 : 2,
    minimumFractionDigits: 0
  }).format(converted);
}

export function formatDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: true
  });
}

export function getEffectivePrice(product: Product, categories: Category[], settings: StoreSetting) {
  const basePrice = Number(product.price || 0);
  const cat = categories.find((c) => c.id === product.categoryId);
  const appliedDisc = Math.max(Number(cat?.discountPercent || 0), Number(settings.globalDiscountPercent || 0));
  const finalPrice = appliedDisc > 0 ? Math.round(basePrice * (1 - appliedDisc / 100)) : basePrice;
  const mrp = Math.max(Number(product.mrp || basePrice), basePrice);
  const savingsPercent = mrp > finalPrice ? Math.round(((mrp - finalPrice) / mrp) * 100) : 0;
  return { basePrice, finalPrice, mrp, appliedDisc, savingsPercent };
}

export function exportCsv<T>(rows: T[], cols: Array<{ label: string; get: (r: T) => unknown }>, filename: string) {
  const cell = (v: unknown) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [cols.map((c) => cell(c.label)).join(','), ...rows.map((r) => cols.map((c) => cell(c.get(r))).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}
