import { useState } from 'react';
import { X, Check } from 'lucide-react';
import type { Order } from '../types';
import { useStore } from '../context/StoreContext';
import { apiRequest } from '../lib/api';
import { formatDate, formatMoney } from '../lib/format';

export default function TrackOrderModal({ open, initialId = '', onClose }: { open: boolean; initialId?: string; onClose: () => void }) {
  const { demoMode, demoOrders, settings } = useStore();
  const [query, setQuery] = useState(initialId);
  const [result, setResult] = useState<Order | null>(null);
  const [notFound, setNotFound] = useState(false);

  if (!open) return null;

  const lookup = async (orderNum: string) => {
    const clean = orderNum.trim().toUpperCase();
    if (!clean) return;
    setNotFound(false);
    if (!demoMode) {
      try {
        const ord = await apiRequest<Order>(`/api/orders/track/${encodeURIComponent(clean)}`);
        setResult(ord);
      } catch {
        setResult(null);
        setNotFound(true);
      }
      return;
    }
    const found = demoOrders.find((o) => o.orderNumber.toUpperCase() === clean) || null;
    setResult(found);
    setNotFound(!found);
  };

  const steps: Order['status'][] = ['PENDING', 'CONFIRMED', 'MANUFACTURING', 'SHIPPED', 'DELIVERED'];
  const labels = ['Placed', 'Confirmed', 'Building', 'Shipped', 'Delivered'];
  const activeIdx = result ? steps.indexOf(result.status) : -1;

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <div className="absolute inset-0 bg-black/55 backdrop-blur-xs" onClick={onClose} />
      <div className="relative w-full max-w-xl rounded-3xl border border-[#e5dfd5] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#e5dfd5] px-6 py-4">
          <h3 className="font-display text-2xl font-bold">Track Order</h3>
          <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full border border-[#e5dfd5]"><X className="h-4 w-4" /></button>
        </div>
        <div className="p-6">
          <form onSubmit={(e) => { e.preventDefault(); lookup(query); }} className="flex gap-2">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ORD-2026-4082"
              className="flex-1 rounded-xl border border-[#e5dfd5] bg-[#faf8f4] px-3.5 py-2.5 text-sm uppercase outline-none focus:border-[#b8864b]"
            />
            <button type="submit" className="rounded-xl bg-[#141618] px-5 text-sm font-semibold text-white">Track</button>
          </form>
          <div className="mt-2.5 flex flex-wrap gap-2 text-xs text-[#7a7f84]">
            Sample:
            {['ORD-2026-4081', 'ORD-2026-4082'].map((id) => (
              <button key={id} type="button" onClick={() => { setQuery(id); lookup(id); }} className="rounded-full border border-dashed border-[#b8864b] bg-[#f5ecdf] px-2.5 py-0.5 font-semibold text-[#926632]">
                {id}
              </button>
            ))}
          </div>

          {notFound && <p className="mt-5 rounded-xl bg-red-50 p-3 text-sm text-red-700">No order found with that ID.</p>}

          {result && (
            <div className="mt-5 rounded-2xl border border-[#e5dfd5] bg-[#faf8f4] p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <strong className="text-sm">{result.orderNumber}</strong>
                  <p className="text-xs text-[#7a7f84]">{result.customerName} • {formatDate(result.createdAt)}</p>
                </div>
                <span className="rounded-full bg-[#e3f3eb] px-3 py-1 text-[11px] font-bold uppercase text-[#206142]">{result.status}</span>
              </div>
              <div className="my-5 grid grid-cols-5 gap-1.5 text-center">
                {steps.map((st, idx) => (
                  <div key={st}>
                    <div className={`mx-auto mb-1 grid h-7 w-7 place-items-center rounded-full text-xs font-bold ${idx <= activeIdx ? 'bg-[#2e6b4f] text-white' : 'bg-[#e5dfd5] text-[#7a7f84]'}`}>
                      {idx <= activeIdx ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                    </div>
                    <span className="text-[11px] font-semibold text-[#4e5358]">{labels[idx]}</span>
                  </div>
                ))}
              </div>
              <div className="space-y-1 border-t border-[#e5dfd5] pt-3 text-xs">
                {result.items.map((it, i) => (
                  <div key={i} className="flex justify-between">
                    <span>{it.qty}× {it.name} ({it.color})</span>
                    <strong>{formatMoney(it.unitPrice * it.qty, settings.currency)}</strong>
                  </div>
                ))}
                <div className="flex justify-between pt-2 text-sm font-bold">
                  <span>Total ({result.paymentStatus})</span>
                  <span>{formatMoney(result.total, settings.currency)}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
