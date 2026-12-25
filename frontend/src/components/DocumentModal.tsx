import { useMemo, useState } from 'react';
import { Plus, Printer, Save, Trash2, X } from 'lucide-react';
import { ALL_DOC_TYPES, computeDocTotals, DOC_TYPE_META, generateDocNumber } from '../lib/invoiceDefaults';
import type { BillingDocItem, BillingDocument, CurrencyCode, InvoiceDocType, InvoiceTemplate } from '../types';
import BillingDocumentPreview from './BillingDocumentPreview';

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

  const switchType = (nextType: InvoiceDocType) => {
    setDraft((prev) => ({
      ...prev,
      docType: nextType,
      docNumber: generateDocNumber(nextType),
      ewayBillNo: nextType === 'EWAY_BILL' && !prev.ewayBillNo
        ? `${Math.floor(100000000000 + Math.random() * 899999999999)}`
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

  const isTransport = draft.docType === 'EWAY_BILL' || draft.docType === 'DELIVERY_CHALLAN';
  const isNote = draft.docType === 'CREDIT_NOTE' || draft.docType === 'DEBIT_NOTE';
  const isQuoteOrProforma = draft.docType === 'QUOTATION' || draft.docType === 'PROFORMA';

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
              <button type="button" onClick={() => setMode('edit')} className={`rounded-md px-3 py-1 cursor-pointer ${mode === 'edit' ? 'bg-[#141618] text-white' : ''}`}>Edit Fields</button>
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

        {/* Edit Form (contextual per document type) */}
        {mode === 'edit' && (
          <div className="p-6 space-y-4 text-xs no-print">
            <div className="grid gap-3 sm:grid-cols-4">
              <label className="block"><span className="font-bold text-[#7a7f84]">Document Number</span><input value={draft.docNumber} onChange={(e) => setDraft({ ...draft, docNumber: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 font-mono font-bold" /></label>
              <label className="block"><span className="font-bold text-[#7a7f84]">Document Date</span><input type="date" value={draft.docDate} onChange={(e) => setDraft({ ...draft, docDate: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
              <label className="block"><span className="font-bold text-[#7a7f84]">GST Mode</span><select value={draft.taxMode} onChange={(e) => setDraft({ ...draft, taxMode: e.target.value as 'INTRA' | 'INTER' })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 font-semibold"><option value="INTRA">CGST + SGST (Intra-State)</option><option value="INTER">IGST (Inter-State)</option></select></label>
              <label className="block"><span className="font-bold text-[#7a7f84]">Status</span><select value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value as BillingDocument['status'] })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2"><option value="DRAFT">DRAFT</option><option value="ISSUED">ISSUED</option><option value="PAID">PAID</option><option value="CANCELLED">CANCELLED</option></select></label>
            </div>

            <div className="grid gap-3 sm:grid-cols-3 rounded-xl border border-[#e5dfd5] bg-[#faf8f4] p-4">
              <label className="block"><span className="font-bold text-[#7a7f84]">Party / Customer Name</span><input value={draft.customerName} onChange={(e) => setDraft({ ...draft, customerName: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-white px-3 py-2" /></label>
              <label className="block"><span className="font-bold text-[#7a7f84]">Customer GSTIN</span><input placeholder="27AABCA9876K1Z2" value={draft.customerGstin} onChange={(e) => setDraft({ ...draft, customerGstin: e.target.value.toUpperCase() })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-white px-3 py-2 font-mono uppercase" /></label>
              <label className="block"><span className="font-bold text-[#7a7f84]">Place of Supply</span><input placeholder="State (Code)" value={draft.placeOfSupply} onChange={(e) => setDraft({ ...draft, placeOfSupply: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-white px-3 py-2" /></label>
              <label className="block"><span className="font-bold text-[#7a7f84]">Phone</span><input value={draft.customerPhone} onChange={(e) => setDraft({ ...draft, customerPhone: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-white px-3 py-2" /></label>
              <label className="block sm:col-span-2"><span className="font-bold text-[#7a7f84]">Address</span><input value={draft.customerAddress} onChange={(e) => setDraft({ ...draft, customerAddress: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-white px-3 py-2" /></label>
            </div>

            {isTransport && (
              <div className="grid gap-3 sm:grid-cols-3 rounded-xl border border-indigo-100 bg-indigo-50/40 p-4">
                <div className="sm:col-span-3 font-bold text-indigo-800">
                  {draft.docType === 'EWAY_BILL' ? 'E-Way Bill Part-B Transport Details' : 'Delivery Challan Dispatch & Driver Details'}
                </div>
                {draft.docType === 'EWAY_BILL' && (
                  <>
                    <input placeholder="12-Digit E-Way Bill No." value={draft.ewayBillNo} onChange={(e) => setDraft({ ...draft, ewayBillNo: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-white px-3 py-2 font-mono" />
                    <input placeholder="Valid Until (e.g. 05 Jan 2027)" value={draft.ewayValidUntil} onChange={(e) => setDraft({ ...draft, ewayValidUntil: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-white px-3 py-2" />
                    <input placeholder="Distance (km)" value={draft.distanceKm} onChange={(e) => setDraft({ ...draft, distanceKm: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-white px-3 py-2" />
                  </>
                )}
                <input placeholder="Vehicle No. (HR-26-DK-8842)" value={draft.vehicleNo} onChange={(e) => setDraft({ ...draft, vehicleNo: e.target.value.toUpperCase() })} className="rounded-lg border border-[#e5dfd5] bg-white px-3 py-2 font-mono uppercase" />
                <input placeholder="Transporter Name" value={draft.transporterName} onChange={(e) => setDraft({ ...draft, transporterName: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-white px-3 py-2" />
                <input placeholder="LR / Gate Pass No." value={draft.lrNumber} onChange={(e) => setDraft({ ...draft, lrNumber: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-white px-3 py-2" />
                {draft.docType === 'DELIVERY_CHALLAN' && (
                  <>
                    <input placeholder="Driver Name" value={draft.driverName || ''} onChange={(e) => setDraft({ ...draft, driverName: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-white px-3 py-2" />
                    <input placeholder="Driver Phone" value={draft.driverPhone || ''} onChange={(e) => setDraft({ ...draft, driverPhone: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-white px-3 py-2" />
                    <input placeholder="Reason for Dispatch" value={draft.reason || ''} onChange={(e) => setDraft({ ...draft, reason: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-white px-3 py-2" />
                  </>
                )}
              </div>
            )}

            {isNote && (
              <div className="grid gap-3 sm:grid-cols-3 rounded-xl border border-amber-200 bg-amber-50/50 p-4">
                <div className="sm:col-span-3 font-bold text-amber-900">Original Invoice / Adjustment Reference</div>
                <input placeholder="Original Invoice / PO No." value={draft.originalRefNo || ''} onChange={(e) => setDraft({ ...draft, originalRefNo: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-white px-3 py-2 font-mono" />
                <input type="date" value={draft.originalRefDate || ''} onChange={(e) => setDraft({ ...draft, originalRefDate: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-white px-3 py-2" />
                <input placeholder="Reason (Return, Discount, Freight...)" value={draft.reason || ''} onChange={(e) => setDraft({ ...draft, reason: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-white px-3 py-2" />
              </div>
            )}

            {isQuoteOrProforma && (
              <div className="grid gap-3 sm:grid-cols-3 rounded-xl border border-sky-100 bg-sky-50/50 p-4">
                <div className="sm:col-span-3 font-bold text-sky-900">{draft.docType === 'QUOTATION' ? 'Proposal & Project Terms' : 'Advance & Delivery Schedule'}</div>
                <input placeholder="Validity (e.g. Valid for 15 Days)" value={draft.validDays || ''} onChange={(e) => setDraft({ ...draft, validDays: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-white px-3 py-2" />
                <input placeholder="Lead Time (e.g. 14–18 Working Days)" value={draft.deliveryTime || ''} onChange={(e) => setDraft({ ...draft, deliveryTime: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-white px-3 py-2" />
                <input placeholder="Payment Milestones (50% Adv...)" value={draft.paymentSchedule || ''} onChange={(e) => setDraft({ ...draft, paymentSchedule: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-white px-3 py-2" />
              </div>
            )}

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

            {draft.docType !== 'DELIVERY_CHALLAN' && (
              <div className="grid gap-3 sm:grid-cols-4">
                <label className="block"><span className="font-bold text-[#7a7f84]">Discount</span><input type="number" min={0} value={draft.discount} onChange={(e) => setDraft({ ...draft, discount: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
                <label className="block"><span className="font-bold text-[#7a7f84]">Shipping</span><input type="number" min={0} value={draft.shipping} onChange={(e) => setDraft({ ...draft, shipping: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
                <label className="block"><span className="font-bold text-[#7a7f84]">Payment Method</span><input value={draft.paymentMethod} onChange={(e) => setDraft({ ...draft, paymentMethod: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
                <label className="block"><span className="font-bold text-[#7a7f84]">Payment Terms</span><input value={draft.paymentTerms} onChange={(e) => setDraft({ ...draft, paymentTerms: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
              </div>
            )}
          </div>
        )}

        {/* Shared Purpose-Built Document Preview */}
        {mode === 'preview' && (
          <div className="p-4 sm:p-6 bg-[#f4f2ee]">
            <BillingDocumentPreview doc={draft} template={template} currency={currency} />
          </div>
        )}
      </div>
    </div>
  );
}
