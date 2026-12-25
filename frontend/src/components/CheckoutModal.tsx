import { useEffect, useState } from 'react';
import { X, CheckCircle2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiRequest } from '../lib/api';
import { formatMoney } from '../lib/format';
import { getEmailTemplate, renderEmailTemplate } from '../lib/emailDefaults';
import type { Order } from '../types';

interface Props {
  open: boolean;
  couponCode: string;
  discount: number;
  onClose: () => void;
  onTrack: (orderNumber: string) => void;
}

export default function CheckoutModal({ open, couponCode, discount, onClose, onTrack }: Props) {
  const { cart, settings, user, demoMode, emailSettings, sendStatusEmail, clearCart, recordDemoOrder, logActivity, toast } = useStore();
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [address, setAddress] = useState(user?.address || '');
  const [gstin, setGstin] = useState(user?.gstin || '');
  const [paymentMethod, setPaymentMethod] = useState('UPI / Card');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (open && !confirmedOrder) {
      setName(user?.name || '');
      setEmail(user?.email || '');
      setPhone(user?.phone || '');
      setAddress(user?.address || '');
      setGstin(user?.gstin || '');
    }
  }, [open, user, confirmedOrder]);

  if (!open) return null;

  const subtotal = cart.reduce((s, i) => s + i.unitPrice * i.qty, 0);
  const taxable = Math.max(0, subtotal - discount);
  const tax = Math.round((taxable * settings.taxRate) / 100);
  const shipping = subtotal === 0 ? 0 : settings.freeShippingThreshold > 0 && subtotal >= settings.freeShippingThreshold ? 0 : settings.shippingFee;
  const total = taxable + tax + shipping;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (!demoMode) {
        const order = await apiRequest<Order>('/api/orders', {
          method: 'POST',
          body: JSON.stringify({
            customerName: name,
            customerEmail: email,
            customerPhone: phone,
            shippingAddress: address,
            paymentMethod,
            couponCode: couponCode || undefined,
            notes,
            items: cart.map((i) => ({ productId: i.productId, color: i.color, addonIds: i.addonIds, qty: i.qty }))
          })
        });
        setConfirmedOrder(order);
        clearCart();
        toast(`Order ${order.orderNumber} saved to MySQL!`, 'success');
      } else {
        const orderNumber = 'ORD-2026-' + Math.floor(4100 + Math.random() * 5800);
        const now = new Date().toISOString();
        const ord: Order = {
          id: `ord-${Date.now()}`,
          orderNumber,
          userId: user?.id || null,
          customerName: name.trim(),
          customerEmail: email.trim().toLowerCase(),
          customerPhone: phone.trim(),
          customerGstin: gstin.trim().toUpperCase(),
          shippingAddress: address.trim(),
          orderSource: 'ONLINE',
          subtotal,
          discount,
          couponCode,
          tax,
          shipping,
          total,
          paymentMethod,
          paymentStatus: 'PENDING',
          status: 'CONFIRMED',
          notes: notes.trim(),
          trackingLocation: 'Order Desk',
          trackingEvents: [
            {
              id: `trk-${Date.now()}`,
              status: 'CONFIRMED',
              location: 'Online Storefront',
              note: 'Order placed online and confirmed. Preparing for fabrication.',
              timestamp: now,
              updatedBy: 'System'
            }
          ],
          createdAt: now,
          items: cart.map((i) => ({ productId: i.productId, name: i.name, color: i.color, addons: i.addonNames, unitPrice: i.unitPrice, qty: i.qty }))
        };
        recordDemoOrder(ord);
        logActivity(`Customer placed online order ${orderNumber} (${formatMoney(total, settings.currency)})`, 'orders', name.trim());
        const rendered = renderEmailTemplate(getEmailTemplate(emailSettings, 'orderPlaced'), {
          customer_name: ord.customerName,
          order_number: ord.orderNumber,
          channel: 'ONLINE',
          amount: formatMoney(ord.total, settings.currency),
          payment_status: `${ord.paymentStatus} (${ord.paymentMethod})`,
          status: 'Confirmed',
          gstin: ord.customerGstin || '—',
          company_name: settings.storeName,
          signature: emailSettings.signature
        });
        sendStatusEmail({
          toEmail: ord.customerEmail,
          subject: rendered.subject,
          body: rendered.body,
          event: 'order_placed',
          triggerKey: 'orderPlaced',
          ccAdmin: true
        });
        setConfirmedOrder(ord);
        clearCart();
        toast(`Order ${orderNumber} placed & synced live!`, 'success');
      }
    } catch (err: any) {
      toast(err.message || 'Could not place order.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const closeModal = () => {
    setConfirmedOrder(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <div className="absolute inset-0 bg-black/55 backdrop-blur-xs" onClick={closeModal} />
      <div className="relative max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-[#e5dfd5] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#e5dfd5] px-6 py-4">
          <h3 className="font-display text-2xl font-bold">Checkout & Invoice</h3>
          <button onClick={closeModal} className="grid h-9 w-9 place-items-center rounded-full border border-[#e5dfd5] cursor-pointer"><X className="h-4 w-4" /></button>
        </div>
        <div className="p-6">
          {confirmedOrder ? (
            <div className="py-4 text-center">
              <CheckCircle2 className="mx-auto mb-3 h-14 w-14 text-[#2e6b4f]" />
              <h4 className="font-display text-3xl font-bold">Order Confirmed!</h4>
              <p className="mt-1 text-sm text-[#4e5358]">Order ID: <strong>{confirmedOrder.orderNumber}</strong></p>
              <p className="mt-2 text-sm text-[#7a7f84]">Total Payable: <strong>{formatMoney(confirmedOrder.total, settings.currency)}</strong></p>
              <div className="mt-6 flex justify-center gap-3">
                <button onClick={() => { const num = confirmedOrder.orderNumber; setConfirmedOrder(null); onClose(); onTrack(num); }} className="rounded-full bg-[#141618] px-6 py-2.5 text-sm font-semibold text-white cursor-pointer">Track Order</button>
                <button onClick={closeModal} className="rounded-full border border-[#e5dfd5] px-6 py-2.5 text-sm font-semibold cursor-pointer">Done</button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div className="grid gap-3 sm:grid-cols-2">
                <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Full Name *" className="rounded-xl border border-[#e5dfd5] bg-[#faf8f4] px-3.5 py-2.5 text-sm outline-none focus:border-[#b8864b]" />
                <input required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone *" className="rounded-xl border border-[#e5dfd5] bg-[#faf8f4] px-3.5 py-2.5 text-sm outline-none focus:border-[#b8864b]" />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email Address *" className="rounded-xl border border-[#e5dfd5] bg-[#faf8f4] px-3.5 py-2.5 text-sm outline-none focus:border-[#b8864b]" />
                <input value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase())} placeholder="GSTIN (optional)" className="rounded-xl border border-[#e5dfd5] bg-[#faf8f4] px-3.5 py-2.5 text-sm font-mono uppercase outline-none focus:border-[#b8864b]" />
              </div>
              <textarea required value={address} onChange={(e) => setAddress(e.target.value)} rows={3} placeholder="Delivery & Crane Access Address *" className="w-full rounded-xl border border-[#e5dfd5] bg-[#faf8f4] px-3.5 py-2.5 text-sm outline-none focus:border-[#b8864b]" />
              <div className="grid gap-3 sm:grid-cols-2">
                <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="rounded-xl border border-[#e5dfd5] bg-[#faf8f4] px-3.5 py-2.5 text-sm outline-none">
                  <option>UPI / Card</option>
                  <option>Bank Transfer / NEFT</option>
                  <option>Corporate Invoice (50% Advance)</option>
                </select>
                <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Installation notes" className="rounded-xl border border-[#e5dfd5] bg-[#faf8f4] px-3.5 py-2.5 text-sm outline-none" />
              </div>
              <div className="rounded-2xl border border-[#e5dfd5] bg-[#faf8f4] p-4 text-xs space-y-1.5">
                <div className="flex justify-between"><span>Subtotal</span><span>{formatMoney(subtotal, settings.currency)}</span></div>
                {discount > 0 && <div className="flex justify-between text-[#2e6b4f] font-semibold"><span>Coupon ({couponCode})</span><span>−{formatMoney(discount, settings.currency)}</span></div>}
                <div className="flex justify-between"><span>GST ({settings.taxRate}%)</span><span>{formatMoney(tax, settings.currency)}</span></div>
                <div className="flex justify-between"><span>Delivery</span><span>{shipping === 0 ? 'Free' : formatMoney(shipping, settings.currency)}</span></div>
                <div className="flex justify-between border-t border-[#e5dfd5] pt-2 text-base font-bold"><span>Total Due</span><span>{formatMoney(total, settings.currency)}</span></div>
              </div>
              <button disabled={submitting} type="submit" className="w-full rounded-full bg-[#b8864b] py-3 text-sm font-semibold text-white hover:bg-[#926632] disabled:opacity-50 cursor-pointer">
                {submitting ? 'Placing Order...' : 'Place Order'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
