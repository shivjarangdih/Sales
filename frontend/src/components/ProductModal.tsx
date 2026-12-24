import { useState } from 'react';
import { X, Heart, Check } from 'lucide-react';
import type { Product } from '../types';
import { useStore } from '../context/StoreContext';
import { formatMoney, getEffectivePrice } from '../lib/format';

interface Props {
  product: Product | null;
  onClose: () => void;
  onAdded: () => void;
}

export default function ProductModal({ product, onClose, onAdded }: Props) {
  const { categories, settings, wishlist, toggleWishlist, addToCart, reviews } = useStore();
  const [color, setColor] = useState(product?.colors?.[0]?.name || 'Standard');
  const [addonIds, setAddonIds] = useState<string[]>([]);

  if (!product) return null;

  const pricing = getEffectivePrice(product, categories, settings);
  const addonSum = (product.addons || []).reduce((s, a) => (addonIds.includes(a.id) ? s + a.price : s), 0);
  const totalUnit = pricing.finalPrice + addonSum;
  const prodReviews = reviews.filter((r) => r.productId === product.id && r.status === 'APPROVED');
  const isWish = wishlist.includes(product.id);

  const toggleAddon = (id: string) => {
    setAddonIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <div className="absolute inset-0 bg-black/55 backdrop-blur-xs" onClick={onClose} />
      <div className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-[#e5dfd5] bg-white shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#e5dfd5] bg-white px-6 py-4">
          <h3 className="font-display text-2xl font-bold">{product.name}</h3>
          <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full border border-[#e5dfd5] hover:border-[#141618]"><X className="h-4 w-4" /></button>
        </div>
        <div className="grid gap-7 p-6 md:grid-cols-2">
          <div>
            <img src={product.image} alt={product.name} className="aspect-[4/3] w-full rounded-2xl object-cover border border-[#e5dfd5]" />
            <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl border border-[#e5dfd5] bg-[#faf8f4] p-2.5"><span className="block text-[10px] uppercase tracking-wider text-[#7a7f84]">Dimensions</span><strong>{product.dimensions}</strong></div>
              <div className="rounded-xl border border-[#e5dfd5] bg-[#faf8f4] p-2.5"><span className="block text-[10px] uppercase tracking-wider text-[#7a7f84]">Material</span><strong>{product.material}</strong></div>
              <div className="rounded-xl border border-[#e5dfd5] bg-[#faf8f4] p-2.5"><span className="block text-[10px] uppercase tracking-wider text-[#7a7f84]">Lead Time</span><strong>{product.leadTime}</strong></div>
              <div className="rounded-xl border border-[#e5dfd5] bg-[#faf8f4] p-2.5"><span className="block text-[10px] uppercase tracking-wider text-[#7a7f84]">Warranty</span><strong>{product.warranty}</strong></div>
            </div>
            <p className="mt-4 text-sm text-[#4e5358]">{product.description}</p>
            <ul className="mt-3 space-y-1.5 text-xs text-[#4e5358]">
              {(product.highlights || []).map((h) => (
                <li key={h} className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-[#2e6b4f]" /> {h}</li>
              ))}
            </ul>
            {product.vendor && (
              <p className="mt-4 text-xs text-[#7a7f84]">Fabricated by <strong>{product.vendor.name}</strong> ({product.vendor.city}) • SKU: {product.sku}</p>
            )}
          </div>

          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-[#926632]">★ {product.rating.toFixed(1)} • {product.size}</div>
            <div className="mt-2 flex items-baseline gap-3">
              <span className="text-3xl font-bold">{formatMoney(totalUnit, settings.currency)}</span>
              {pricing.mrp > pricing.finalPrice && (
                <span className="text-sm text-[#7a7f84] line-through">{formatMoney(pricing.mrp + addonSum, settings.currency)}</span>
              )}
            </div>

            {product.colors?.length > 0 && (
              <div className="mt-5">
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[#4e5358]">Exterior Finish</p>
                <div className="flex flex-wrap gap-2">
                  {product.colors.map((c) => (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => setColor(c.name)}
                      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs transition cursor-pointer ${
                        color === c.name ? 'border-[#141618] bg-[#f5ecdf] font-semibold' : 'border-[#e5dfd5] bg-[#faf8f4]'
                      }`}
                    >
                      <span className="h-3.5 w-3.5 rounded-full border border-white shadow-sm" style={{ background: c.hex }} />
                      {c.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {product.addons?.length > 0 && (
              <div className="mt-5">
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[#4e5358]">Optional Upgrades</p>
                <div className="space-y-2">
                  {product.addons.map((a) => (
                    <label key={a.id} className="flex cursor-pointer items-center justify-between rounded-xl border border-[#e5dfd5] px-3.5 py-2.5 text-xs hover:border-[#b8864b]">
                      <span className="flex items-center gap-2">
                        <input type="checkbox" checked={addonIds.includes(a.id)} onChange={() => toggleAddon(a.id)} />
                        {a.name}
                      </span>
                      <strong>+{formatMoney(a.price, settings.currency)}</strong>
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-6 flex gap-2.5">
              <button
                disabled={product.stock <= 0}
                onClick={() => {
                  addToCart(product, color, addonIds, 1);
                  onClose();
                  onAdded();
                }}
                className="flex-1 rounded-full bg-[#b8864b] py-3 text-sm font-semibold text-white hover:bg-[#926632] disabled:opacity-50 transition cursor-pointer"
              >
                {product.stock <= 0 ? 'Out of Stock' : `Add to Cart — ${formatMoney(totalUnit, settings.currency)}`}
              </button>
              <button
                onClick={() => toggleWishlist(product.id)}
                className={`grid h-12 w-12 place-items-center rounded-full border cursor-pointer ${isWish ? 'border-red-300 bg-red-50 text-red-600' : 'border-[#e5dfd5]'}`}
                aria-label="Toggle wishlist"
              >
                <Heart className={`h-5 w-5 ${isWish ? 'fill-current' : ''}`} />
              </button>
            </div>

            {prodReviews.length > 0 && (
              <div className="mt-6 border-t border-[#e5dfd5] pt-4 space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-[#4e5358]">Client Reviews</p>
                {prodReviews.slice(0, 2).map((r) => (
                  <div key={r.id} className="rounded-xl bg-[#faf8f4] p-3 text-xs">
                    <span className="text-amber-500">{'★'.repeat(r.rating)}</span> <strong className="ml-1">{r.author}</strong>
                    <p className="mt-1 text-[#4e5358]">{r.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
