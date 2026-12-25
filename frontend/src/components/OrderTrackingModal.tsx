import { useState } from 'react';
import { X, Truck, MapPin, Plus, Trash2, Check, ExternalLink, Calendar, Send } from 'lucide-react';
import type { Order, OrderTrackingEvent } from '../types';
import { formatDate, formatDateTime } from '../lib/format';
import { ORDER_STATUSES, ORDER_TRACKING_STEPS, getOrderStatusMeta } from '../lib/orderStatus';

interface Props {
  order: Order;
  actorName: string;
  onClose: () => void;
  onSave: (patch: {
    status: Order['status'];
    courierName: string;
    trackingNumber: string;
    trackingUrl: string;
    estimatedDelivery: string;
    trackingLocation: string;
    trackingEvents: OrderTrackingEvent[];
  }, notifyCustomer: boolean) => Promise<void>;
}

export default function OrderTrackingModal({ order, actorName, onClose, onSave }: Props) {
  const [status, setStatus] = useState<Order['status']>(order.status);
  const [courierName, setCourierName] = useState(order.courierName || '');
  const [trackingNumber, setTrackingNumber] = useState(order.trackingNumber || '');
  const [trackingUrl, setTrackingUrl] = useState(order.trackingUrl || '');
  const [estimatedDelivery, setEstimatedDelivery] = useState(order.estimatedDelivery || '');
  const [trackingLocation, setTrackingLocation] = useState(order.trackingLocation || '');
  const [events, setEvents] = useState<OrderTrackingEvent[]>(() =>
    [...(order.trackingEvents || [])].sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    )
  );
  const [notifyCustomer, setNotifyCustomer] = useState(true);
  const [saving, setSaving] = useState(false);

  // Add milestone draft
  const [evStatus, setEvStatus] = useState<Order['status']>(order.status);
  const [evLocation, setEvLocation] = useState(order.trackingLocation || '');
  const [evNote, setEvNote] = useState('');

  const addMilestone = () => {
    const cleanNote = evNote.trim();
    const cleanLoc = evLocation.trim();
    if (!cleanNote && !cleanLoc) return;
    const entry: OrderTrackingEvent = {
      id: `trk-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      status: evStatus,
      location: cleanLoc || 'Factory / Transit Hub',
      note: cleanNote || `Status updated to ${getOrderStatusMeta(evStatus).label}.`,
      timestamp: new Date().toISOString(),
      updatedBy: actorName
    };
    setEvents((prev) => [entry, ...prev]);
    setStatus(evStatus);
    if (cleanLoc) setTrackingLocation(cleanLoc);
    setEvNote('');
  };

  const removeMilestone = (id: string) => {
    setEvents((prev) => prev.filter((e) => e.id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      let nextEvents = [...events];
      const statusChanged = status !== order.status;
      const hasEventForNewStatus =
        nextEvents.length > 0 &&
        nextEvents[0].status === status &&
        nextEvents[0].timestamp.slice(0, 16) === new Date().toISOString().slice(0, 16);

      if (evNote.trim()) {
        nextEvents = [{
          id: `trk-${Date.now()}-${Math.floor(Math.random() * 999)}`,
          status,
          location: evLocation.trim() || trackingLocation.trim() || 'Dispatch Hub',
          note: evNote.trim(),
          timestamp: new Date().toISOString(),
          updatedBy: actorName
        }, ...nextEvents];
      } else if (statusChanged && !hasEventForNewStatus) {
        nextEvents = [{
          id: `trk-${Date.now()}-${Math.floor(Math.random() * 999)}`,
          status,
          location: trackingLocation.trim() || 'Operations Desk',
          note: `Order status updated to ${getOrderStatusMeta(status).label}.`,
          timestamp: new Date().toISOString(),
          updatedBy: actorName
        }, ...nextEvents];
      }

      await onSave(
        {
          status,
          courierName: courierName.trim(),
          trackingNumber: trackingNumber.trim().toUpperCase(),
          trackingUrl: trackingUrl.trim(),
          estimatedDelivery: estimatedDelivery.trim(),
          trackingLocation: trackingLocation.trim(),
          trackingEvents: nextEvents
        },
        notifyCustomer
      );
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const meta = getOrderStatusMeta(status);
  const activeIdx = ORDER_TRACKING_STEPS.indexOf(status);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4 backdrop-blur-xs">
      <div className="relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#e5dfd5] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#e5dfd5] bg-[#faf8f4] px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#141618] text-[#e4c192]">
              <Truck className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-2xl font-bold leading-none">Order Tracking — {order.orderNumber}</h3>
              <p className="mt-1 text-xs text-[#7a7f84]">
                {order.customerName} • Placed {formatDate(order.createdAt)} • {order.customerPhone || order.customerEmail}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full border border-[#e5dfd5] bg-white hover:bg-[#f2eee7] cursor-pointer" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 space-y-5 overflow-y-auto p-6 text-xs">
          {/* Customer-facing live preview strip */}
          <div className="rounded-xl border border-[#e5dfd5] bg-[#faf8f4] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#7a7f84]">Live Customer View</span>
              <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${meta.badgeCls}`}>
                {meta.label}
              </span>
            </div>
            {status === 'CANCELLED' ? (
              <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">
                This order is marked as Cancelled. Customers will see the Cancelled status on their Track Order page.
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-5 gap-1 text-center">
                {ORDER_TRACKING_STEPS.map((st, idx) => (
                  <div key={st}>
                    <div className={`mx-auto mb-1 grid h-7 w-7 place-items-center rounded-full text-[11px] font-bold ${idx <= activeIdx ? 'bg-[#2e6b4f] text-white' : 'bg-[#e5dfd5] text-[#7a7f84]'}`}>
                      {idx <= activeIdx ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                    </div>
                    <span className={`text-[10px] font-semibold ${idx <= activeIdx ? 'text-[#141618]' : 'text-[#7a7f84]'}`}>
                      {getOrderStatusMeta(st).shortLabel}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Tracking details */}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="font-bold text-[#4e5358]">Current Order Status *</span>
              <select
                value={status}
                onChange={(e) => {
                  const v = e.target.value as Order['status'];
                  setStatus(v);
                  setEvStatus(v);
                }}
                className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 font-semibold outline-none focus:border-[#b8864b]"
              >
                {ORDER_STATUSES.map((st) => (
                  <option key={st} value={st}>{getOrderStatusMeta(st).label}</option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="font-bold text-[#4e5358]">Estimated Delivery Date</span>
              <div className="relative mt-1">
                <Calendar className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#7a7f84]" />
                <input
                  type="date"
                  value={estimatedDelivery}
                  onChange={(e) => setEstimatedDelivery(e.target.value)}
                  className="w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] py-2 pl-9 pr-3 outline-none focus:border-[#b8864b]"
                />
              </div>
            </label>

            <label className="block">
              <span className="font-bold text-[#4e5358]">Courier / Transporter Name</span>
              <input
                value={courierName}
                onChange={(e) => setCourierName(e.target.value)}
                placeholder="e.g. SafeExpress Freight / Own Fleet"
                className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 outline-none focus:border-[#b8864b]"
              />
            </label>

            <label className="block">
              <span className="font-bold text-[#4e5358]">Tracking / AWB Number</span>
              <input
                value={trackingNumber}
                onChange={(e) => setTrackingNumber(e.target.value.toUpperCase())}
                placeholder="e.g. SEF-DEL-908214"
                className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 font-mono uppercase outline-none focus:border-[#b8864b]"
              />
            </label>

            <label className="block">
              <span className="font-bold text-[#4e5358]">Current Location / Hub</span>
              <div className="relative mt-1">
                <MapPin className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#7a7f84]" />
                <input
                  value={trackingLocation}
                  onChange={(e) => setTrackingLocation(e.target.value)}
                  placeholder="e.g. Jaipur Transit Hub, NH-48"
                  className="w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] py-2 pl-9 pr-3 outline-none focus:border-[#b8864b]"
                />
              </div>
            </label>

            <label className="block">
              <span className="font-bold text-[#4e5358]">External Tracking Link (optional)</span>
              <div className="relative mt-1">
                <ExternalLink className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#7a7f84]" />
                <input
                  type="url"
                  value={trackingUrl}
                  onChange={(e) => setTrackingUrl(e.target.value)}
                  placeholder="https://courier.example/track/..."
                  className="w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] py-2 pl-9 pr-3 outline-none focus:border-[#b8864b]"
                />
              </div>
            </label>
          </div>

          {/* Add new milestone update */}
          <div className="rounded-xl border border-[#e2d1b6] bg-[#faf4ea] p-4 space-y-2.5">
            <h4 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#926632]">
              <Plus className="h-3.5 w-3.5" /> Add Tracking Milestone / Checkpoint
            </h4>
            <div className="grid gap-2 sm:grid-cols-2">
              <select
                value={evStatus}
                onChange={(e) => setEvStatus(e.target.value as Order['status'])}
                className="rounded-lg border border-[#e2d1b6] bg-white px-3 py-2 font-semibold outline-none"
              >
                {ORDER_STATUSES.map((st) => (
                  <option key={st} value={st}>{getOrderStatusMeta(st).label}</option>
                ))}
              </select>
              <input
                value={evLocation}
                onChange={(e) => setEvLocation(e.target.value)}
                placeholder="Checkpoint Location (e.g. Pune Yard)"
                className="rounded-lg border border-[#e2d1b6] bg-white px-3 py-2 outline-none"
              />
            </div>
            <div className="flex gap-2">
              <input
                value={evNote}
                onChange={(e) => setEvNote(e.target.value)}
                placeholder="Update note shown to customer (e.g. Loaded on flatbed MH-12-PQ-8841)"
                className="flex-1 rounded-lg border border-[#e2d1b6] bg-white px-3 py-2 outline-none"
              />
              <button
                type="button"
                onClick={addMilestone}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#926632] px-3.5 py-2 font-semibold text-white hover:bg-[#7a5428] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Add Update
              </button>
            </div>
          </div>

          {/* Tracking history timeline */}
          <div>
            <h4 className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-[#7a7f84]">
              Tracking History ({events.length})
            </h4>
            {events.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[#e5dfd5] p-4 text-center text-[#7a7f84]">
                No tracking updates added yet. Add a checkpoint above or save a new status to start the timeline.
              </p>
            ) : (
              <div className="space-y-2">
                {events.map((ev) => {
                  const em = getOrderStatusMeta(ev.status);
                  return (
                    <div key={ev.id} className="flex items-start justify-between gap-3 rounded-xl border border-[#e5dfd5] bg-white p-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${em.badgeCls}`}>{em.label}</span>
                          {ev.location && <span className="font-semibold text-[#141618]">{ev.location}</span>}
                          <span className="text-[10px] text-[#7a7f84]">{formatDateTime(ev.timestamp)}</span>
                        </div>
                        <p className="mt-1 text-[#4e5358]">{ev.note}</p>
                        {ev.updatedBy && <p className="mt-0.5 text-[10px] text-[#7a7f84]">By {ev.updatedBy}</p>}
                      </div>
                      <button
                        type="button"
                        onClick={() => removeMilestone(ev.id)}
                        title="Remove update"
                        className="rounded border border-red-200 bg-red-50 p-1.5 text-red-700 hover:bg-red-100 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <label className="flex items-center gap-2 rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2.5 cursor-pointer">
            <input type="checkbox" checked={notifyCustomer} onChange={(e) => setNotifyCustomer(e.target.checked)} className="h-4 w-4 accent-[#926632]" />
            <Send className="h-3.5 w-3.5 text-[#926632]" />
            <span className="font-medium text-[#141618]">Send real-time tracking update email to {order.customerEmail || 'customer'}</span>
          </label>

          <div className="flex justify-end gap-2 border-t border-[#e5dfd5] pt-4">
            <button type="button" onClick={onClose} className="rounded-lg border border-[#e5dfd5] px-4 py-2 font-semibold hover:bg-[#faf8f4] cursor-pointer">
              Cancel
            </button>
            <button disabled={saving} type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-[#141618] px-5 py-2 font-semibold text-white hover:bg-[#926632] disabled:opacity-50 cursor-pointer">
              <Check className="h-4 w-4" /> {saving ? 'Saving...' : 'Save Tracking & Sync Live'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
