import { useState } from 'react';
import { Eye, RotateCcw, Save, Upload } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  ALL_DOC_TYPES,
  DEFAULT_DOC_CONFIGS,
  DEFAULT_INVOICE_TEMPLATE,
  DOC_TYPE_META,
  getDocConfig
} from '../lib/invoiceDefaults';
import type { BillingDocument, DocTypeConfig, InvoiceDocType, InvoiceTemplate } from '../types';
import BillingDocumentPreview from './BillingDocumentPreview';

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

  const activeDocCfg = getDocConfig(draft, previewType);

  const updateDocCfg = (patch: Partial<DocTypeConfig>) => {
    setDraft((prev) => ({
      ...prev,
      docConfigs: {
        ...DEFAULT_DOC_CONFIGS,
        ...(prev.docConfigs || {}),
        [previewType]: {
          ...getDocConfig(prev, previewType),
          ...patch
        }
      }
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveInvoiceTemplate(draft);
      toast('All 7 document templates saved live!', 'success');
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
      toast('Logo loaded — click Save Templates to apply!', 'info');
    } catch {
      toast('Could not read image.', 'error');
    }
  };

  const sampleDoc: BillingDocument = {
    id: 'sample',
    docNumber: `${DOC_TYPE_META[previewType].prefix}-2026-4081`,
    docType: previewType,
    linkedOrderNumber: 'ORD-2026-4081',
    docDate: '2026-12-25',
    customerName: 'Apex Malls Pvt. Ltd. (Arjun Malhotra)',
    customerEmail: 'arjun.m@apexmalls.in',
    customerPhone: '+91 98201 77882',
    customerAddress: 'Skyline Mall Atrium, Lower Parel, Mumbai 400013',
    customerGstin: '27AABCA9876K1Z2',
    placeOfSupply: 'Maharashtra (27)',
    orderSource: 'OFFLINE_STORE',
    taxMode,
    paymentTerms: activeDocCfg.validityLabel,
    paymentMethod: 'Bank Transfer / NEFT',
    ewayBillNo: '121045987632',
    ewayValidUntil: '02 Jan 2027',
    vehicleNo: 'HR-26-DK-8842',
    transporterName: 'FastFreight Logistics',
    transporterId: '06AAACF1234M1Z1',
    lrNumber: 'FF-9021',
    distanceKm: '1420',
    supplyType: 'Outward Supply',
    reason: previewType === 'CREDIT_NOTE' ? 'Post-Sale Volume Discount' : previewType === 'DEBIT_NOTE' ? 'Additional Crane Unloading Charge' : 'Turnkey Delivery & Site Placement',
    originalRefNo: 'INV-2026-4081',
    originalRefDate: '2026-12-18',
    driverName: 'Suresh Yadav',
    driverPhone: '+91 98110 55667',
    vehicleType: 'Flatbed Hydraulic Trailer',
    validDays: activeDocCfg.validityLabel,
    deliveryTime: '14–18 Working Days',
    warrantyNote: '10 Years Structural Steel Warranty',
    items: [
      { name: 'Aurelia Mall Atrium Kiosk', hsnCode: '9406', color: 'Champagne & Onyx', qty: 2, unitPrice: 397500, taxPercent: 18 }
    ],
    discount: previewType === 'DELIVERY_CHALLAN' ? 0 : 35000,
    shipping: 0,
    subtotal: 795000,
    tax: 136800,
    total: 896800,
    notes: '',
    status: 'ISSUED',
    createdAt: '2026-12-25T10:00:00Z'
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e5dfd5] bg-white px-5 py-3.5 shadow-sm">
        <div>
          <h2 className="font-display text-2xl font-bold">Invoice & Billing Document Designer</h2>
          <p className="text-xs text-[#7a7f84]">Each document type has its own purpose-built layout & content — select a tab below to customize and preview it live.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => { setDraft(DEFAULT_INVOICE_TEMPLATE); toast('Reset all 7 templates to defaults (click Save to apply)', 'info'); }}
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
            <Save className="h-3.5 w-3.5" /> {saving ? 'Saving...' : 'Save Templates'}
          </button>
        </div>
      </div>

      {/* Document Type Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {ALL_DOC_TYPES.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setPreviewType(t)}
            className={`rounded-full px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
              previewType === t ? 'bg-[#141618] text-white' : 'border border-[#e5dfd5] bg-white text-[#4e5358] hover:border-[#b8864b]'
            }`}
          >
            {DOC_TYPE_META[t].label}
          </button>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-12 items-start">
        {/* Editor Controls */}
        <div className="lg:col-span-5 rounded-xl border border-[#e5dfd5] bg-white p-5 space-y-4 text-xs">
          {/* Active Document Type Specific Content */}
          <div className="rounded-xl border border-[#e5d4b7] bg-[#faf4ea] p-3.5 space-y-2.5">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#926632]">
              {DOC_TYPE_META[previewType].label} — Specific Content
            </h3>
            <label className="block">
              <span className="font-semibold text-[#7a7f84]">Header Subtitle / Legal Banner</span>
              <input value={activeDocCfg.subtitle} onChange={(e) => updateDocCfg({ subtitle: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-white px-3 py-1.5" />
            </label>
            <label className="block">
              <span className="font-semibold text-[#7a7f84]">Validity / Copy / Status Badge</span>
              <input value={activeDocCfg.validityLabel} onChange={(e) => updateDocCfg({ validityLabel: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-white px-3 py-1.5" />
            </label>
            <label className="block">
              <span className="font-semibold text-[#7a7f84]">Declaration / Schedule / Intro Note</span>
              <textarea rows={2} value={activeDocCfg.extraNote} onChange={(e) => updateDocCfg({ extraNote: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-white px-3 py-1.5" />
            </label>
            <label className="block">
              <span className="font-semibold text-[#7a7f84]">{DOC_TYPE_META[previewType].label} Terms & Conditions</span>
              <textarea rows={3} value={activeDocCfg.terms} onChange={(e) => updateDocCfg({ terms: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-white px-3 py-1.5" />
            </label>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#926632]">Shared Company Identity & GST</h3>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block col-span-2"><span className="font-semibold text-[#7a7f84]">Company Name</span><input value={draft.companyName} onChange={(e) => setDraft({ ...draft, companyName: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
              <label className="block col-span-2"><span className="font-semibold text-[#7a7f84]">Company Motto / Tagline</span><input value={draft.motto} onChange={(e) => setDraft({ ...draft, motto: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
              <div className="col-span-2 flex gap-2 items-end">
                <label className="block flex-1"><span className="font-semibold text-[#7a7f84]">Logo URL (or Upload)</span><input value={draft.logoUrl} onChange={(e) => setDraft({ ...draft, logoUrl: e.target.value })} placeholder="https://..." className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
                <label className="inline-flex h-[34px] cursor-pointer items-center gap-1 rounded-lg border border-[#e5dfd5] bg-white px-3 font-semibold hover:bg-[#faf8f4]"><Upload className="h-3.5 w-3.5" /> Upload<input type="file" accept="image/*" hidden onChange={handleLogoUpload} /></label>
              </div>
              <label className="block"><span className="font-semibold text-[#7a7f84]">Company GSTIN</span><input value={draft.gstin} onChange={(e) => setDraft({ ...draft, gstin: e.target.value.toUpperCase() })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 font-mono uppercase" /></label>
              <label className="block"><span className="font-semibold text-[#7a7f84]">PAN</span><input value={draft.pan} onChange={(e) => setDraft({ ...draft, pan: e.target.value.toUpperCase() })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 font-mono uppercase" /></label>
              <label className="block"><span className="font-semibold text-[#7a7f84]">State & Code</span><div className="mt-1 flex gap-1.5"><input value={draft.stateName} onChange={(e) => setDraft({ ...draft, stateName: e.target.value })} className="w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-2.5 py-2" /><input value={draft.stateCode} onChange={(e) => setDraft({ ...draft, stateCode: e.target.value })} className="w-12 rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-2 py-2 text-center font-mono" /></div></label>
              <label className="block"><span className="font-semibold text-[#7a7f84]">Phone</span><input value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
              <label className="block col-span-2"><span className="font-semibold text-[#7a7f84]">Address</span><input value={draft.address} onChange={(e) => setDraft({ ...draft, address: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
            </div>
          </div>

          <div className="border-t border-[#efeae1] pt-3 space-y-2.5">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#926632]">Bank & UPI (Shown on Invoice / Proforma / Debit)</h3>
            <div className="grid grid-cols-2 gap-2">
              <input placeholder="Bank Name" value={draft.bankName} onChange={(e) => setDraft({ ...draft, bankName: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
              <input placeholder="Account Holder" value={draft.accountHolder} onChange={(e) => setDraft({ ...draft, accountHolder: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
              <input placeholder="Account No." value={draft.accountNumber} onChange={(e) => setDraft({ ...draft, accountNumber: e.target.value })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 font-mono" />
              <input placeholder="IFSC" value={draft.ifsc} onChange={(e) => setDraft({ ...draft, ifsc: e.target.value.toUpperCase() })} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 font-mono" />
              <input placeholder="UPI ID" value={draft.upiId} onChange={(e) => setDraft({ ...draft, upiId: e.target.value })} className="col-span-2 rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
            </div>
          </div>

          <div className="border-t border-[#efeae1] pt-3 space-y-2.5">
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block"><span className="font-semibold text-[#7a7f84]">Tax Invoice Layout</span><select value={draft.layout} onChange={(e) => setDraft({ ...draft, layout: e.target.value as InvoiceTemplate['layout'] })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 font-semibold"><option value="classic">Classic Ledger</option><option value="modern">Modern Split Banner</option><option value="minimal">Minimal Clean</option></select></label>
              <label className="block"><span className="font-semibold text-[#7a7f84]">Accent Color</span><input type="color" value={draft.accentColor} onChange={(e) => setDraft({ ...draft, accentColor: e.target.value })} className="mt-1 h-[34px] w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] p-1 cursor-pointer" /></label>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {([
                ['showLogo', 'Logo'], ['showMotto', 'Motto'], ['showGstin', 'Company GSTIN'],
                ['showCustomerGstin', 'Customer GSTIN'], ['showHsn', 'HSN/SAC'], ['showBankDetails', 'Bank & UPI'],
                ['showSignature', 'Signature'], ['showTerms', 'Terms'], ['showChannel', 'Channel']
              ] as Array<[keyof InvoiceTemplate, string]>).map(([key, label]) => (
                <label key={key} className="inline-flex items-center gap-2 rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-2.5 py-1.5 cursor-pointer">
                  <input type="checkbox" checked={Boolean(draft[key])} onChange={(e) => setDraft({ ...draft, [key]: e.target.checked })} className="accent-[#b8864b]" />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Distinct Live Preview per Document Type */}
        <div className="lg:col-span-7 space-y-3 lg:sticky lg:top-20">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e5dfd5] bg-white px-4 py-2.5 text-xs">
            <span className="inline-flex items-center gap-1.5 font-bold"><Eye className="h-4 w-4 text-[#926632]" /> Live Preview: {DOC_TYPE_META[previewType].label}</span>
            <select value={taxMode} onChange={(e) => setTaxMode(e.target.value as 'INTRA' | 'INTER')} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-2.5 py-1 font-semibold">
              <option value="INTRA">CGST + SGST (Intra-State)</option>
              <option value="INTER">IGST (Inter-State)</option>
            </select>
          </div>

          <BillingDocumentPreview doc={sampleDoc} template={draft} currency={settings.currency} />
        </div>
      </div>
    </div>
  );
}
