import { useState } from 'react';
import { X, Minus, Plus, Trash2, Tag } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatMoney } from '../lib/format';
import { apiRequest } from '../lib/api';

interface Props {
  open: boolean;
  onClose: () => void;
  onCheckout: (couponCode: string, discount: number) => void;
  initialCoupon?: string;
}

export default function CartDrawer({ open, onClose, onCheckout, initialCoupon = '' }: Props) {
  const { cart, settings, coupons, demoMode, updateCartQty, removeFromCart, toast, products } = useStore();
  const [couponInput, setCouponInput] = useState(initialCoupon);
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount: number } | null>(null);

  if (!open) return null;

  const subtotal = cart.reduce((s, i) => s + i.unitPrice * i.qty, 0);
  const discount = appliedCoupon ? Math.min(appliedCoupon.discount, subtotal) : 0;
  const taxable = Math.max(0, subtotal - discount);
  const tax = Math.round((taxable * settings.taxRate) / 100);
  const shipping = subtotal === 0 ? 0 : settings.freeShippingThreshold > 0 && subtotal >= settings.freeShippingThreshold ? 0 : settings.shippingFee;
  const total = taxable + tax + shipping;
  const remain = Math.max(0, settings.freeShippingThreshold - subtotal);
  const progress = settings.freeShippingThreshold > 0 ? Math.min(100, Math.round((subtotal / settings.freeShippingThreshold) * 100)) : 100;

  const applyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      setAppliedCoupon(null);
      return;
    }
    if (!demoMode) {
      try {
        const res = await apiRequest<{ valid: boolean; code?: string; discount?: number; error?: string }>('/api/coupons/validate', {
          method: 'POST',
          body: JSON.stringify({ code, items: cart.map((i) => ({ productId: i.productId, qty: i.qty, unitPrice: i.unitPrice })) })
        });
        if (!res.valid) {
          toast(res.error || 'Invalid coupon', 'error');
          return;
        }
        setAppliedCoupon({ code: res.code!, discount: res.discount! });
        toast(`Coupon ${res.code} applied!`, 'success');
      } catch (err: any) {
        toast(err.message, 'error');
      }
      return;
    }
    const c = coupons.find((x) => x.code.toUpperCase() === code && x.active);
    if (!c) {
      toast('Invalid or inactive coupon code.', 'error');
      return;
    }
    const eligible = cart.reduce((s, item) => {
      const p = products.find((x) => x.id === item.productId);
      if (c.categoryScope === 'all' || p?.categoryId === c.categoryScope) return s + item.unitPrice * item.qty;
      return s;
    }, 0);
    if (eligible < c.minOrder) {
      toast(`Minimum order of ${formatMoney(c.minOrder, settings.currency)} required.`, 'error');
      return;
    }
    let d = c.type === 'PERCENT' ? Math.round((eligible * c.value) / 100) : c.value;
    if (c.maxDiscount > 0) d = Math.min(d, c.maxDiscount);
    setAppliedCoupon({ code: c.code, discount: Math.min(d, eligible) });
    toast(`Coupon ${c.code} applied!`, 'success');
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-xs" onClick={onClose} />
      <aside className="relative flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#e5dfd5] px-5 py-4">
          <h3 className="font-display text-2xl font-semibold">Your Cart ({cart.reduce((s, i) => s + i.qty, 0)})</h3>
          <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full border border-[#e5dfd5] hover:border-[#141618]" aria-label="Close cart">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {cart.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#e5dfd5] p-8 text-center text-[#7a7f84]">
              <p className="font-semibold text-[#141618]">Your cart is empty</p>
              <p className="mt-1 text-sm">Browse home, mall, or office containers to start your order.</p>
            </div>
          ) : (
            <>
              {settings.freeShippingThreshold > 0 && (
                <div className="mb-4 rounded-xl bg-[#f5ecdf] px-3.5 py-2.5 text-xs">
                  {remain > 0
                    ? <>Add <strong>{formatMoney(remain, settings.currency)}</strong> more for <strong>Free Crane Delivery</strong>.</>
                    : <>🎉 You unlocked <strong>Free Crane Delivery</strong>!</>}
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#e0d4c0]">
                    <div className="h-full rounded-full bg-[#2e6b4f]" style={{ width: `${progress}%` }} />
                  </div>
                </div>
              )}
              <div className="divide-y divide-[#efeae1]">
                {cart.map((item) => (
                  <div key={item.key} className="flex gap-3.5 py-3.5">
                    <img src={item.image} alt={item.name} className="h-16 w-20 shrink-0 rounded-lg object-cover border border-[#e5dfd5]" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold">{item.name}</p>
                      <p className="text-xs text-[#7a7f84]">Finish: {item.color}</p>
                      {item.addonNames.length > 0 && (
                        <p className="text-xs text-[#2e6b4f]">+ {item.addonNames.join(', ')}</p>
                      )}
                      <p className="mt-1 text-sm font-bold">{formatMoney(item.unitPrice, settings.currency)}</p>
                      <div className="mt-2 flex items-center gap-2">
                        <button onClick={() => updateCartQty(item.key, -1)} className="grid h-7 w-7 place-items-center rounded border border-[#e5dfd5] hover:bg-[#f2eee7]"><Minus className="h-3 w-3" /></button>
                        <span className="min-w-5 text-center text-sm font-semibold">{item.qty}</span>
                        <button onClick={() => updateCartQty(item.key, 1)} className="grid h-7 w-7 place-items-center rounded border border-[#e5dfd5] hover:bg-[#f2eee7]"><Plus className="h-3 w-3" /></button>
                        <button onClick={() => removeFromCart(item.key)} className="ml-auto text-xs text-[#b9382c] hover:underline inline-flex items-center gap-1"><Trash2 className="h-3.5 w-3.5" /> Remove</button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {cart.length > 0 && (
          <div className="border-t border-[#e5dfd5] bg-[#faf8f4] px-5 py-4">
            <form onSubmit={applyCoupon} className="mb-3 flex gap-2">
              <div className="relative flex-1">
                <Tag className="absolute left-3 top-2.5 h-4 w-4 text-[#7a7f84]" />
                <input
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="WELCOME10"
                  className="h-9 w-full rounded-lg border border-[#e5dfd5] bg-white pl-9 pr-3 text-xs font-semibold uppercase outline-none focus:border-[#b8864b]"
                />
              </div>
              <button type="submit" className="rounded-lg border border-[#141618] px-3.5 text-xs font-semibold hover:bg-[#141618] hover:text-white transition">Apply</button>
            </form>
            <div className="space-y-1.5 text-xs text-[#4e5358]">
              <div className="flex justify-between"><span>Subtotal</span><span>{formatMoney(subtotal, settings.currency)}</span></div>
              {discount > 0 && (
                <div className="flex justify-between font-semibold text-[#2e6b4f]">
                  <span>Coupon ({appliedCoupon?.code})</span><span>−{formatMoney(discount, settings.currency)}</span>
                </div>
              )}
              <div className="flex justify-between"><span>GST / Tax ({settings.taxRate}%)</span><span>{formatMoney(tax, settings.currency)}</span></div>
              <div className="flex justify-between"><span>Delivery</span><span>{shipping === 0 ? 'Free' : formatMoney(shipping, settings.currency)}</span></div>
              <div className="flex justify-between border-t border-[#e5dfd5] pt-2 text-base font-bold text-[#141618]">
                <span>Total</span><span>{formatMoney(total, settings.currency)}</span>
              </div>
            </div>
            <button
              onClick={() => onCheckout(appliedCoupon?.code || '', discount)}
              className="mt-3.5 w-full rounded-full bg-[#b8864b] py-2.5 text-sm font-semibold text-white hover:bg-[#926632] transition cursor-pointer"
            >
              Proceed to Checkout
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
