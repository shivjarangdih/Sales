import { useEffect, useMemo, useState } from 'react';
import { X, Check, Truck, MapPin, Calendar, ExternalLink, Package, AlertCircle, Search } from 'lucide-react';
import type { Order } from '../types';
import { useStore } from '../context/StoreContext';
import { apiRequest } from '../lib/api';
import { formatDate, formatDateTime, formatMoney } from '../lib/format';
import { ORDER_TRACKING_STEPS, getOrderStatusMeta } from '../lib/orderStatus';

export default function TrackOrderModal({ open, initialId = '', onClose }: { open: boolean; initialId?: string; onClose: () => void }) {
  const { demoMode, demoOrders, settings, user } = useStore();
  const [query, setQuery] = useState(initialId);
  const [selectedOrderKey, setSelectedOrderKey] = useState(initialId);
  const [apiMyOrders, setApiMyOrders] = useState<Order[]>([]);
  const [apiResult, setApiResult] = useState<Order | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [loading, setLoading] = useState(false);

  const myOrders = useMemo(() => {
    if (!user) return [];
    if (!demoMode) return apiMyOrders;
    return demoOrders
      .filter((o) => o.userId === user.id || o.customerEmail.toLowerCase() === user.email.toLowerCase())
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [user, demoMode, demoOrders, apiMyOrders]);

  const lookup = async (raw: string) => {
    const clean = raw.trim().toUpperCase();
    if (!clean) return;
    setNotFound(false);
    setSelectedOrderKey(clean);
    if (!demoMode) {
      setLoading(true);
      try {
        const ord = await apiRequest<Order>(`/api/orders/track/${encodeURIComponent(clean)}`);
        setApiResult(ord);
      } catch {
        setApiResult(null);
        setNotFound(true);
      } finally {
        setLoading(false);
      }
      return;
    }
    const found = demoOrders.find(
      (o) =>
        o.orderNumber.toUpperCase() === clean ||
        (o.trackingNumber || '').toUpperCase() === clean
    );
    setNotFound(!found);
  };

  useEffect(() => {
    if (!open) return;
    setNotFound(false);
    if (!demoMode && user) {
      apiRequest<Order[]>('/api/orders/mine').then(setApiMyOrders).catch(() => setApiMyOrders([]));
    }
    if (initialId) {
      setQuery(initialId);
      lookup(initialId);
    } else if (user) {
      const firstLocal = demoOrders
        .filter((o) => o.userId === user.id || o.customerEmail.toLowerCase() === user.email.toLowerCase())
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
      if (firstLocal && demoMode) {
        setQuery(firstLocal.orderNumber);
        setSelectedOrderKey(firstLocal.orderNumber.toUpperCase());
      } else {
        setQuery('');
        setSelectedOrderKey('');
        setApiResult(null);
      }
    } else {
      setQuery('');
      setSelectedOrderKey('');
      setApiResult(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialId, user?.id, demoMode]);

  if (!open) return null;

  // Live derivation in demoMode so Admin status/tracking changes show immediately without stale state!
  const result: Order | null = demoMode
    ? selectedOrderKey
      ? demoOrders.find(
          (o) =>
            o.orderNumber.toUpperCase() === selectedOrderKey.toUpperCase() ||
            (o.trackingNumber || '').toUpperCase() === selectedOrderKey.toUpperCase()
        ) || null
      : null
    : apiResult;

  const statusMeta = result ? getOrderStatusMeta(result.status) : null;
  const activeIdx = result ? ORDER_TRACKING_STEPS.indexOf(result.status) : -1;
  const sortedEvents = result
    ? [...(result.trackingEvents || [])].sort(
        (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      )
    : [];

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <div className="absolute inset-0 bg-black/55 backdrop-blur-xs" onClick={onClose} />
      <div className="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[#e5dfd5] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#e5dfd5] bg-[#faf8f4] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Truck className="h-5 w-5 text-[#926632]" />
            <h3 className="font-display text-2xl font-bold">Track Order</h3>
          </div>
          <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full border border-[#e5dfd5] bg-white cursor-pointer" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Manual lookup by Order # or Tracking / AWB # */}
          <form onSubmit={(e) => { e.preventDefault(); lookup(query); }} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#7a7f84]" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Enter Order ID or Tracking / AWB #"
                className="w-full rounded-xl border border-[#e5dfd5] bg-[#faf8f4] py-2.5 pl-10 pr-3.5 text-sm uppercase outline-none focus:border-[#b8864b]"
              />
            </div>
            <button type="submit" disabled={loading} className="rounded-xl bg-[#141618] px-5 text-sm font-semibold text-white hover:bg-[#926632] cursor-pointer disabled:opacity-50">
              {loading ? '...' : 'Track'}
            </button>
          </form>

          {/* Actual placed orders for logged-in user (no fake sample orders!) */}
          {user && (
            <div>
              <h4 className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#7a7f84]">
                <Package className="h-3.5 w-3.5" /> Your Placed Orders ({myOrders.length})
              </h4>
              {myOrders.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#e5dfd5] bg-[#faf8f4] p-5 text-center">
                  <Package className="mx-auto mb-2 h-8 w-8 text-[#b5aea2]" />
                  <p className="text-sm font-bold text-[#141618]">No order to track yet</p>
                  <p className="mt-1 text-xs text-[#7a7f84]">Once you place an order, it will appear here automatically so you can track every step live.</p>
                </div>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {myOrders.map((o) => {
                    const m = getOrderStatusMeta(o.status);
                    const isSelected = result?.id === o.id;
                    return (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => { setQuery(o.orderNumber); setSelectedOrderKey(o.orderNumber.toUpperCase()); setApiResult(o); setNotFound(false); }}
                        className={`flex flex-col items-start rounded-xl border p-3 text-left text-xs transition cursor-pointer ${
                          isSelected ? 'border-[#b8864b] bg-[#faf4ea] ring-1 ring-[#b8864b]/30' : 'border-[#e5dfd5] bg-white hover:bg-[#faf8f4]'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <strong className="font-mono text-[#141618]">{o.orderNumber}</strong>
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${m.badgeCls}`}>{m.label}</span>
                        </div>
                        <span className="mt-1 text-[11px] text-[#7a7f84]">{formatDate(o.createdAt)} • {formatMoney(o.total, settings.currency)}</span>
                        {o.trackingNumber && (
                          <span className="mt-1 font-mono text-[10px] text-[#926632]">AWB: {o.trackingNumber}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {!user && !result && !notFound && (
            <div className="rounded-2xl border border-dashed border-[#e5dfd5] bg-[#faf8f4] p-4 text-center text-xs text-[#7a7f84]">
              Enter your Order ID or Tracking / AWB number above, or sign in to view and track all your placed orders.
            </div>
          )}

          {notFound && (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>No order found matching <strong>{query.trim().toUpperCase()}</strong>.</span>
            </div>
          )}

          {/* Live Tracking Details */}
          {result && statusMeta && (
            <div className="rounded-2xl border border-[#e5dfd5] bg-[#faf8f4] p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <strong className="font-mono text-base">{result.orderNumber}</strong>
                  <p className="text-xs text-[#7a7f84]">{result.customerName} • Placed {formatDate(result.createdAt)}</p>
                </div>
                <span className={`rounded-full border px-3 py-1 text-[11px] font-bold uppercase ${statusMeta.badgeCls}`}>
                  {statusMeta.label}
                </span>
              </div>

              {result.status === 'CANCELLED' ? (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs font-semibold text-red-700">
                  This order has been cancelled. Contact our team if you have any questions.
                </div>
              ) : (
                <div className="grid grid-cols-5 gap-1.5 text-center pt-1">
                  {ORDER_TRACKING_STEPS.map((st, idx) => (
                    <div key={st}>
                      <div className={`mx-auto mb-1.5 grid h-8 w-8 place-items-center rounded-full text-xs font-bold ${idx <= activeIdx ? 'bg-[#2e6b4f] text-white' : 'bg-[#e5dfd5] text-[#7a7f84]'}`}>
                        {idx <= activeIdx ? <Check className="h-4 w-4" /> : idx + 1}
                      </div>
                      <span className={`text-[10px] sm:text-[11px] font-semibold ${idx <= activeIdx ? 'text-[#141618]' : 'text-[#7a7f84]'}`}>
                        {getOrderStatusMeta(st).shortLabel}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Courier / AWB / Location / ETA */}
              {(result.courierName || result.trackingNumber || result.trackingLocation || result.estimatedDelivery) && (
                <div className="grid gap-2.5 rounded-xl border border-[#e5dfd5] bg-white p-3.5 text-xs sm:grid-cols-2">
                  {(result.courierName || result.trackingNumber) && (
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#7a7f84]">Courier & Tracking #</span>
                      <p className="mt-0.5 font-semibold text-[#141618]">
                        {result.courierName || 'Assigned Carrier'}
                        {result.trackingNumber && <span className="ml-1.5 font-mono text-[#926632]">({result.trackingNumber})</span>}
                      </p>
                      {result.trackingUrl && (
                        <a href={result.trackingUrl} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline">
                          Open Courier Link <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  )}
                  {(result.trackingLocation || result.estimatedDelivery) && (
                    <div className="space-y-1">
                      {result.trackingLocation && (
                        <p className="flex items-center gap-1.5 font-semibold text-[#141618]">
                          <MapPin className="h-3.5 w-3.5 text-[#926632]" /> {result.trackingLocation}
                        </p>
                      )}
                      {result.estimatedDelivery && (
                        <p className="flex items-center gap-1.5 text-[#4e5358]">
                          <Calendar className="h-3.5 w-3.5 text-[#7a7f84]" /> Est. Delivery: <strong>{formatDate(result.estimatedDelivery)}</strong>
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Milestone Timeline */}
              <div className="border-t border-[#e5dfd5] pt-3">
                <h5 className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-[#7a7f84]">Tracking Updates</h5>
                {sortedEvents.length === 0 ? (
                  <p className="rounded-lg bg-white p-3 text-xs text-[#7a7f84]">
                    Current status: <strong>{statusMeta.label}</strong>. Detailed dispatch checkpoints will appear here as our team updates your shipment.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {sortedEvents.map((ev, i) => {
                      const em = getOrderStatusMeta(ev.status);
                      return (
                        <div key={ev.id} className={`flex gap-3 rounded-xl border p-3 text-xs ${i === 0 ? 'border-[#e2d1b6] bg-white' : 'border-[#efeae1] bg-white/70'}`}>
                          <div className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${i === 0 ? 'bg-[#2e6b4f]' : 'bg-[#c4bdb2]'}`} />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${em.badgeCls}`}>{em.label}</span>
                              {ev.location && <strong className="text-[#141618]">{ev.location}</strong>}
                              <span className="text-[10px] text-[#7a7f84]">{formatDateTime(ev.timestamp)}</span>
                            </div>
                            <p className="mt-1 text-[#4e5358]">{ev.note}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Order Items */}
              <div className="space-y-1 border-t border-[#e5dfd5] pt-3 text-xs">
                {result.items.map((it, i) => (
                  <div key={i} className="flex justify-between">
                    <span>{it.qty}× {it.name} ({it.color})</span>
                    <strong>{formatMoney(it.unitPrice * it.qty, settings.currency)}</strong>
                  </div>
                ))}
                <div className="flex justify-between pt-2 text-sm font-bold">
                  <span>Total (Payment: {result.paymentStatus})</span>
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
