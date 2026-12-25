import { useMemo, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { formatMoney } from '../lib/format';
import type { Order, OrderSource, Product, StoreSetting, User } from '../types';

export const ORDER_SOURCES: Array<{ value: OrderSource; label: string }> = [
  { value: 'OFFLINE_STORE', label: 'Offline / Showroom Walk-in' },
  { value: 'PHONE_CALL', label: 'Phone Call Order' },
  { value: 'WHATSAPP', label: 'WhatsApp / Chat' },
  { value: 'REFERRAL', label: 'Dealer / Referral' },
  { value: 'ONLINE', label: 'Website / Online' },
  { value: 'OTHER', label: 'Other Medium' }
];

interface LineItem {
  productId: string;
  color: string;
  unitPrice: number;
  qty: number;
}

export default function OfflineOrderModal({
  open,
  initialOrder,
  products,
  customers,
  settings,
  onClose,
  onCreate
}: {
  open: boolean;
  initialOrder?: Order | null;
  products: Product[];
  customers: User[];
  settings: StoreSetting;
  onClose: () => void;
  onCreate: (payload: {
    id?: string;
    userId: string | null;
    saveCustomer: boolean;
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    customerGstin: string;
    customerCity: string;
    shippingAddress: string;
    orderSource: OrderSource;
    paymentMethod: string;
    paymentStatus: Order['paymentStatus'];
    status: Order['status'];
    discount: number;
    shipping: number;
    taxRate: number;
    couponCode: string;
    notes: string;
    items: Array<{ productId: string; name: string; color: string; unitPrice: number; qty: number }>;
    subtotal: number;
    tax: number;
    total: number;
  }) => Promise<void>;
}) {
  const defaultProd = products[0];
  const [customerMode, setCustomerMode] = useState<'existing' | 'new'>(initialOrder?.userId ? 'existing' : 'new');
  const [selectedUserId, setSelectedUserId] = useState(initialOrder?.userId || '');
  const [saveCustomer, setSaveCustomer] = useState(!initialOrder);
  const [customerName, setCustomerName] = useState(initialOrder?.customerName || '');
  const [customerEmail, setCustomerEmail] = useState(initialOrder?.customerEmail || '');
  const [customerPhone, setCustomerPhone] = useState(initialOrder?.customerPhone || '');
  const [customerGstin, setCustomerGstin] = useState(initialOrder?.customerGstin || '');
  const [customerCity, setCustomerCity] = useState('');
  const [shippingAddress, setShippingAddress] = useState(initialOrder?.shippingAddress || '');
  const [orderSource, setOrderSource] = useState<OrderSource>(initialOrder?.orderSource || 'OFFLINE_STORE');
  const [paymentMethod, setPaymentMethod] = useState(initialOrder?.paymentMethod || 'Cash');
  const [paymentStatus, setPaymentStatus] = useState<Order['paymentStatus']>(initialOrder?.paymentStatus || 'PAID');
  const [status, setStatus] = useState<Order['status']>(initialOrder?.status || 'CONFIRMED');
  const [discount, setDiscount] = useState(initialOrder?.discount || 0);
  const [shipping, setShipping] = useState(initialOrder?.shipping || 0);
  const [taxRate, setTaxRate] = useState(
    initialOrder && initialOrder.subtotal > initialOrder.discount
      ? Math.round((initialOrder.tax / Math.max(1, initialOrder.subtotal - initialOrder.discount)) * 100)
      : Number(settings.taxRate ?? 18)
  );
  const [couponCode, setCouponCode] = useState(initialOrder?.couponCode || '');
  const [notes, setNotes] = useState(initialOrder?.notes || '');
  const [busy, setBusy] = useState(false);

  const [lines, setLines] = useState<LineItem[]>(() =>
    initialOrder?.items?.length
      ? initialOrder.items.map((it) => ({ productId: it.productId, color: it.color || 'Standard', unitPrice: it.unitPrice, qty: it.qty }))
      : defaultProd
        ? [{ productId: defaultProd.id, color: defaultProd.colors?.[0]?.name || 'Standard', unitPrice: defaultProd.price, qty: 1 }]
        : []
  );

  const subtotal = useMemo(
    () => lines.reduce((sum, l) => sum + Math.max(0, Number(l.unitPrice || 0)) * Math.max(1, Number(l.qty || 1)), 0),
    [lines]
  );
  const cleanDiscount = Math.min(subtotal, Math.max(0, Number(discount || 0)));
  const taxable = Math.max(0, subtotal - cleanDiscount);
  const tax = Math.round((taxable * Math.max(0, Number(taxRate || 0))) / 100);
  const total = taxable + tax + Math.max(0, Number(shipping || 0));

  if (!open) return null;

  const pickCustomer = (id: string) => {
    setSelectedUserId(id);
    const c = customers.find((u) => u.id === id);
    if (c) {
      setCustomerName(c.companyName ? `${c.companyName} (${c.name})` : c.name);
      setCustomerEmail(c.email);
      setCustomerPhone(c.phone || '');
      setCustomerGstin((c.gstin || '').toUpperCase());
      setCustomerCity(c.city || '');
      const fullAddr = [c.address, c.city, c.stateName, c.pincode].filter(Boolean).join(', ');
      setShippingAddress(fullAddr || c.address || c.city || '');
    }
  };

  const addLine = () => {
    const p = products[0];
    if (!p) return;
    setLines((prev) => [...prev, { productId: p.id, color: p.colors?.[0]?.name || 'Standard', unitPrice: p.price, qty: 1 }]);
  };

  const updateLine = (idx: number, patch: Partial<LineItem>) => {
    setLines((prev) =>
      prev.map((l, i) => {
        if (i !== idx) return l;
        if (patch.productId && patch.productId !== l.productId) {
          const p = products.find((x) => x.id === patch.productId);
          return {
            ...l,
            productId: patch.productId,
            color: p?.colors?.[0]?.name || 'Standard',
            unitPrice: p?.price ?? l.unitPrice
          };
        }
        return { ...l, ...patch };
      })
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !customerPhone.trim() || !shippingAddress.trim() || lines.length === 0) return;
    setBusy(true);
    try {
      const items = lines.map((l) => {
        const p = products.find((x) => x.id === l.productId);
        return {
          productId: l.productId,
          name: p?.name || 'Container Unit',
          color: l.color || 'Standard',
          unitPrice: Math.max(0, Number(l.unitPrice || 0)),
          qty: Math.max(1, Math.floor(Number(l.qty || 1)))
        };
      });
      await onCreate({
        id: initialOrder?.id,
        userId: customerMode === 'existing' ? (selectedUserId || null) : null,
        saveCustomer: !initialOrder && customerMode === 'new' && saveCustomer,
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        customerPhone: customerPhone.trim(),
        customerGstin: customerGstin.trim().toUpperCase(),
        customerCity: customerCity.trim(),
        shippingAddress: shippingAddress.trim(),
        orderSource,
        paymentMethod,
        paymentStatus,
        status,
        discount: cleanDiscount,
        shipping: Math.max(0, Number(shipping || 0)),
        taxRate: Math.max(0, Number(taxRate || 0)),
        couponCode: couponCode.trim().toUpperCase(),
        notes: notes.trim(),
        items,
        subtotal,
        tax,
        total
      });
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4">
      <form onSubmit={handleSubmit} className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl space-y-4 text-xs">
        <div className="flex items-center justify-between border-b border-[#e5dfd5] pb-3">
          <div>
            <h3 className="font-display text-2xl font-bold">{initialOrder ? `Edit Order (${initialOrder.orderNumber})` : 'Add Offline / Manual Order'}</h3>
            <p className="text-[#7a7f84]">{initialOrder ? 'Modify customer details, GSTIN, channel, items, payment or status.' : 'Log orders received at showroom, phone call, WhatsApp, referral, or other channels.'}</p>
          </div>
          <button type="button" onClick={onClose} className="grid h-8 w-8 place-items-center rounded-full border border-[#e5dfd5] cursor-pointer"><X className="h-4 w-4" /></button>
        </div>

        {/* Order Source & Status */}
        <div className="grid gap-3 sm:grid-cols-4">
          <label className="block sm:col-span-2">
            <span className="font-bold text-[#7a7f84]">Order Source / Medium *</span>
            <select value={orderSource} onChange={(e) => setOrderSource(e.target.value as OrderSource)} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 font-semibold">
              {ORDER_SOURCES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="font-bold text-[#7a7f84]">Order Status</span>
            <select value={status} onChange={(e) => setStatus(e.target.value as Order['status'])} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2">
              {['PENDING', 'CONFIRMED', 'MANUFACTURING', 'SHIPPED', 'DELIVERED', 'CANCELLED'].map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="font-bold text-[#7a7f84]">Payment Status</span>
            <select value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value as Order['paymentStatus'])} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2">
              {['PENDING', 'PARTIAL', 'PAID', 'REFUNDED'].map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
        </div>

        {/* Customer Section */}
        <div className="rounded-xl border border-[#e5dfd5] bg-[#faf8f4] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold">Customer Details</span>
            <div className="flex gap-1.5">
              <button type="button" onClick={() => setCustomerMode('new')} className={`rounded-full px-3 py-1 font-semibold cursor-pointer ${customerMode === 'new' ? 'bg-[#141618] text-white' : 'border border-[#e5dfd5] bg-white'}`}>Walk-in / Offline Customer</button>
              <button type="button" onClick={() => setCustomerMode('existing')} className={`rounded-full px-3 py-1 font-semibold cursor-pointer ${customerMode === 'existing' ? 'bg-[#141618] text-white' : 'border border-[#e5dfd5] bg-white'}`}>Select Existing Customer</button>
            </div>
          </div>

          {customerMode === 'existing' && (
            <select required value={selectedUserId} onChange={(e) => pickCustomer(e.target.value)} className="w-full rounded-lg border border-[#e5dfd5] bg-white px-3 py-2">
              <option value="">Choose a saved customer...</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.name} — {c.phone || c.email} ({c.city || '—'})</option>)}
            </select>
          )}

          <div className="grid gap-2.5 sm:grid-cols-2">
            <input required placeholder="Customer Full Name *" value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="rounded-lg border border-[#e5dfd5] bg-white px-3 py-2" />
            <input required placeholder="Phone Number *" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} className="rounded-lg border border-[#e5dfd5] bg-white px-3 py-2" />
            <input type="email" placeholder="Email (optional for offline)" value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} className="rounded-lg border border-[#e5dfd5] bg-white px-3 py-2" />
            <input placeholder="Customer GSTIN (optional)" value={customerGstin} onChange={(e) => setCustomerGstin(e.target.value.toUpperCase())} className="rounded-lg border border-[#e5dfd5] bg-white px-3 py-2 font-mono uppercase" />
            <input placeholder="City" value={customerCity} onChange={(e) => setCustomerCity(e.target.value)} className="rounded-lg border border-[#e5dfd5] bg-white px-3 py-2 sm:col-span-2" />
          </div>
          <input required placeholder="Delivery / Site Address *" value={shippingAddress} onChange={(e) => setShippingAddress(e.target.value)} className="w-full rounded-lg border border-[#e5dfd5] bg-white px-3 py-2" />

          {customerMode === 'new' && (
            <label className="inline-flex items-center gap-2 font-medium text-[#4e5358]">
              <input type="checkbox" checked={saveCustomer} onChange={(e) => setSaveCustomer(e.target.checked)} />
              Also save this walk-in customer into the Customers List
            </label>
          )}
        </div>

        {/* Order Line Items */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-bold">Products / Containers</span>
            <button type="button" onClick={addLine} className="inline-flex items-center gap-1 rounded-lg border border-[#e5dfd5] px-2.5 py-1 font-semibold hover:bg-[#faf8f4] cursor-pointer"><Plus className="h-3.5 w-3.5" /> Add Item</button>
          </div>
          {lines.map((line, idx) => (
            <div key={idx} className="grid gap-2 rounded-xl border border-[#e5dfd5] p-2.5 sm:grid-cols-12 items-center">
              <select value={line.productId} onChange={(e) => updateLine(idx, { productId: e.target.value })} className="sm:col-span-5 rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-2.5 py-1.5">
                {products.map((p) => <option key={p.id} value={p.id}>{p.name} (Stock: {p.stock})</option>)}
              </select>
              <input placeholder="Finish / Color" value={line.color} onChange={(e) => updateLine(idx, { color: e.target.value })} className="sm:col-span-2 rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-2.5 py-1.5" />
              <input type="number" min={0} placeholder="Unit Price" value={line.unitPrice} onChange={(e) => updateLine(idx, { unitPrice: Number(e.target.value) })} className="sm:col-span-2 rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-2.5 py-1.5 font-semibold" />
              <input type="number" min={1} placeholder="Qty" value={line.qty} onChange={(e) => updateLine(idx, { qty: Number(e.target.value) })} className="sm:col-span-2 rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-2.5 py-1.5 font-bold" />
              <button type="button" disabled={lines.length === 1} onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))} className="sm:col-span-1 grid h-8 w-8 place-items-center rounded border border-red-200 bg-red-50 text-red-700 disabled:opacity-40 cursor-pointer"><Trash2 className="h-3.5 w-3.5" /></button>
            </div>
          ))}
        </div>

        {/* Payment & Totals */}
        <div className="grid gap-3 sm:grid-cols-4">
          <label className="block">
            <span className="font-bold text-[#7a7f84]">Payment Method</span>
            <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2">
              {['Cash', 'UPI', 'Bank Transfer / NEFT', 'Card', 'Cheque', 'COD', 'Part Payment'].map((m) => <option key={m}>{m}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="font-bold text-[#7a7f84]">Discount ({settings.currency})</span>
            <input type="number" min={0} value={discount} onChange={(e) => setDiscount(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
          </label>
          <label className="block">
            <span className="font-bold text-[#7a7f84]">Shipping ({settings.currency})</span>
            <input type="number" min={0} value={shipping} onChange={(e) => setShipping(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
          </label>
          <label className="block">
            <span className="font-bold text-[#7a7f84]">GST / Tax %</span>
            <input type="number" min={0} max={50} value={taxRate} onChange={(e) => setTaxRate(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 items-start">
          <div className="space-y-2">
            <input placeholder="Coupon / Ref Code (optional)" value={couponCode} onChange={(e) => setCouponCode(e.target.value)} className="w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 uppercase" />
            <textarea rows={2} placeholder="Order notes, delivery slot, telecaller remarks..." value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
          </div>
          <div className="rounded-xl border border-[#e5dfd5] bg-[#faf8f4] p-3.5 space-y-1">
            <div className="flex justify-between"><span>Subtotal</span><span>{formatMoney(subtotal, settings.currency)}</span></div>
            <div className="flex justify-between"><span>Discount</span><span>−{formatMoney(cleanDiscount, settings.currency)}</span></div>
            <div className="flex justify-between"><span>Tax ({taxRate}%)</span><span>{formatMoney(tax, settings.currency)}</span></div>
            <div className="flex justify-between"><span>Shipping</span><span>{formatMoney(shipping, settings.currency)}</span></div>
            <div className="flex justify-between border-t border-[#141618] pt-1.5 text-sm font-bold"><span>Grand Total</span><span>{formatMoney(total, settings.currency)}</span></div>
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-[#e5dfd5] pt-3">
          <button type="button" onClick={onClose} className="rounded-lg border border-[#e5dfd5] px-4 py-2 font-semibold cursor-pointer">Cancel</button>
          <button disabled={busy} type="submit" className="rounded-lg bg-[#b8864b] px-5 py-2 font-semibold text-white hover:bg-[#926632] disabled:opacity-50 cursor-pointer">
            {busy ? 'Saving...' : initialOrder ? 'Save Order Changes' : 'Create Order'}
          </button>
        </div>
      </form>
    </div>
  );
}
