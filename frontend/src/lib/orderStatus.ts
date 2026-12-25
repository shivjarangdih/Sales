import type { Order } from '../types';

export const ORDER_STATUSES: Order['status'][] = [
  'PENDING',
  'CONFIRMED',
  'MANUFACTURING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED'
];

export const ORDER_TRACKING_STEPS: Order['status'][] = [
  'PENDING',
  'CONFIRMED',
  'MANUFACTURING',
  'SHIPPED',
  'DELIVERED'
];

export const ORDER_STATUS_META: Record<
  Order['status'],
  { label: string; shortLabel: string; badgeCls: string; stepIndex: number }
> = {
  PENDING: {
    label: 'Pending',
    shortLabel: 'Pending',
    badgeCls: 'bg-amber-50 text-amber-700 border-amber-200',
    stepIndex: 0
  },
  CONFIRMED: {
    label: 'Confirmed',
    shortLabel: 'Confirmed',
    badgeCls: 'bg-blue-50 text-blue-700 border-blue-200',
    stepIndex: 1
  },
  MANUFACTURING: {
    label: 'Manufacturing',
    shortLabel: 'Manufacturing',
    badgeCls: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    stepIndex: 2
  },
  SHIPPED: {
    label: 'Shipped',
    shortLabel: 'Shipped',
    badgeCls: 'bg-sky-50 text-sky-700 border-sky-200',
    stepIndex: 3
  },
  DELIVERED: {
    label: 'Delivered',
    shortLabel: 'Delivered',
    badgeCls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    stepIndex: 4
  },
  CANCELLED: {
    label: 'Cancelled',
    shortLabel: 'Cancelled',
    badgeCls: 'bg-red-50 text-red-700 border-red-200',
    stepIndex: -1
  }
};

export function getOrderStatusMeta(status: Order['status'] | string) {
  return ORDER_STATUS_META[status as Order['status']] || {
    label: String(status).replace(/_/g, ' '),
    shortLabel: String(status).replace(/_/g, ' '),
    badgeCls: 'bg-stone-100 text-stone-700 border-stone-200',
    stepIndex: -1
  };
}

export function isActiveOrder(status: Order['status']): boolean {
  return status !== 'DELIVERED' && status !== 'CANCELLED';
}

export function isCompletedOrder(status: Order['status']): boolean {
  return status === 'DELIVERED';
}

export function getLatestTrackingEvent(order: Order) {
  const events = order.trackingEvents || [];
  if (events.length === 0) return null;
  return [...events].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())[0];
}
