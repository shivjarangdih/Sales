import { useState } from 'react';
import {
  Eye, RotateCcw, Save, Upload, Plus, Trash2, Move, Type, Image as ImageIcon,
  Square, Minus, Award, ArrowUp, ArrowDown, Pencil, AlignLeft, AlignCenter, AlignRight
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  ALL_DOC_TYPES,
  DEFAULT_DOC_CONFIGS,
  DEFAULT_INVOICE_TEMPLATE,
  DOC_TYPE_META,
  getDocConfig
} from '../lib/invoiceDefaults';
import type {
  BillingDocument,
  DocBlockPlacement,
  DocBlockType,
  DocCustomBlock,
  DocHeaderLayout,
  DocSectionKey,
  DocTypeConfig,
  InvoiceDocType,
  InvoiceTemplate
} from '../types';
import BillingDocumentPreview, { DEFAULT_SECTION_ORDER } from './BillingDocumentPreview';

function readImageFile(file: File, maxW = 480): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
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

const SECTION_LABELS: Record<DocSectionKey, string> = {
  header: 'Header & Logo',
  party: 'Party / Address',
  table: 'Items Table',
  summary: 'Totals / Bank / Signs',
  footer: 'Footer Note'
};

const PLACEMENT_OPTIONS: Array<{ value: DocBlockPlacement; label: string }> = [
  { value: 'above_header', label: 'Top (Above Header)' },
  { value: 'after_header', label: 'Below Header' },
  { value: 'after_party', label: 'Below Party / Address' },
  { value: 'after_table', label: 'Below Items Table' },
  { value: 'footer', label: 'Bottom Footer' },
  { value: 'floating', label: 'Free Drag Overlay (Any Place)' }
];

export default function InvoiceDesignerPanel() {
  const { invoiceTemplate, settings, saveInvoiceTemplate, toast } = useStore();
  const [draft, setDraft] = useState<InvoiceTemplate>(invoiceTemplate);
  const [previewType, setPreviewType] = useState<InvoiceDocType>('TAX_INVOICE');
  const [taxMode, setTaxMode] = useState<'INTRA' | 'INTER'>('INTRA');
  const [editMode, setEditMode] = useState(true);
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const activeDocCfg = getDocConfig(draft, previewType);
  const customBlocks = activeDocCfg.customBlocks || [];
  const sectionOrder = activeDocCfg.sectionOrder && activeDocCfg.sectionOrder.length > 0
    ? activeDocCfg.sectionOrder
    : DEFAULT_SECTION_ORDER;
  const selectedBlock = customBlocks.find((b) => b.id === selectedBlockId) || null;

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

  const addBlock = (type: DocBlockType, preset?: Partial<DocCustomBlock>) => {
    const id = `blk-${Date.now()}-${Math.floor(Math.random() * 999)}`;
    const defaults: Record<DocBlockType, DocCustomBlock> = {
      text: {
        id, type: 'text', content: 'Special note or custom text here',
        placement: 'after_header', align: 'left', color: '#141618', bgColor: 'transparent',
        fontSize: 12, bold: false, italic: false, bordered: false, opacity: 1
      },
      badge: {
        id, type: 'badge', content: 'VERIFIED',
        placement: 'floating', align: 'center', color: '#065f46', bgColor: 'rgba(236,253,245,0.85)',
        fontSize: 13, bold: true, bordered: true, rotate: -12, x: 64, y: 24, opacity: 0.92
      },
      box: {
        id, type: 'box', title: 'Important Notice', content: 'All custom dimensions are verified before steel fabrication.',
        placement: 'after_table', align: 'left', color: '#926632', bgColor: '#faf4ea',
        fontSize: 11, bordered: true, opacity: 1
      },
      image: {
        id, type: 'image', title: 'Company Stamp / Seal', content: '',
        placement: 'floating', align: 'right', color: '#141618', bgColor: 'transparent',
        fontSize: 12, widthPx: 110, x: 70, y: 68, opacity: 0.9
      },
      divider: {
        id, type: 'divider', content: '',
        placement: 'after_party', align: 'center', color: '#b8864b', bgColor: 'transparent',
        fontSize: 2, widthPx: 0, opacity: 1
      }
    };
    const nextBlock = { ...defaults[type], ...preset, id };
    updateDocCfg({ customBlocks: [...customBlocks, nextBlock] });
    setSelectedBlockId(id);
    setEditMode(true);
    toast(`Added ${type} object — click & edit or drag on canvas!`, 'info');
  };

  const updateBlock = (id: string, patch: Partial<DocCustomBlock>) => {
    updateDocCfg({
      customBlocks: customBlocks.map((b) => (b.id === id ? { ...b, ...patch } : b))
    });
  };

  const deleteBlock = (id: string) => {
    updateDocCfg({ customBlocks: customBlocks.filter((b) => b.id !== id) });
    if (selectedBlockId === id) setSelectedBlockId(null);
    toast('Object removed from template');
  };

  const moveSection = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= sectionOrder.length) return;
    const copy = [...sectionOrder];
    const [item] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, item);
    updateDocCfg({ sectionOrder: copy });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveInvoiceTemplate(draft);
      toast('All 7 templates & custom layout objects saved live!', 'success');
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
      const url = await readImageFile(file, 360);
      setDraft((prev) => ({ ...prev, logoUrl: url, showLogo: true }));
      toast('Logo loaded — click Save Templates to apply!', 'info');
    } catch {
      toast('Could not read image.', 'error');
    }
  };

  const handleBlockImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, blkId: string) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await readImageFile(file, 480);
      updateBlock(blkId, { content: url });
      toast('Image/seal placed on template!', 'success');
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
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e5dfd5] bg-white px-5 py-3.5 shadow-sm">
        <div>
          <h2 className="font-display text-2xl font-bold">Invoice & Billing Document Designer</h2>
          <p className="text-xs text-[#7a7f84]">Add custom text, stamps, seals, images, dividers or watermarks — drag objects anywhere on the template and reorder sections live.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => { setDraft(DEFAULT_INVOICE_TEMPLATE); setSelectedBlockId(null); toast('Reset all 7 templates to defaults (click Save to apply)', 'info'); }}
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
            onClick={() => { setPreviewType(t); setSelectedBlockId(null); }}
            className={`rounded-full px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
              previewType === t ? 'bg-[#141618] text-white' : 'border border-[#e5dfd5] bg-white text-[#4e5358] hover:border-[#b8864b]'
            }`}
          >
            {DOC_TYPE_META[t].label}
          </button>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-12 items-start">
        {/* Left Visual Editor Controls */}
        <div className="lg:col-span-5 rounded-xl border border-[#e5dfd5] bg-white p-5 space-y-4 text-xs">
          {/* 1. Visual Layout Objects Palette */}
          <div className="rounded-xl border border-[#b8864b]/40 bg-[#faf4ea] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#926632] flex items-center gap-1.5">
                <Pencil className="h-3.5 w-3.5" /> Insert & Place Objects ({customBlocks.length})
              </h3>
              <span className="text-[10px] font-semibold text-[#7a7f84]">Drag floating items on canvas</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              <button type="button" onClick={() => addBlock('text')} className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#e2d1b6] bg-white py-1.5 font-semibold hover:border-[#b8864b] cursor-pointer"><Type className="h-3 w-3 text-[#926632]" /> + Text</button>
              <button type="button" onClick={() => addBlock('badge')} className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#e2d1b6] bg-white py-1.5 font-semibold hover:border-[#b8864b] cursor-pointer"><Award className="h-3 w-3 text-[#926632]" /> + Stamp</button>
              <button type="button" onClick={() => addBlock('box')} className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#e2d1b6] bg-white py-1.5 font-semibold hover:border-[#b8864b] cursor-pointer"><Square className="h-3 w-3 text-[#926632]" /> + Note Box</button>
              <button type="button" onClick={() => addBlock('image')} className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#e2d1b6] bg-white py-1.5 font-semibold hover:border-[#b8864b] cursor-pointer"><ImageIcon className="h-3 w-3 text-[#926632]" /> + Seal/Img</button>
              <button type="button" onClick={() => addBlock('divider')} className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#e2d1b6] bg-white py-1.5 font-semibold hover:border-[#b8864b] cursor-pointer"><Minus className="h-3 w-3 text-[#926632]" /> + Divider</button>
              <button
                type="button"
                onClick={() => addBlock('text', { content: 'COPY / ORIGINAL', placement: 'floating', fontSize: 30, bold: true, color: '#b8864b', rotate: -24, opacity: 0.16, x: 26, y: 42 })}
                className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#e2d1b6] bg-white py-1.5 font-semibold hover:border-[#b8864b] cursor-pointer"
              >
                <Move className="h-3 w-3 text-[#926632]" /> + Watermark
              </button>
            </div>

            {/* List of Placed Objects */}
            {customBlocks.length > 0 && (
              <div className="space-y-1 pt-1">
                {customBlocks.map((b) => (
                  <div
                    key={b.id}
                    onClick={() => setSelectedBlockId(b.id)}
                    className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 cursor-pointer transition ${
                      selectedBlockId === b.id ? 'border-[#b8864b] bg-white font-bold' : 'border-[#efeae1] bg-white/70 hover:bg-white'
                    }`}
                  >
                    <span className="truncate">
                      <span className="uppercase text-[9px] font-bold text-[#926632] mr-1.5">{b.type}</span>
                      {b.type === 'image' ? (b.title || 'Image/Seal') : b.type === 'divider' ? 'Divider Line' : (b.content || b.title || 'Empty')}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[9px] text-[#7a7f84]">{b.placement === 'floating' ? 'FREE' : b.placement.replace('_', ' ')}</span>
                      <button type="button" onClick={(e) => { e.stopPropagation(); deleteBlock(b.id); }} className="text-red-600 hover:text-red-800 cursor-pointer"><Trash2 className="h-3 w-3" /></button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 2. Selected Object Properties Inspector */}
          {selectedBlock && (
            <div className="rounded-xl border-2 border-[#b8864b] bg-white p-3.5 space-y-2.5 shadow-sm">
              <div className="flex items-center justify-between">
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#926632]">Edit Selected {selectedBlock.type}</h4>
                <button type="button" onClick={() => deleteBlock(selectedBlock.id)} className="inline-flex items-center gap-1 rounded border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-700 cursor-pointer"><Trash2 className="h-3 w-3" /> Delete</button>
              </div>

              <label className="block">
                <span className="font-semibold text-[#7a7f84]">Position / Placement</span>
                <select value={selectedBlock.placement} onChange={(e) => updateBlock(selectedBlock.id, { placement: e.target.value as DocBlockPlacement })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-2.5 py-1.5 font-semibold">
                  {PLACEMENT_OPTIONS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                </select>
              </label>

              {selectedBlock.type === 'box' && (
                <label className="block">
                  <span className="font-semibold text-[#7a7f84]">Box Title</span>
                  <input value={selectedBlock.title || ''} onChange={(e) => updateBlock(selectedBlock.id, { title: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-2.5 py-1.5" />
                </label>
              )}

              {selectedBlock.type === 'image' ? (
                <div className="space-y-1.5">
                  <div className="flex gap-2 items-end">
                    <label className="block flex-1">
                      <span className="font-semibold text-[#7a7f84]">Image / Stamp URL</span>
                      <input value={selectedBlock.content} onChange={(e) => updateBlock(selectedBlock.id, { content: e.target.value })} placeholder="https://... or upload" className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-2.5 py-1.5" />
                    </label>
                    <label className="inline-flex h-[30px] cursor-pointer items-center gap-1 rounded-lg border border-[#e5dfd5] bg-white px-2.5 font-semibold hover:bg-[#faf8f4]"><Upload className="h-3 w-3" /> Upload<input type="file" accept="image/*" hidden onChange={(e) => handleBlockImageUpload(e, selectedBlock.id)} /></label>
                  </div>
                  <label className="block">
                    <span className="font-semibold text-[#7a7f84]">Width: {selectedBlock.widthPx || 110}px</span>
                    <input type="range" min={36} max={360} value={selectedBlock.widthPx || 110} onChange={(e) => updateBlock(selectedBlock.id, { widthPx: Number(e.target.value) })} className="w-full" />
                  </label>
                </div>
              ) : selectedBlock.type !== 'divider' ? (
                <label className="block">
                  <span className="font-semibold text-[#7a7f84]">Text / Stamp Content</span>
                  <textarea rows={2} value={selectedBlock.content} onChange={(e) => updateBlock(selectedBlock.id, { content: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-2.5 py-1.5" />
                </label>
              ) : null}

              <div className="grid grid-cols-3 gap-2">
                <label className="block">
                  <span className="font-semibold text-[#7a7f84]">Align</span>
                  <div className="mt-1 flex rounded-lg border border-[#e5dfd5] overflow-hidden">
                    {(['left', 'center', 'right'] as const).map((a) => (
                      <button key={a} type="button" onClick={() => updateBlock(selectedBlock.id, { align: a })} className={`flex-1 py-1 grid place-items-center cursor-pointer ${selectedBlock.align === a ? 'bg-[#141618] text-white' : 'bg-[#faf8f4]'}`}>
                        {a === 'left' ? <AlignLeft className="h-3.5 w-3.5" /> : a === 'center' ? <AlignCenter className="h-3.5 w-3.5" /> : <AlignRight className="h-3.5 w-3.5" />}
                      </button>
                    ))}
                  </div>
                </label>
                <label className="block">
                  <span className="font-semibold text-[#7a7f84]">{selectedBlock.type === 'divider' ? 'Thickness' : 'Size (px)'}</span>
                  <input type="number" min={1} max={64} value={selectedBlock.fontSize} onChange={(e) => updateBlock(selectedBlock.id, { fontSize: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-2 py-1" />
                </label>
                <label className="block">
                  <span className="font-semibold text-[#7a7f84]">Rotate (°)</span>
                  <input type="number" min={-90} max={90} value={selectedBlock.rotate || 0} onChange={(e) => updateBlock(selectedBlock.id, { rotate: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-2 py-1" />
                </label>
              </div>

              <div className="grid grid-cols-3 gap-2 items-end">
                <label className="block"><span className="font-semibold text-[#7a7f84]">Color</span><input type="color" value={selectedBlock.color || '#141618'} onChange={(e) => updateBlock(selectedBlock.id, { color: e.target.value })} className="mt-1 h-7 w-full rounded border border-[#e5dfd5] cursor-pointer" /></label>
                <label className="block"><span className="font-semibold text-[#7a7f84]">Bg Fill</span><input type="color" value={selectedBlock.bgColor && selectedBlock.bgColor.startsWith('#') ? selectedBlock.bgColor : '#faf4ea'} onChange={(e) => updateBlock(selectedBlock.id, { bgColor: e.target.value })} className="mt-1 h-7 w-full rounded border border-[#e5dfd5] cursor-pointer" /></label>
                <label className="block"><span className="font-semibold text-[#7a7f84]">Opacity</span><input type="range" min={0.1} max={1} step={0.05} value={selectedBlock.opacity ?? 1} onChange={(e) => updateBlock(selectedBlock.id, { opacity: Number(e.target.value) })} className="w-full" /></label>
              </div>

              <div className="flex flex-wrap gap-3 pt-1">
                {selectedBlock.type !== 'image' && selectedBlock.type !== 'divider' && (
                  <>
                    <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer"><input type="checkbox" checked={Boolean(selectedBlock.bold)} onChange={(e) => updateBlock(selectedBlock.id, { bold: e.target.checked })} className="accent-[#b8864b]" /> Bold</label>
                    <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer"><input type="checkbox" checked={Boolean(selectedBlock.italic)} onChange={(e) => updateBlock(selectedBlock.id, { italic: e.target.checked })} className="accent-[#b8864b]" /> Italic</label>
                  </>
                )}
                <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer"><input type="checkbox" checked={Boolean(selectedBlock.bordered)} onChange={(e) => updateBlock(selectedBlock.id, { bordered: e.target.checked })} className="accent-[#b8864b]" /> Border</label>
              </div>

              {selectedBlock.placement === 'floating' && (
                <div className="grid grid-cols-2 gap-2 rounded-lg bg-[#faf8f4] p-2.5 border border-[#efeae1]">
                  <label className="block"><span className="font-semibold text-[#7a7f84]">Left Position: {selectedBlock.x ?? 35}%</span><input type="range" min={0} max={90} value={selectedBlock.x ?? 35} onChange={(e) => updateBlock(selectedBlock.id, { x: Number(e.target.value) })} className="w-full" /></label>
                  <label className="block"><span className="font-semibold text-[#7a7f84]">Top Position: {selectedBlock.y ?? 35}%</span><input type="range" min={0} max={90} value={selectedBlock.y ?? 35} onChange={(e) => updateBlock(selectedBlock.id, { y: Number(e.target.value) })} className="w-full" /></label>
                </div>
              )}
            </div>
          )}

          {/* 3. Header Title Position (Left / Right Compact / Stacked / Center) */}
          {previewType !== 'EWAY_BILL' && (
            <div className="rounded-xl border border-[#e5dfd5] bg-[#faf8f4] p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#926632]">Header Info Position</h3>
                <span className="text-[10px] text-[#7a7f84]">Doc #, Date & Badge</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {([
                  { id: 'split-right', label: 'Right Side' },
                  { id: 'split-left', label: 'Left Side' },
                  { id: 'stacked', label: 'Below' },
                  { id: 'centered', label: 'Centered' }
                ] as Array<{ id: DocHeaderLayout; label: string }>).map((opt) => {
                  const active = (activeDocCfg.headerLayout || 'split-right') === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateDocCfg({ headerLayout: opt.id })}
                      className={`rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition cursor-pointer ${
                        active
                          ? 'border-[#141618] bg-[#141618] text-white'
                          : 'border-[#e5dfd5] bg-white text-[#4e5358] hover:border-[#b8864b]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 4. Section Order (Tax Invoice vertical reordering) */}
          {previewType === 'TAX_INVOICE' && (
            <div className="rounded-xl border border-[#e5dfd5] bg-[#faf8f4] p-3.5 space-y-1.5">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#926632]">Section Order (Move Sections Up / Down)</h3>
              {sectionOrder.map((key, idx) => (
                <div key={key} className="flex items-center justify-between rounded-lg border border-[#efeae1] bg-white px-3 py-1.5">
                  <span className="font-semibold">{idx + 1}. {SECTION_LABELS[key]}</span>
                  <div className="flex gap-1">
                    <button type="button" disabled={idx === 0} onClick={() => moveSection(idx, -1)} className="rounded border border-[#e5dfd5] p-1 disabled:opacity-30 cursor-pointer hover:bg-[#faf8f4]" title="Move up"><ArrowUp className="h-3 w-3" /></button>
                    <button type="button" disabled={idx === sectionOrder.length - 1} onClick={() => moveSection(idx, 1)} className="rounded border border-[#e5dfd5] p-1 disabled:opacity-30 cursor-pointer hover:bg-[#faf8f4]" title="Move down"><ArrowDown className="h-3 w-3" /></button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* 4. Active Document Type Content */}
          <div className="rounded-xl border border-[#e5d4b7] bg-[#faf4ea] p-3.5 space-y-2.5">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#926632]">{DOC_TYPE_META[previewType].label} — Specific Content</h3>
            <label className="block"><span className="font-semibold text-[#7a7f84]">Header Subtitle / Legal Banner</span><input value={activeDocCfg.subtitle} onChange={(e) => updateDocCfg({ subtitle: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-white px-3 py-1.5" /></label>
            <label className="block"><span className="font-semibold text-[#7a7f84]">Validity / Copy / Status Badge</span><input value={activeDocCfg.validityLabel} onChange={(e) => updateDocCfg({ validityLabel: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-white px-3 py-1.5" /></label>
            <label className="block"><span className="font-semibold text-[#7a7f84]">Declaration / Schedule / Intro Note</span><textarea rows={2} value={activeDocCfg.extraNote} onChange={(e) => updateDocCfg({ extraNote: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-white px-3 py-1.5" /></label>
            <label className="block"><span className="font-semibold text-[#7a7f84]">{DOC_TYPE_META[previewType].label} Terms & Conditions</span><textarea rows={3} value={activeDocCfg.terms} onChange={(e) => updateDocCfg({ terms: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-white px-3 py-1.5" /></label>
          </div>

          {/* 5. Shared Company Identity & GST */}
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

          {/* 6. Theme & Visibility */}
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

        {/* Right Interactive Live Canvas */}
        <div className="lg:col-span-7 space-y-3 lg:sticky lg:top-20">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e5dfd5] bg-white px-4 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex rounded-lg border border-[#e5dfd5] p-0.5 font-semibold">
                <button
                  type="button"
                  onClick={() => setEditMode(true)}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 cursor-pointer ${editMode ? 'bg-[#b8864b] text-white' : ''}`}
                >
                  <Pencil className="h-3 w-3" /> Edit Mode
                </button>
                <button
                  type="button"
                  onClick={() => { setEditMode(false); setSelectedBlockId(null); }}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 cursor-pointer ${!editMode ? 'bg-[#141618] text-white' : ''}`}
                >
                  <Eye className="h-3 w-3" /> Preview
                </button>
              </div>
              <span className="font-bold text-[#4e5358]">{DOC_TYPE_META[previewType].label}</span>
            </div>
            <select value={taxMode} onChange={(e) => setTaxMode(e.target.value as 'INTRA' | 'INTER')} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-2.5 py-1 font-semibold">
              <option value="INTRA">CGST + SGST (Intra-State)</option>
              <option value="INTER">IGST (Inter-State)</option>
            </select>
          </div>

          {editMode && (
            <p className="rounded-lg border border-[#e2d1b6] bg-[#faf4ea] px-3 py-1.5 text-[11px] text-[#7c5627]">
              <strong>Visual Edit Mode ON:</strong> Click any custom object to edit it, or <strong>drag floating stamps / watermarks / seals</strong> directly on the page. Use <strong>Header Info Position</strong> to place the Doc #/Date block on the <strong>Right, Left, Below, or Center</strong>, and <strong>Section Order ↑/↓</strong> to reorder sections.
            </p>
          )}

          <BillingDocumentPreview
            doc={sampleDoc}
            template={draft}
            currency={settings.currency}
            editMode={editMode}
            selectedBlockId={selectedBlockId}
            onSelectBlock={setSelectedBlockId}
            onUpdateBlock={updateBlock}
            onDeleteBlock={deleteBlock}
          />
        </div>
      </div>
    </div>
  );
}
