import { useMemo, useState } from 'react';
import { Plus, Printer, Save, Trash2, X } from 'lucide-react';
import { ALL_DOC_TYPES, computeDocTotals, DOC_TYPE_META, generateDocNumber } from '../lib/invoiceDefaults';
import { formatDate, formatMoney } from '../lib/format';
import type { BillingDocItem, BillingDocument, CurrencyCode, InvoiceDocType, InvoiceTemplate } from '../types';

export default function DocumentModal({
  doc,
  template,
  currency,
  onClose,
  onSave
}: {
  doc: BillingDocument;
  template: InvoiceTemplate;
  currency: CurrencyCode;
  onClose: () => void;
  onSave: (saved: BillingDocument) => Promise<void>;
}) {
  const [draft, setDraft] = useState<BillingDocument>(doc);
  const [mode, setMode] = useState<'edit' | 'preview'>('preview');
  const [saving, setSaving] = useState(false);

  const totals = useMemo(
    () => computeDocTotals(draft.items, draft.discount, draft.shipping),
    [draft.items, draft.discount, draft.shipping]
  );

  const meta = DOC_TYPE_META[draft.docType];
  const isEway = draft.docType === 'EWAY_BILL' || draft.docType === 'DELIVERY_CHALLAN';

  const switchType = (nextType: InvoiceDocType) => {
    setDraft((prev) => ({
      ...prev,
      docType: nextType,
      docNumber: generateDocNumber(nextType),
      ewayBillNo: nextType === 'EWAY_BILL' && !prev.ewayBillNo
        ? `EWB-${Math.floor(100000000000 + Math.random() * 899999999999)}`
        : prev.ewayBillNo
    }));
  };

  const updateItem = (idx: number, patch: Partial<BillingDocItem>) => {
    setDraft((prev) => ({
      ...prev,
      items: prev.items.map((it, i) => (i === idx ? { ...it, ...patch } : it))
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave({
        ...draft,
        subtotal: totals.subtotal,
        discount: totals.discount,
        tax: totals.tax,
        total: totals.total
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-3 sm:p-5">
      <div className="max-h-[94vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
        {/* Top Bar (hidden on print) */}
        <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 border-b border-[#e5dfd5] bg-white px-5 py-3 no-print">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={draft.docType}
              onChange={(e) => switchType(e.target.value as InvoiceDocType)}
              className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-1.5 text-xs font-bold"
            >
              {ALL_DOC_TYPES.map((t) => <option key={t} value={t}>{DOC_TYPE_META[t].label}</option>)}
            </select>
            <div className="flex rounded-lg border border-[#e5dfd5] p-0.5 text-xs font-semibold">
              <button type="button" onClick={() => setMode('preview')} className={`rounded-md px-3 py-1 cursor-pointer ${mode === 'preview' ? 'bg-[#141618] text-white' : ''}`}>Preview / Print</button>
              <button type="button" onClick={() => setMode('edit')} className={`rounded-md px-3 py-1 cursor-pointer ${mode === 'edit' ? 'bg-[#141618] text-white' : ''}`}>Edit Details / E-Way</button>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button disabled={saving} onClick={handleSave} className="inline-flex items-center gap-1 rounded-lg bg-[#b8864b] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#926632] cursor-pointer">
              <Save className="h-3.5 w-3.5" /> {saving ? 'Saving...' : 'Save Document'}
            </button>
            <button onClick={() => { setMode('preview'); setTimeout(() => window.print(), 80); }} className="inline-flex items-center gap-1 rounded-lg bg-[#141618] px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer">
              <Printer className="h-3.5 w-3.5" /> Print / PDF
            </button>
            <button onClick={onClose} className="grid h-8 w-8 place-items-center rounded-full border border-[#e5dfd5] cursor-pointer"><X className="h-4 w-4" /></button>
          </div>
        </div>

        {/* Edit Form */}
        {mode === 'edit' && (
          <div className="p-6 space-y-4 text-xs no-print">
            <div className="grid gap-3 sm:grid-cols-4">
              <label className="block"><span className="font-bold text-[#7a7f84]">Document Number</span><input value={draft.docNumber} onChange={(e) => setDraft({ ...draft, docNumber: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 font-mono font-bold" /></label>
              <label className="block"><span className="font-bold text-[#7a7f84]">Document Date</span><input type="date" value={draft.docDate} onChange={(e) => setDraft({ ...draft, docDate: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
              <label className="block"><span className="font-bold text-[#7a7f84]">GST Mode</span><select value={draft.taxMode} onChange={(e) => setDraft({ ...draft, taxMode: e.target.value as 'INTRA' | 'INTER' })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 font-semibold"><option value="INTRA">CGST + SGST (Intra-State)</option><option value="INTER">IGST (Inter-State)</option></select></label>
              <label className="block"><span className="font-bold text-[#7a7f84]">Status</span><select value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value as BillingDocument['status'] })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2"><option value="DRAFT">DRAFT</option><option value="ISSUED">ISSUED</option><option value="PAID">PAID</option><option value="CANCELLED">CANCELLED</option></select></label>
            </div>

            <div className="grid gap-3 sm:grid-cols-3 rounded-xl border border-[#e5dfd5] bg-[#faf8f4] p-4">
              <label className="block"><span className="font-bold text-[#7a7f84]">Customer Name</span><input value={draft.customerName} onChange={(e) => setDraft({ ...draft, customerName: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-white px-3 py-2" /></label>
              <label className="block"><span className="font-bold text-[#7a7f84]">Customer GSTIN</span><input placeholder="e.g. 27AABCA9876K1Z2" value={draft.customerGstin} onChange={(e) => setDraft({ ...draft, customerGstin: e.target.value.toUpperCase() })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-white px-3 py-2 font-mono uppercase" /></label>
              <label className="block"><span className="font-bold text-[#7a7f84]">Place of Supply</span><input placeholder="State (Code)" value={draft.placeOfSupply} onChange={(e) => setDraft({ ...draft, placeOfSupply: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-white px-3 py-2" /></label>
              <label className="block"><span className="font-bold text-[#7a7f84]">Phone</span><input value={draft.customerPhone} onChange={(e) => setDraft({ ...draft, customerPhone: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-white px-3 py-2" /></label>
              <label className="block sm:col-span-2"><span className="font-bold text-[#7a7f84]">Customer Address</span><input value={draft.customerAddress} onChange={(e) => setDraft({ ...draft, customerAddress: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-white px-3 py-2" /></label>
            </div>

            {/* E-Way Bill / Transport Details */}
            <div className="grid gap-3 sm:grid-cols-3 rounded-xl border border-indigo-100 bg-indigo-50/40 p-4">
              <div className="sm:col-span-3 font-bold text-indigo-800">E-Way Bill & Transport Details (Optional / Required for E-Way Bill & Challan)</div>
              <input placeholder="E-Way Bill Number" value={draft.ewayBillNo} onChange={(e) => setDraft({ ...draft, ewayBillNo: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-white px-3 py-2 font-mono" />
              <input placeholder="Valid Until (e.g. 05 Jan 2027)" value={draft.ewayValidUntil} onChange={(e) => setDraft({ ...draft, ewayValidUntil: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-white px-3 py-2" />
              <input placeholder="Vehicle No. (e.g. HR-26-DK-8842)" value={draft.vehicleNo} onChange={(e) => setDraft({ ...draft, vehicleNo: e.target.value.toUpperCase() })} className="rounded-lg border border-[#e5dfd5] bg-white px-3 py-2 font-mono uppercase" />
              <input placeholder="Transporter Name" value={draft.transporterName} onChange={(e) => setDraft({ ...draft, transporterName: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-white px-3 py-2" />
              <input placeholder="Transporter ID / GSTIN" value={draft.transporterId} onChange={(e) => setDraft({ ...draft, transporterId: e.target.value.toUpperCase() })} className="rounded-lg border border-[#e5dfd5] bg-white px-3 py-2 font-mono" />
              <div className="flex gap-2">
                <input placeholder="LR/GR No." value={draft.lrNumber} onChange={(e) => setDraft({ ...draft, lrNumber: e.target.value })} className="w-full rounded-lg border border-[#e5dfd5] bg-white px-2.5 py-2" />
                <input placeholder="km" value={draft.distanceKm} onChange={(e) => setDraft({ ...draft, distanceKm: e.target.value })} className="w-20 rounded-lg border border-[#e5dfd5] bg-white px-2.5 py-2" />
              </div>
            </div>

            {/* Line Items */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold">Line Items</span>
                <button type="button" onClick={() => setDraft((prev) => ({ ...prev, items: [...prev.items, { name: 'Custom Item', hsnCode: '9406', qty: 1, unitPrice: 0, taxPercent: 18 }] }))} className="inline-flex items-center gap-1 rounded-lg border border-[#e5dfd5] px-2.5 py-1 font-semibold cursor-pointer"><Plus className="h-3.5 w-3.5" /> Add Line</button>
              </div>
              {draft.items.map((it, idx) => (
                <div key={idx} className="grid gap-2 sm:grid-cols-12 items-center rounded-xl border border-[#e5dfd5] p-2">
                  <input placeholder="Item Name" value={it.name} onChange={(e) => updateItem(idx, { name: e.target.value })} className="sm:col-span-4 rounded border border-[#e5dfd5] bg-[#faf8f4] px-2.5 py-1.5" />
                  <input placeholder="HSN" value={it.hsnCode} onChange={(e) => updateItem(idx, { hsnCode: e.target.value })} className="sm:col-span-2 rounded border border-[#e5dfd5] bg-[#faf8f4] px-2 py-1.5 font-mono" />
                  <input type="number" min={1} placeholder="Qty" value={it.qty} onChange={(e) => updateItem(idx, { qty: Number(e.target.value) })} className="sm:col-span-1 rounded border border-[#e5dfd5] bg-[#faf8f4] px-2 py-1.5 font-bold" />
                  <input type="number" min={0} placeholder="Rate" value={it.unitPrice} onChange={(e) => updateItem(idx, { unitPrice: Number(e.target.value) })} className="sm:col-span-2 rounded border border-[#e5dfd5] bg-[#faf8f4] px-2 py-1.5" />
                  <input type="number" min={0} max={50} placeholder="GST%" value={it.taxPercent} onChange={(e) => updateItem(idx, { taxPercent: Number(e.target.value) })} className="sm:col-span-2 rounded border border-[#e5dfd5] bg-[#faf8f4] px-2 py-1.5" />
                  <button type="button" disabled={draft.items.length === 1} onClick={() => setDraft((prev) => ({ ...prev, items: prev.items.filter((_, i) => i !== idx) }))} className="sm:col-span-1 grid h-8 w-8 place-items-center rounded border border-red-200 bg-red-50 text-red-700 disabled:opacity-40 cursor-pointer"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              ))}
            </div>

            <div className="grid gap-3 sm:grid-cols-4">
              <label className="block"><span className="font-bold text-[#7a7f84]">Discount</span><input type="number" min={0} value={draft.discount} onChange={(e) => setDraft({ ...draft, discount: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
              <label className="block"><span className="font-bold text-[#7a7f84]">Shipping</span><input type="number" min={0} value={draft.shipping} onChange={(e) => setDraft({ ...draft, shipping: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
              <label className="block"><span className="font-bold text-[#7a7f84]">Payment Method</span><input value={draft.paymentMethod} onChange={(e) => setDraft({ ...draft, paymentMethod: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
              <label className="block"><span className="font-bold text-[#7a7f84]">Payment Terms</span><input value={draft.paymentTerms} onChange={(e) => setDraft({ ...draft, paymentTerms: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
            </div>
            <textarea rows={2} placeholder="Document notes / remarks..." value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} className="w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
          </div>
        )}

        {/* Printable Document Preview */}
        {mode === 'preview' && (
          <div className="p-7 text-xs">
            <div
              className={`flex flex-wrap justify-between gap-4 pb-4 ${
                template.layout === 'modern' ? 'rounded-xl p-5 text-white mb-5' : template.layout === 'minimal' ? 'border-b border-[#e5dfd5] mb-5' : 'border-b-2 mb-5'
              }`}
              style={template.layout === 'modern' ? { backgroundColor: template.accentColor } : { borderColor: template.accentColor }}
            >
              <div className="flex items-start gap-3">
                {template.showLogo && (
                  template.logoUrl ? (
                    <img src={template.logoUrl} alt="Logo" className="h-14 w-14 rounded-lg object-contain bg-white p-1" />
                  ) : (
                    <div
                      className="grid h-12 w-12 shrink-0 place-items-center rounded-xl font-display text-2xl font-bold"
                      style={template.layout === 'modern' ? { backgroundColor: 'rgba(255,255,255,0.2)', color: '#fff' } : { backgroundColor: '#141618', color: '#e4c192' }}
                    >
                      {(template.companyName || 'A')[0]}
                    </div>
                  )
                )}
                <div>
                  <h2 className="font-display text-3xl font-bold leading-tight">{template.companyName}</h2>
                  {template.showMotto && template.motto && <p className={`text-[11px] ${template.layout === 'modern' ? 'text-white/90' : 'text-[#7a7f84]'}`}>{template.motto}</p>}
                  <p className={`mt-1 text-[11px] ${template.layout === 'modern' ? 'text-white/85' : 'text-[#4e5358]'}`}>{template.address}</p>
                  <p className={`text-[11px] ${template.layout === 'modern' ? 'text-white/85' : 'text-[#4e5358]'}`}>{template.phone} • {template.email}</p>
                  {template.showGstin && (
                    <p className="mt-0.5 text-[11px] font-mono">
                      GSTIN: <strong>{template.gstin || '—'}</strong>{template.pan ? ` • PAN: ${template.pan}` : ''}{template.cin ? ` • CIN: ${template.cin}` : ''}
                    </p>
                  )}
                </div>
              </div>
              <div className="text-right">
                <span className="inline-block rounded px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest" style={template.layout === 'modern' ? { backgroundColor: 'rgba(0,0,0,0.2)', color: '#fff' } : { backgroundColor: '#f5ecdf', color: template.accentColor }}>
                  {meta.title}
                </span>
                <p className="mt-1.5 font-mono text-sm font-bold">{draft.docNumber}</p>
                <p className={template.layout === 'modern' ? 'text-white/85' : 'text-[#7a7f84]'}>Date: {formatDate(draft.docDate)}</p>
                {draft.linkedOrderNumber && <p className="text-[10px]">Order Ref: {draft.linkedOrderNumber}</p>}
                {template.showChannel && draft.orderSource && <p className="text-[10px] uppercase">Channel: {draft.orderSource}</p>}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 mb-5 rounded-xl bg-[#faf8f4] border border-[#efeae1] p-4">
              <div>
                <p className="text-[10px] font-bold uppercase text-[#7a7f84]">Billed / Shipped To</p>
                <p className="font-bold text-sm mt-0.5">{draft.customerName}</p>
                <p className="text-[#4e5358]">{draft.customerAddress}</p>
                <p className="text-[#7a7f84]">{draft.customerPhone}{draft.customerEmail ? ` • ${draft.customerEmail}` : ''}</p>
                {template.showCustomerGstin && draft.customerGstin && (
                  <p className="font-mono mt-0.5">Customer GSTIN: <strong>{draft.customerGstin}</strong></p>
                )}
                <p className="text-[#7a7f84]">Place of Supply: {draft.placeOfSupply || `${template.stateName} (${template.stateCode})`}</p>
              </div>
              {(isEway || draft.ewayBillNo || draft.vehicleNo || draft.transporterName) && (
                <div className="border-t sm:border-t-0 sm:border-l border-[#e5dfd5] pt-2 sm:pt-0 sm:pl-4 space-y-0.5">
                  <p className="text-[10px] font-bold uppercase text-indigo-700">E-Way Bill / Dispatch Details</p>
                  {draft.ewayBillNo && <p className="font-mono">E-Way Bill No: <strong>{draft.ewayBillNo}</strong></p>}
                  {draft.ewayValidUntil && <p>Valid Until: <strong>{draft.ewayValidUntil}</strong></p>}
                  {draft.vehicleNo && <p className="font-mono">Vehicle No: <strong>{draft.vehicleNo}</strong>{draft.distanceKm ? ` • ${draft.distanceKm} km` : ''}</p>}
                  {draft.transporterName && <p>Transporter: {draft.transporterName}{draft.transporterId ? ` (${draft.transporterId})` : ''}</p>}
                  {draft.lrNumber && <p>LR / Dispatch Doc: {draft.lrNumber}</p>}
                </div>
              )}
            </div>

            <table className="w-full text-left mb-5">
              <thead>
                <tr className="border-b border-[#141618] text-[10px] uppercase tracking-wider text-[#7a7f84]">
                  <th className="py-2">#</th>
                  <th className="py-2">Description</th>
                  {template.showHsn && <th className="py-2">HSN/SAC</th>}
                  <th className="py-2 text-center">Qty</th>
                  <th className="py-2 text-right">Rate</th>
                  <th className="py-2 text-right">GST%</th>
                  <th className="py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#efeae1]">
                {draft.items.map((it, i) => (
                  <tr key={i}>
                    <td className="py-2.5 text-[#7a7f84]">{i + 1}</td>
                    <td className="py-2.5 font-semibold">{it.name}</td>
                    {template.showHsn && <td className="py-2.5 font-mono">{it.hsnCode}</td>}
                    <td className="py-2.5 text-center">{it.qty}</td>
                    <td className="py-2.5 text-right">{formatMoney(it.unitPrice, currency)}</td>
                    <td className="py-2.5 text-right">{it.taxPercent}%</td>
                    <td className="py-2.5 text-right font-semibold">{formatMoney(it.unitPrice * it.qty, currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="grid gap-5 sm:grid-cols-2 items-start">
              <div className="space-y-3">
                {template.showBankDetails && (
                  <div className="rounded-lg border border-[#efeae1] bg-[#faf8f4] p-3 text-[11px]">
                    <p className="font-bold uppercase text-[10px] text-[#926632]">Bank & Payment Details</p>
                    <p className="mt-1">{template.bankName} • {template.accountHolder}</p>
                    <p className="font-mono">A/C: {template.accountNumber} • IFSC: {template.ifsc}</p>
                    {template.upiId && <p>UPI: <strong>{template.upiId}</strong></p>}
                  </div>
                )}
                {draft.notes && <div className="text-[11px]"><strong>Notes:</strong> {draft.notes}</div>}
                {template.showTerms && template.terms && (
                  <div className="text-[10px] text-[#7a7f84] whitespace-pre-line">
                    <strong className="block text-[#4e5358] mb-0.5">Terms & Conditions</strong>
                    {template.terms}
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <div className="flex justify-between"><span>Subtotal</span><span>{formatMoney(totals.subtotal, currency)}</span></div>
                {totals.discount > 0 && <div className="flex justify-between"><span>Discount</span><span>−{formatMoney(totals.discount, currency)}</span></div>}
                {draft.taxMode === 'INTRA' ? (
                  <>
                    <div className="flex justify-between text-[#4e5358]"><span>CGST</span><span>{formatMoney(Math.round(totals.tax / 2), currency)}</span></div>
                    <div className="flex justify-between text-[#4e5358]"><span>SGST</span><span>{formatMoney(totals.tax - Math.round(totals.tax / 2), currency)}</span></div>
                  </>
                ) : (
                  <div className="flex justify-between text-[#4e5358]"><span>IGST</span><span>{formatMoney(totals.tax, currency)}</span></div>
                )}
                {draft.shipping > 0 && <div className="flex justify-between"><span>Shipping</span><span>{formatMoney(draft.shipping, currency)}</span></div>}
                <div className="flex justify-between border-t-2 pt-2 text-base font-bold" style={{ borderColor: template.accentColor }}>
                  <span>Grand Total</span><span>{formatMoney(totals.total, currency)}</span>
                </div>
                {template.showSignature && (
                  <div className="pt-10 text-right">
                    <div className="ml-auto w-44 border-b border-[#141618]" />
                    <p className="mt-1 text-[10px] font-bold uppercase text-[#7a7f84]">{template.signatoryLabel}</p>
                    <p className="text-[10px] text-[#7a7f84]">For {template.companyName}</p>
                  </div>
                )}
              </div>
            </div>

            {template.footerNote && (
              <p className="mt-6 border-t border-[#efeae1] pt-3 text-center text-[11px] text-[#7a7f84]">{template.footerNote}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
