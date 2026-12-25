import { useState } from 'react';
import { Eye, RotateCcw, Save, Upload } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ALL_DOC_TYPES, DEFAULT_INVOICE_TEMPLATE, DOC_TYPE_META } from '../lib/invoiceDefaults';
import { formatMoney } from '../lib/format';
import type { InvoiceDocType, InvoiceTemplate } from '../types';

function readLogo(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxW = 360;
        const scale = Math.min(1, maxW / img.width);
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/png'));
      };
      img.onerror = reject;
      img.src = String(ev.target?.result || '');
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function InvoiceDesignerPanel() {
  const { invoiceTemplate, settings, saveInvoiceTemplate, toast } = useStore();
  const [draft, setDraft] = useState<InvoiceTemplate>(invoiceTemplate);
  const [previewType, setPreviewType] = useState<InvoiceDocType>('TAX_INVOICE');
  const [taxMode, setTaxMode] = useState<'INTRA' | 'INTER'>('INTRA');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveInvoiceTemplate(draft);
      toast('Invoice & E-Way Bill template saved live!', 'success');
    } catch (err: any) {
      toast(err.message || 'Could not save template', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await readLogo(file);
      setDraft((prev) => ({ ...prev, logoUrl: url, showLogo: true }));
      toast('Logo loaded — click Save Template to apply!', 'info');
    } catch {
      toast('Could not read image.', 'error');
    }
  };

  const sampleSubtotal = 795000;
  const sampleDisc = 35000;
  const sampleTaxable = sampleSubtotal - sampleDisc;
  const sampleTax = Math.round(sampleTaxable * 0.18);
  const sampleTotal = sampleTaxable + sampleTax;
  const isEway = previewType === 'EWAY_BILL';
  const meta = DOC_TYPE_META[previewType];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e5dfd5] bg-white px-5 py-3.5 shadow-sm">
        <div>
          <h2 className="font-display text-2xl font-bold">Invoice & E-Way Bill Designer</h2>
          <p className="text-xs text-[#7a7f84]">Customize company logo, motto, GSTIN/PAN, bank details, layout style, and terms used on all generated invoices, E-Way bills, challans, and notes.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => { setDraft(DEFAULT_INVOICE_TEMPLATE); toast('Reset to defaults (click Save Template to apply)', 'info'); }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#e5dfd5] px-3 py-2 text-xs font-semibold hover:bg-[#faf8f4] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#b8864b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#926632] disabled:opacity-50 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" /> {saving ? 'Saving...' : 'Save Template'}
          </button>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12 items-start">
        {/* Editor Controls */}
        <div className="lg:col-span-5 rounded-xl border border-[#e5dfd5] bg-white p-5 space-y-4 text-xs">
          <div className="space-y-2.5">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#926632]">Company Identity & Tax Numbers</h3>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block col-span-2">
                <span className="font-semibold text-[#7a7f84]">Company Name</span>
                <input value={draft.companyName} onChange={(e) => setDraft({ ...draft, companyName: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
              </label>
              <label className="block col-span-2">
                <span className="font-semibold text-[#7a7f84]">Company Motto / Tagline</span>
                <input value={draft.motto} onChange={(e) => setDraft({ ...draft, motto: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
              </label>
              <div className="col-span-2 flex gap-2 items-end">
                <label className="block flex-1">
                  <span className="font-semibold text-[#7a7f84]">Company Logo URL (or Upload)</span>
                  <input value={draft.logoUrl} onChange={(e) => setDraft({ ...draft, logoUrl: e.target.value })} placeholder="https://... or upload PNG/JPG" className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
                </label>
                <label className="inline-flex h-[34px] cursor-pointer items-center gap-1 rounded-lg border border-[#e5dfd5] bg-white px-3 font-semibold hover:bg-[#faf8f4]">
                  <Upload className="h-3.5 w-3.5" /> Upload
                  <input type="file" accept="image/*" hidden onChange={handleLogoUpload} />
                </label>
              </div>
              <label className="block">
                <span className="font-semibold text-[#7a7f84]">Company GSTIN / GST No.</span>
                <input value={draft.gstin} onChange={(e) => setDraft({ ...draft, gstin: e.target.value.toUpperCase() })} placeholder="06AABCA1234F1Z5" className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 font-mono uppercase" />
              </label>
              <label className="block">
                <span className="font-semibold text-[#7a7f84]">PAN Number</span>
                <input value={draft.pan} onChange={(e) => setDraft({ ...draft, pan: e.target.value.toUpperCase() })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 font-mono uppercase" />
              </label>
              <label className="block">
                <span className="font-semibold text-[#7a7f84]">CIN / Reg. No.</span>
                <input value={draft.cin} onChange={(e) => setDraft({ ...draft, cin: e.target.value.toUpperCase() })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 font-mono uppercase" />
              </label>
              <label className="block">
                <span className="font-semibold text-[#7a7f84]">State & Code</span>
                <div className="mt-1 flex gap-1.5">
                  <input value={draft.stateName} onChange={(e) => setDraft({ ...draft, stateName: e.target.value })} placeholder="State" className="w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-2.5 py-2" />
                  <input value={draft.stateCode} onChange={(e) => setDraft({ ...draft, stateCode: e.target.value })} placeholder="06" className="w-12 rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-2 py-2 text-center font-mono" />
                </div>
              </label>
              <label className="block">
                <span className="font-semibold text-[#7a7f84]">Phone</span>
                <input value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
              </label>
              <label className="block">
                <span className="font-semibold text-[#7a7f84]">Email</span>
                <input value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
              </label>
              <label className="block col-span-2">
                <span className="font-semibold text-[#7a7f84]">Billing Address</span>
                <input value={draft.address} onChange={(e) => setDraft({ ...draft, address: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
              </label>
            </div>
          </div>

          <div className="border-t border-[#efeae1] pt-3 space-y-2.5">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#926632]">Bank & Payment Details</h3>
            <div className="grid grid-cols-2 gap-2.5">
              <input placeholder="Bank Name" value={draft.bankName} onChange={(e) => setDraft({ ...draft, bankName: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
              <input placeholder="Account Holder" value={draft.accountHolder} onChange={(e) => setDraft({ ...draft, accountHolder: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
              <input placeholder="Account Number" value={draft.accountNumber} onChange={(e) => setDraft({ ...draft, accountNumber: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 font-mono" />
              <input placeholder="IFSC Code" value={draft.ifsc} onChange={(e) => setDraft({ ...draft, ifsc: e.target.value.toUpperCase() })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 font-mono uppercase" />
              <input placeholder="UPI ID (e.g. name@bank)" value={draft.upiId} onChange={(e) => setDraft({ ...draft, upiId: e.target.value })} className="col-span-2 rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
            </div>
          </div>

          <div className="border-t border-[#efeae1] pt-3 space-y-2.5">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#926632]">Layout & Visibility Toggles</h3>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block">
                <span className="font-semibold text-[#7a7f84]">Header Layout</span>
                <select value={draft.layout} onChange={(e) => setDraft({ ...draft, layout: e.target.value as InvoiceTemplate['layout'] })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 font-semibold">
                  <option value="classic">Classic Ledger</option>
                  <option value="modern">Modern Split Banner</option>
                  <option value="minimal">Minimal Clean</option>
                </select>
              </label>
              <label className="block">
                <span className="font-semibold text-[#7a7f84]">Accent Color</span>
                <input type="color" value={draft.accentColor} onChange={(e) => setDraft({ ...draft, accentColor: e.target.value })} className="mt-1 h-[34px] w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] p-1 cursor-pointer" />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-1.5 pt-1">
              {([
                ['showLogo', 'Show Logo'],
                ['showMotto', 'Show Motto'],
                ['showGstin', 'Company GSTIN/PAN'],
                ['showCustomerGstin', 'Customer GSTIN'],
                ['showHsn', 'HSN/SAC Code'],
                ['showBankDetails', 'Bank & UPI Details'],
                ['showSignature', 'Signature Box'],
                ['showTerms', 'Terms & Conditions'],
                ['showChannel', 'Order Channel Badge']
              ] as Array<[keyof InvoiceTemplate, string]>).map(([key, label]) => (
                <label key={key} className="inline-flex items-center gap-2 rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-2.5 py-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(draft[key])}
                    onChange={(e) => setDraft({ ...draft, [key]: e.target.checked })}
                    className="accent-[#b8864b]"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="border-t border-[#efeae1] pt-3 space-y-2.5">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#926632]">Signatory, Terms & Footer</h3>
            <input placeholder="Signatory Label" value={draft.signatoryLabel} onChange={(e) => setDraft({ ...draft, signatoryLabel: e.target.value })} className="w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
            <textarea rows={3} placeholder="Terms & Conditions (one per line)" value={draft.terms} onChange={(e) => setDraft({ ...draft, terms: e.target.value })} className="w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
            <input placeholder="Footer Note" value={draft.footerNote} onChange={(e) => setDraft({ ...draft, footerNote: e.target.value })} className="w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
          </div>
        </div>

        {/* Live Document Preview */}
        <div className="lg:col-span-7 space-y-3 lg:sticky lg:top-20">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e5dfd5] bg-white px-4 py-2.5 text-xs">
            <span className="inline-flex items-center gap-1.5 font-bold"><Eye className="h-4 w-4 text-[#926632]" /> Live Preview: {meta.label}</span>
            <div className="flex flex-wrap items-center gap-1.5">
              <select value={previewType} onChange={(e) => setPreviewType(e.target.value as InvoiceDocType)} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-2.5 py-1 font-semibold">
                {ALL_DOC_TYPES.map((t) => <option key={t} value={t}>{DOC_TYPE_META[t].label}</option>)}
              </select>
              <select value={taxMode} onChange={(e) => setTaxMode(e.target.value as 'INTRA' | 'INTER')} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-2.5 py-1 font-semibold">
                <option value="INTRA">CGST + SGST (Intra-State)</option>
                <option value="INTER">IGST (Inter-State)</option>
              </select>
            </div>
          </div>

          <div className="rounded-2xl border border-[#e5dfd5] bg-white p-7 shadow-lg text-xs">
            {/* Header Layout Variant */}
            <div
              className={`flex flex-wrap justify-between gap-4 pb-4 ${
                draft.layout === 'modern'
                  ? 'rounded-xl p-4 text-white mb-4'
                  : draft.layout === 'minimal'
                    ? 'border-b border-[#e5dfd5] mb-4'
                    : 'border-b-2 mb-4'
              }`}
              style={
                draft.layout === 'modern'
                  ? { backgroundColor: draft.accentColor }
                  : { borderColor: draft.accentColor }
              }
            >
              <div className="flex items-start gap-3">
                {draft.showLogo && (
                  draft.logoUrl ? (
                    <img src={draft.logoUrl} alt="Logo" className="h-12 w-12 rounded-lg object-contain bg-white p-1" />
                  ) : (
                    <div
                      className="grid h-12 w-12 shrink-0 place-items-center rounded-xl font-display text-2xl font-bold"
                      style={draft.layout === 'modern' ? { backgroundColor: 'rgba(255,255,255,0.2)', color: '#fff' } : { backgroundColor: '#141618', color: '#e4c192' }}
                    >
                      {(draft.companyName || 'A')[0]}
                    </div>
                  )
                )}
                <div>
                  <h2 className="font-display text-2xl font-bold leading-tight">{draft.companyName}</h2>
                  {draft.showMotto && draft.motto && <p className={`text-[11px] ${draft.layout === 'modern' ? 'text-white/90' : 'text-[#7a7f84]'}`}>{draft.motto}</p>}
                  <p className={`mt-1 text-[11px] ${draft.layout === 'modern' ? 'text-white/85' : 'text-[#4e5358]'}`}>{draft.address}</p>
                  <p className={`text-[11px] ${draft.layout === 'modern' ? 'text-white/85' : 'text-[#4e5358]'}`}>{draft.phone} • {draft.email}</p>
                  {draft.showGstin && (
                    <p className={`mt-0.5 text-[11px] font-mono ${draft.layout === 'modern' ? 'text-white' : 'text-[#141618]'}`}>
                      GSTIN: <strong>{draft.gstin || '—'}</strong>{draft.pan ? ` • PAN: ${draft.pan}` : ''}{draft.cin ? ` • CIN: ${draft.cin}` : ''}
                    </p>
                  )}
                </div>
              </div>

              <div className="text-right">
                <span className="inline-block rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest" style={draft.layout === 'modern' ? { backgroundColor: 'rgba(0,0,0,0.2)', color: '#fff' } : { backgroundColor: '#f5ecdf', color: draft.accentColor }}>
                  {meta.title}
                </span>
                <p className="mt-1 font-mono font-bold">{meta.prefix}-2026-4081</p>
                <p className={draft.layout === 'modern' ? 'text-white/85' : 'text-[#7a7f84]'}>Date: 25 Dec 2026</p>
                {draft.showChannel && <p className="mt-0.5 text-[10px] uppercase">Channel: OFFLINE_STORE</p>}
              </div>
            </div>

            {/* Bill To & E-Way Details */}
            <div className="grid gap-3 sm:grid-cols-2 mb-4 rounded-xl bg-[#faf8f4] border border-[#efeae1] p-3.5">
              <div>
                <p className="text-[10px] font-bold uppercase text-[#7a7f84]">Billed / Shipped To</p>
                <p className="font-bold mt-0.5">Apex Malls Pvt. Ltd. (Arjun Malhotra)</p>
                <p className="text-[#4e5358]">Skyline Mall Atrium, Lower Parel, Mumbai 400013</p>
                {draft.showCustomerGstin && <p className="font-mono mt-0.5">Customer GSTIN: <strong>27AABCA9876K1Z2</strong></p>}
                <p className="text-[#7a7f84]">Place of Supply: Maharashtra (27)</p>
              </div>
              {isEway && (
                <div className="border-t sm:border-t-0 sm:border-l border-[#e5dfd5] pt-2 sm:pt-0 sm:pl-3">
                  <p className="text-[10px] font-bold uppercase text-indigo-700">E-Way Bill Transport Details</p>
                  <p className="mt-0.5 font-mono">EWB No: <strong>121045987632</strong></p>
                  <p>Vehicle: <strong>HR-26-DK-8842</strong> • Distance: <strong>1,420 km</strong></p>
                  <p>Transporter: FastFreight Logistics (LR #FF-9021)</p>
                  <p>Valid Until: <strong>02 Jan 2027</strong></p>
                </div>
              )}
            </div>

            {/* Line Items Table */}
            <table className="w-full text-left mb-4">
              <thead>
                <tr className="border-b border-[#141618] text-[10px] uppercase tracking-wider text-[#7a7f84]">
                  <th className="py-2">Description</th>
                  {draft.showHsn && <th className="py-2">HSN/SAC</th>}
                  <th className="py-2 text-center">Qty</th>
                  <th className="py-2 text-right">Rate</th>
                  <th className="py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#efeae1]">
                <tr>
                  <td className="py-2.5"><strong>Aurelia Mall Atrium Kiosk</strong><div className="text-[11px] text-[#7a7f84]">Champagne & Onyx</div></td>
                  {draft.showHsn && <td className="py-2.5 font-mono">9406</td>}
                  <td className="py-2.5 text-center">2</td>
                  <td className="py-2.5 text-right">{formatMoney(397500, settings.currency)}</td>
                  <td className="py-2.5 text-right font-semibold">{formatMoney(sampleSubtotal, settings.currency)}</td>
                </tr>
              </tbody>
            </table>

            {/* Totals & Bank Details */}
            <div className="grid gap-4 sm:grid-cols-2 items-start">
              <div className="space-y-2">
                {draft.showBankDetails && (
                  <div className="rounded-lg border border-[#efeae1] bg-[#faf8f4] p-3 text-[11px]">
                    <p className="font-bold uppercase text-[10px] text-[#926632]">Bank & UPI Details</p>
                    <p className="mt-1">{draft.bankName} • {draft.accountHolder}</p>
                    <p className="font-mono">A/C: {draft.accountNumber} • IFSC: {draft.ifsc}</p>
                    {draft.upiId && <p>UPI: <strong>{draft.upiId}</strong></p>}
                  </div>
                )}
                {draft.showTerms && draft.terms && (
                  <div className="text-[10px] text-[#7a7f84] whitespace-pre-line">
                    <strong className="block text-[#4e5358] mb-0.5">Terms & Conditions</strong>
                    {draft.terms}
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <div className="flex justify-between"><span>Subtotal</span><span>{formatMoney(sampleSubtotal, settings.currency)}</span></div>
                <div className="flex justify-between"><span>Discount</span><span>−{formatMoney(sampleDisc, settings.currency)}</span></div>
                {taxMode === 'INTRA' ? (
                  <>
                    <div className="flex justify-between text-[#4e5358]"><span>CGST (9%)</span><span>{formatMoney(Math.round(sampleTax / 2), settings.currency)}</span></div>
                    <div className="flex justify-between text-[#4e5358]"><span>SGST (9%)</span><span>{formatMoney(sampleTax - Math.round(sampleTax / 2), settings.currency)}</span></div>
                  </>
                ) : (
                  <div className="flex justify-between text-[#4e5358]"><span>IGST (18%)</span><span>{formatMoney(sampleTax, settings.currency)}</span></div>
                )}
                <div className="flex justify-between border-t-2 pt-2 text-sm font-bold" style={{ borderColor: draft.accentColor }}>
                  <span>Grand Total</span><span>{formatMoney(sampleTotal, settings.currency)}</span>
                </div>
                {draft.showSignature && (
                  <div className="pt-8 text-right">
                    <div className="ml-auto w-40 border-b border-[#141618]" />
                    <p className="mt-1 text-[10px] font-bold uppercase text-[#7a7f84]">{draft.signatoryLabel}</p>
                    <p className="text-[10px] text-[#7a7f84]">For {draft.companyName}</p>
                  </div>
                )}
              </div>
            </div>

            {draft.footerNote && (
              <p className="mt-5 border-t border-[#efeae1] pt-3 text-center text-[11px] text-[#7a7f84]">{draft.footerNote}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
