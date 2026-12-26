import { useState } from 'react';
import {
  Save, RotateCcw, Upload, Plus, Trash2, Eye, Type, Image as ImageIcon,
  Palette, Layout, Navigation, MessageSquare, ExternalLink, Phone, Mail, MapPin, Check
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { DEMO_PAGE_CONTENT } from '../lib/demoData';
import type { Category, PageContent } from '../types';
import { apiRequest } from '../lib/api';

const PRESET_IMAGES = [
  '/assets/hero-container.jpg',
  '/assets/home-container.jpg',
  '/assets/mall-container.jpg',
  '/assets/office-container.jpg',
  '/assets/terrace-bar.jpg',
  '/assets/coffee-kiosk.jpg',
  '/assets/meeting-suite.jpg',
  '/assets/garden-pavilion.jpg'
];

type SectionKey = 'brand' | 'hero' | 'menus' | 'categories' | 'sections' | 'theme';

function readFileAsCompressedDataUrl(file: File, preserveAlpha = false): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const raw = String(ev.target?.result || '');
      if (preserveAlpha && file.type === 'image/svg+xml') {
        resolve(raw);
        return;
      }
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxW = preserveAlpha ? 400 : 1280;
        const scale = Math.min(1, maxW / img.width);
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(preserveAlpha ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = reject;
      img.src = raw;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function getBtnRadius(radius: PageContent['theme']['buttonRadius']) {
  if (radius === 'sharp') return 'rounded-md';
  if (radius === 'rounded') return 'rounded-xl';
  return 'rounded-full';
}

export default function PageDesignerEditor() {
  const {
    pageContent, settings, categories, demoMode,
    savePageContent, setLocalSettings, setLocalCategories, toast
  } = useStore();

  const [section, setSection] = useState<SectionKey>('brand');
  const [draft, setDraft] = useState<PageContent>(pageContent);
  const [brandDraft, setBrandDraft] = useState({
    storeName: settings.storeName,
    announcement: settings.announcement,
    showAnnouncement: settings.showAnnouncement,
    contactEmail: settings.contactEmail,
    contactPhone: settings.contactPhone,
    address: settings.address,
    footerNote: settings.footerNote
  });
  const [catDrafts, setCatDrafts] = useState<Category[]>(categories);
  const [saving, setSaving] = useState(false);

  const handlePublish = async () => {
    setSaving(true);
    try {
      await savePageContent(draft);
      if (!demoMode) {
        await apiRequest('/api/store/settings', { method: 'PATCH', body: JSON.stringify(brandDraft) });
        for (const c of catDrafts) {
          await apiRequest(`/api/store/categories/${c.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ name: c.name, description: c.description, image: c.image })
          });
        }
      }
      setLocalSettings((prev) => ({
        ...prev,
        ...brandDraft,
        accentColor: draft.theme.accentColor
      }));
      setLocalCategories(catDrafts);
      toast('Website design published live!', 'success');
    } catch (err: any) {
      toast(err.message || 'Could not publish changes.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const uploadImage = async (e: React.ChangeEvent<HTMLInputElement>, onDone: (dataUrl: string) => void, preserveAlpha = false) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await readFileAsCompressedDataUrl(file, preserveAlpha);
      onDone(url);
      toast(preserveAlpha ? 'Logo uploaded — click Publish Changes to save live!' : 'Image loaded — click Publish to save live!', 'info');
    } catch {
      toast('Could not read image file.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const tabs: Array<{ id: SectionKey; label: string; previewTitle: string; icon: typeof Type }> = [
    { id: 'brand', label: 'Brand & Footer', previewTitle: 'Live Header, Announcement & Footer Preview', icon: Layout },
    { id: 'menus', label: 'Header Menus', previewTitle: 'Live Navigation Bar Preview', icon: Navigation },
    { id: 'hero', label: 'Hero Banner & Image', previewTitle: 'Live Hero Banner Preview', icon: ImageIcon },
    { id: 'categories', label: 'Category Cards', previewTitle: 'Live Category Pills & Cards Preview', icon: Layout },
    { id: 'sections', label: 'Page Texts & Pillars', previewTitle: 'Live Storefront Text, Pillars, Quote & Reviews Preview', icon: MessageSquare },
    { id: 'theme', label: 'Colors & Fonts', previewTitle: 'Live Theme, Fonts & Components Preview', icon: Palette }
  ];

  const activeTabMeta = tabs.find((t) => t.id === section)!;
  const rCls = getBtnRadius(draft.theme.buttonRadius);

  return (
    <div className="space-y-4">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e5dfd5] bg-white px-5 py-3.5 shadow-sm">
        <div>
          <h2 className="font-display text-2xl font-bold">Website Designer Studio</h2>
          <p className="text-xs text-[#7a7f84]">Select any tab below — the live preview automatically updates to show the exact affected section.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a href="/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-[#e5dfd5] px-3 py-2 text-xs font-semibold hover:bg-[#f2eee7]">
            <ExternalLink className="h-3.5 w-3.5" /> Open Storefront
          </a>
          <button
            type="button"
            onClick={() => { setDraft(DEMO_PAGE_CONTENT); toast('Draft reset to defaults (click Publish to apply)', 'info'); }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#e5dfd5] px-3 py-2 text-xs font-semibold hover:bg-[#f2eee7] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handlePublish}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#b8864b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#926632] disabled:opacity-50 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" /> {saving ? 'Publishing...' : 'Publish Changes'}
          </button>
        </div>
      </div>

      {/* Section Switcher */}
      <div className="flex flex-wrap gap-1.5">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setSection(id)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
              section === id ? 'bg-[#141618] text-white' : 'border border-[#e5dfd5] bg-white text-[#4e5358] hover:border-[#b8864b]'
            }`}
          >
            <Icon className="h-3.5 w-3.5" /> {label}
          </button>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
        {/* Editor Form */}
        <div className="rounded-xl border border-[#e5dfd5] bg-white p-5 space-y-4 text-xs">
          {section === 'brand' && (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block"><span className="font-bold text-[#7a7f84]">Website Header / Brand Name</span><input value={brandDraft.storeName} onChange={(e) => setBrandDraft({ ...brandDraft, storeName: e.target.value })} placeholder="e.g. Aditya Decor" className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 font-semibold" /><span className="mt-0.5 block text-[10px] text-[#7a7f84]">Shown in header, footer, portals & browser tab title.</span></label>
                <label className="block"><span className="font-bold text-[#7a7f84]">Header Subtext / Logo Subtitle</span><input value={draft.brandSubtext} onChange={(e) => setDraft({ ...draft, brandSubtext: e.target.value })} placeholder="e.g. Decor Containers" className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
              </div>
              <div className="grid gap-3 sm:grid-cols-[100px_1fr]">
                <label className="block"><span className="font-bold text-[#7a7f84]">Logo Letter</span><input maxLength={2} value={draft.brandLogoLetter} onChange={(e) => setDraft({ ...draft, brandLogoLetter: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 text-center font-bold" /></label>
                <label className="block">
                  <span className="font-bold text-[#7a7f84]">Website Logo (Upload PNG/JPG/SVG or paste URL)</span>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    {draft.brandLogoUrl ? (
                      <img src={draft.brandLogoUrl} alt="Logo" className="h-9 w-9 shrink-0 rounded-lg border border-[#e5dfd5] bg-white object-contain p-0.5" />
                    ) : (
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-sm font-bold text-[#e4c192]" style={{ background: draft.theme.inkColor, fontFamily: draft.theme.displayFont }}>{draft.brandLogoLetter || 'A'}</span>
                    )}
                    <input value={draft.brandLogoUrl} onChange={(e) => setDraft({ ...draft, brandLogoUrl: e.target.value })} placeholder="https://... or click Upload Logo" className="flex-1 min-w-[140px] rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#141618] px-3 py-2 font-semibold text-white hover:bg-[#926632]">
                      <Upload className="h-3.5 w-3.5" /> Upload Logo
                      <input type="file" accept="image/*" hidden onChange={(e) => uploadImage(e, (url) => setDraft({ ...draft, brandLogoUrl: url }), true)} />
                    </label>
                    {draft.brandLogoUrl && (
                      <button type="button" onClick={() => setDraft({ ...draft, brandLogoUrl: '' })} className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-2 font-semibold text-red-700 hover:bg-red-100 cursor-pointer">
                        Remove
                      </button>
                    )}
                  </div>
                </label>
              </div>
              <label className="block"><span className="font-bold text-[#7a7f84]">Top Announcement Bar</span><input value={brandDraft.announcement} onChange={(e) => setBrandDraft({ ...brandDraft, announcement: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
              <label className="inline-flex items-center gap-2 font-semibold"><input type="checkbox" checked={brandDraft.showAnnouncement} onChange={(e) => setBrandDraft({ ...brandDraft, showAnnouncement: e.target.checked })} /> Show announcement bar</label>
              <div className="grid gap-3 sm:grid-cols-2 border-t border-[#efeae1] pt-3">
                <label className="block"><span className="font-bold text-[#7a7f84]">Contact Email</span><input value={brandDraft.contactEmail} onChange={(e) => setBrandDraft({ ...brandDraft, contactEmail: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
                <label className="block"><span className="font-bold text-[#7a7f84]">Contact Phone</span><input value={brandDraft.contactPhone} onChange={(e) => setBrandDraft({ ...brandDraft, contactPhone: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
              </div>
              <label className="block"><span className="font-bold text-[#7a7f84]">Showroom Address</span><input value={brandDraft.address} onChange={(e) => setBrandDraft({ ...brandDraft, address: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
              <label className="block"><span className="font-bold text-[#7a7f84]">Footer Copyright Text</span><input value={brandDraft.footerNote} onChange={(e) => setBrandDraft({ ...brandDraft, footerNote: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
            </>
          )}

          {section === 'menus' && (
            <>
              <div className="rounded-xl border border-[#e2d1b6] bg-[#faf4ea] p-3.5 space-y-2.5">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#926632]">Website Header Identity</h3>
                <div className="grid gap-2.5 sm:grid-cols-[1fr_1fr_80px]">
                  <label className="block">
                    <span className="font-bold text-[#7a7f84]">Website Header Name *</span>
                    <input value={brandDraft.storeName} onChange={(e) => setBrandDraft({ ...brandDraft, storeName: e.target.value })} placeholder="e.g. Aditya Decor" className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-white px-3 py-2 font-semibold" />
                  </label>
                  <label className="block">
                    <span className="font-bold text-[#7a7f84]">Header Subtext</span>
                    <input value={draft.brandSubtext} onChange={(e) => setDraft({ ...draft, brandSubtext: e.target.value })} placeholder="e.g. Decor Containers" className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-white px-3 py-2" />
                  </label>
                  <label className="block">
                    <span className="font-bold text-[#7a7f84]">Monogram</span>
                    <input maxLength={2} value={draft.brandLogoLetter} onChange={(e) => setDraft({ ...draft, brandLogoLetter: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-white px-2 py-2 text-center font-bold" />
                  </label>
                </div>
                <div className="flex flex-wrap items-center gap-2.5 border-t border-[#e2d1b6]/70 pt-2.5">
                  {draft.brandLogoUrl ? (
                    <img src={draft.brandLogoUrl} alt="Website Logo" className="h-10 w-10 shrink-0 rounded-lg border border-[#e5dfd5] bg-white object-contain p-0.5" />
                  ) : (
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg text-base font-bold text-[#e4c192]" style={{ background: draft.theme.inkColor, fontFamily: draft.theme.displayFont }}>{draft.brandLogoLetter || 'A'}</span>
                  )}
                  <input
                    value={draft.brandLogoUrl}
                    onChange={(e) => setDraft({ ...draft, brandLogoUrl: e.target.value })}
                    placeholder="Paste logo URL or upload PNG / JPG / SVG"
                    className="flex-1 min-w-[160px] rounded-lg border border-[#e5dfd5] bg-white px-3 py-2"
                  />
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#141618] px-3.5 py-2 font-semibold text-white hover:bg-[#926632]">
                    <Upload className="h-3.5 w-3.5" /> Upload Logo
                    <input type="file" accept="image/*" hidden onChange={(e) => uploadImage(e, (url) => setDraft({ ...draft, brandLogoUrl: url }), true)} />
                  </label>
                  {draft.brandLogoUrl && (
                    <button
                      type="button"
                      onClick={() => setDraft({ ...draft, brandLogoUrl: '' })}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-2 font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Remove
                    </button>
                  )}
                </div>
              </div>
              <div className="flex items-center justify-between pt-1">
                <h3 className="text-sm font-bold">Navbar Menu Items</h3>
                <button
                  type="button"
                  onClick={() => setDraft({ ...draft, navItems: [...draft.navItems, { label: 'New Link', href: '#catalog', visible: true }] })}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#141618] px-3 py-1.5 font-semibold text-white cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Menu Link
                </button>
              </div>
              <div className="space-y-2.5">
                {draft.navItems.map((item, idx) => (
                  <div key={idx} className="grid grid-cols-[1fr_1fr_auto_auto] items-center gap-2 rounded-lg border border-[#e5dfd5] bg-[#faf8f4] p-2.5">
                    <input value={item.label} onChange={(e) => {
                      const next = [...draft.navItems]; next[idx] = { ...next[idx], label: e.target.value }; setDraft({ ...draft, navItems: next });
                    }} className="rounded border border-[#e5dfd5] bg-white px-2.5 py-1.5" placeholder="Label" />
                    <input value={item.href} onChange={(e) => {
                      const next = [...draft.navItems]; next[idx] = { ...next[idx], href: e.target.value }; setDraft({ ...draft, navItems: next });
                    }} className="rounded border border-[#e5dfd5] bg-white px-2.5 py-1.5" placeholder="#catalog" />
                    <label className="inline-flex items-center gap-1 font-semibold"><input type="checkbox" checked={item.visible} onChange={(e) => {
                      const next = [...draft.navItems]; next[idx] = { ...next[idx], visible: e.target.checked }; setDraft({ ...draft, navItems: next });
                    }} /> Show</label>
                    <button type="button" onClick={() => setDraft({ ...draft, navItems: draft.navItems.filter((_, i) => i !== idx) })} className="rounded border border-red-200 bg-red-50 p-1.5 text-red-700"><Trash2 className="h-3.5 w-3.5" /></button>
                  </div>
                ))}
              </div>
            </>
          )}

          {section === 'hero' && (
            <>
              <label className="block"><span className="font-bold text-[#7a7f84]">Hero Eyebrow</span><input value={draft.heroEyebrow} onChange={(e) => setDraft({ ...draft, heroEyebrow: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
              <label className="block"><span className="font-bold text-[#7a7f84]">Hero Headline</span><input value={draft.heroTitle} onChange={(e) => setDraft({ ...draft, heroTitle: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 font-semibold" /></label>
              <label className="block"><span className="font-bold text-[#7a7f84]">Hero Subheadline</span><textarea rows={3} value={draft.heroSubtitle} onChange={(e) => setDraft({ ...draft, heroSubtitle: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block"><span className="font-bold text-[#7a7f84]">Primary Button Label</span><input value={draft.heroPrimaryCta} onChange={(e) => setDraft({ ...draft, heroPrimaryCta: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
                <label className="block"><span className="font-bold text-[#7a7f84]">Secondary Button Label</span><input value={draft.heroSecondaryCta} onChange={(e) => setDraft({ ...draft, heroSecondaryCta: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
              </div>
              <div>
                <span className="font-bold text-[#7a7f84]">Hero Background Image (URL, Upload, or Preset)</span>
                <div className="mt-1 flex gap-2">
                  <input value={draft.heroImage} onChange={(e) => setDraft({ ...draft, heroImage: e.target.value })} className="flex-1 rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#e5dfd5] px-3 py-2 font-semibold hover:bg-[#f2eee7]">
                    <Upload className="h-3.5 w-3.5" /> Upload Image
                    <input type="file" accept="image/*" hidden onChange={(e) => uploadImage(e, (url) => setDraft({ ...draft, heroImage: url }))} />
                  </label>
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {PRESET_IMAGES.map((src) => (
                    <button key={src} type="button" onClick={() => setDraft({ ...draft, heroImage: src })} className={`h-12 w-16 overflow-hidden rounded-lg border-2 ${draft.heroImage === src ? 'border-[#b8864b]' : 'border-transparent'}`}>
                      <img src={src} alt="preset" className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              </div>
              <div className="border-t border-[#efeae1] pt-3">
                <span className="font-bold text-[#7a7f84]">Hero Stat Cards</span>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {draft.heroStats.map((st, idx) => (
                    <div key={idx} className="grid grid-cols-[90px_1fr] gap-2">
                      <input value={st.value} onChange={(e) => {
                        const next = [...draft.heroStats]; next[idx] = { ...next[idx], value: e.target.value }; setDraft({ ...draft, heroStats: next });
                      }} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-2.5 py-1.5 font-bold" />
                      <input value={st.label} onChange={(e) => {
                        const next = [...draft.heroStats]; next[idx] = { ...next[idx], label: e.target.value }; setDraft({ ...draft, heroStats: next });
                      }} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-2.5 py-1.5" />
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {section === 'categories' && (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block"><span className="font-bold text-[#7a7f84]">Section Eyebrow</span><input value={draft.categoriesEyebrow} onChange={(e) => setDraft({ ...draft, categoriesEyebrow: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
                <label className="block"><span className="font-bold text-[#7a7f84]">Section Title</span><input value={draft.categoriesTitle} onChange={(e) => setDraft({ ...draft, categoriesTitle: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
              </div>
              <div className="space-y-3 border-t border-[#efeae1] pt-3">
                {catDrafts.map((c, idx) => (
                  <div key={c.id} className="grid gap-3 rounded-xl border border-[#e5dfd5] bg-[#faf8f4] p-3 sm:grid-cols-[110px_1fr]">
                    <div className="space-y-1.5">
                      <img src={c.image} alt={c.name} className="h-20 w-full rounded-lg object-cover border border-[#e5dfd5]" />
                      <label className="block cursor-pointer rounded bg-white border border-[#e5dfd5] py-1 text-center text-[11px] font-semibold hover:bg-[#f2eee7]">
                        Change Photo
                        <input type="file" accept="image/*" hidden onChange={(e) => uploadImage(e, (url) => {
                          const next = [...catDrafts]; next[idx] = { ...next[idx], image: url }; setCatDrafts(next);
                        })} />
                      </label>
                    </div>
                    <div className="space-y-2">
                      <input value={c.name} onChange={(e) => {
                        const next = [...catDrafts]; next[idx] = { ...next[idx], name: e.target.value }; setCatDrafts(next);
                      }} className="w-full rounded-lg border border-[#e5dfd5] bg-white px-2.5 py-1.5 font-bold" />
                      <input value={c.description} onChange={(e) => {
                        const next = [...catDrafts]; next[idx] = { ...next[idx], description: e.target.value }; setCatDrafts(next);
                      }} className="w-full rounded-lg border border-[#e5dfd5] bg-white px-2.5 py-1.5" />
                      <input value={c.image} onChange={(e) => {
                        const next = [...catDrafts]; next[idx] = { ...next[idx], image: e.target.value }; setCatDrafts(next);
                      }} placeholder="Image URL" className="w-full rounded-lg border border-[#e5dfd5] bg-white px-2.5 py-1.5 text-[11px]" />
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {section === 'sections' && (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block"><span className="font-bold text-[#7a7f84]">Catalog Eyebrow</span><input value={draft.catalogEyebrow} onChange={(e) => setDraft({ ...draft, catalogEyebrow: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
                <label className="block"><span className="font-bold text-[#7a7f84]">Catalog Title</span><input value={draft.catalogTitle} onChange={(e) => setDraft({ ...draft, catalogTitle: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
              </div>
              <label className="block"><span className="font-bold text-[#7a7f84]">Catalog Subtitle</span><input value={draft.catalogSubtitle} onChange={(e) => setDraft({ ...draft, catalogSubtitle: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
              <div className="border-t border-[#efeae1] pt-3 space-y-2">
                <span className="font-bold text-[#7a7f84]">4 Feature Pillar Cards</span>
                {draft.pillars.map((pl, idx) => (
                  <div key={idx} className="grid gap-2 sm:grid-cols-2">
                    <input value={pl.title} onChange={(e) => {
                      const next = [...draft.pillars]; next[idx] = { ...next[idx], title: e.target.value }; setDraft({ ...draft, pillars: next });
                    }} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-1.5 font-semibold" />
                    <input value={pl.desc} onChange={(e) => {
                      const next = [...draft.pillars]; next[idx] = { ...next[idx], desc: e.target.value }; setDraft({ ...draft, pillars: next });
                    }} className="rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-1.5" />
                  </div>
                ))}
              </div>
              <div className="border-t border-[#efeae1] pt-3 space-y-2">
                <span className="font-bold text-[#7a7f84]">Custom Quote Banner</span>
                <input value={draft.quoteEyebrow} onChange={(e) => setDraft({ ...draft, quoteEyebrow: e.target.value })} className="w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" placeholder="Eyebrow" />
                <input value={draft.quoteTitle} onChange={(e) => setDraft({ ...draft, quoteTitle: e.target.value })} className="w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 font-semibold" />
                <textarea rows={2} value={draft.quoteSubtitle} onChange={(e) => setDraft({ ...draft, quoteSubtitle: e.target.value })} className="w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
                <input value={draft.quoteButtonText} onChange={(e) => setDraft({ ...draft, quoteButtonText: e.target.value })} className="w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" placeholder="Button label" />
              </div>
              <div className="border-t border-[#efeae1] pt-3 grid gap-3 sm:grid-cols-2">
                <label className="block"><span className="font-bold text-[#7a7f84]">Reviews Eyebrow</span><input value={draft.reviewsEyebrow} onChange={(e) => setDraft({ ...draft, reviewsEyebrow: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
                <label className="block"><span className="font-bold text-[#7a7f84]">Reviews Title</span><input value={draft.reviewsTitle} onChange={(e) => setDraft({ ...draft, reviewsTitle: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
              </div>
            </>
          )}

          {section === 'theme' && (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <label className="block"><span className="font-bold text-[#7a7f84]">Primary Accent</span><input type="color" value={draft.theme.accentColor} onChange={(e) => setDraft({ ...draft, theme: { ...draft.theme, accentColor: e.target.value } })} className="mt-1 h-11 w-full rounded-lg border border-[#e5dfd5] p-1" /></label>
                <label className="block"><span className="font-bold text-[#7a7f84]">Page Background</span><input type="color" value={draft.theme.canvasColor} onChange={(e) => setDraft({ ...draft, theme: { ...draft.theme, canvasColor: e.target.value } })} className="mt-1 h-11 w-full rounded-lg border border-[#e5dfd5] p-1" /></label>
                <label className="block"><span className="font-bold text-[#7a7f84]">Dark Surface / Text</span><input type="color" value={draft.theme.inkColor} onChange={(e) => setDraft({ ...draft, theme: { ...draft.theme, inkColor: e.target.value } })} className="mt-1 h-11 w-full rounded-lg border border-[#e5dfd5] p-1" /></label>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="font-bold text-[#7a7f84]">Display Heading Font</span>
                  <select value={draft.theme.displayFont} onChange={(e) => setDraft({ ...draft, theme: { ...draft.theme, displayFont: e.target.value } })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2">
                    <option value="Cormorant Garamond">Cormorant Garamond (Luxury Serif)</option>
                    <option value="Georgia">Georgia (Classic Serif)</option>
                    <option value="Plus Jakarta Sans">Plus Jakarta Sans (Modern Sans)</option>
                  </select>
                </label>
                <label className="block">
                  <span className="font-bold text-[#7a7f84]">Button Style</span>
                  <select value={draft.theme.buttonRadius} onChange={(e) => setDraft({ ...draft, theme: { ...draft.theme, buttonRadius: e.target.value as PageContent['theme']['buttonRadius'] } })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2">
                    <option value="pill">Pill (Rounded Full)</option>
                    <option value="rounded">Modern Rounded</option>
                    <option value="sharp">Architectural Sharp</option>
                  </select>
                </label>
              </div>
            </div>
          )}
        </div>

        {/* Dynamic Context-Aware Live Preview — changes to match selected tab & affected objects! */}
        <div className="rounded-xl border border-[#e5dfd5] bg-white overflow-hidden shadow-sm self-start sticky top-20">
          <div className="flex items-center justify-between gap-2 border-b border-[#e5dfd5] bg-[#faf8f4] px-4 py-2.5">
            <span className="flex items-center gap-2 text-xs font-bold text-[#4e5358]">
              <Eye className="h-4 w-4 text-[#b8864b]" /> {activeTabMeta.previewTitle}
            </span>
            <span className="rounded-full bg-[#f5ecdf] px-2 py-0.5 text-[10px] font-bold uppercase text-[#926632]">{section}</span>
          </div>

          <div className="p-4 space-y-3" style={{ background: draft.theme.canvasColor, color: draft.theme.inkColor }}>
            {/* 1. BRAND & FOOTER PREVIEW */}
            {section === 'brand' && (
              <div className="space-y-3">
                {/* Announcement */}
                <div className={`rounded-lg px-3 py-2 text-center text-[11px] text-[#f4efe6] transition ${brandDraft.showAnnouncement ? 'opacity-100' : 'opacity-40 line-through'}`} style={{ background: draft.theme.inkColor }}>
                  {brandDraft.announcement || 'Announcement bar empty'}
                  {!brandDraft.showAnnouncement && <span className="ml-2 rounded bg-white/20 px-1.5 py-0.5 text-[9px] not-italic no-underline">HIDDEN</span>}
                </div>

                {/* Header Brand */}
                <div className="flex items-center justify-between rounded-xl border border-[#e5dfd5] bg-white px-4 py-3 shadow-xs">
                  <div className="flex items-center gap-2.5">
                    {draft.brandLogoUrl ? (
                      <img src={draft.brandLogoUrl} alt="logo" className="h-9 w-9 rounded-lg object-cover border border-[#e5dfd5]" />
                    ) : (
                      <div className="grid h-9 w-9 place-items-center rounded-lg text-base font-bold text-[#e4c192]" style={{ background: draft.theme.inkColor, fontFamily: draft.theme.displayFont }}>
                        {draft.brandLogoLetter || 'A'}
                      </div>
                    )}
                    <div className="leading-tight">
                      <p className="text-lg font-bold" style={{ fontFamily: draft.theme.displayFont }}>{brandDraft.storeName || 'Store Name'}</p>
                      <p className="text-[9px] uppercase tracking-widest text-[#7a7f84]">{draft.brandSubtext}</p>
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    <span className={`${rCls} border border-[#e5dfd5] px-2.5 py-1 text-[10px] font-semibold`}>Login</span>
                    <span className={`${rCls} px-2.5 py-1 text-[10px] font-semibold text-white`} style={{ background: draft.theme.accentColor }}>Sign Up</span>
                  </div>
                </div>

                {/* Contact Card */}
                <div className="rounded-xl border border-[#e5dfd5] bg-white p-3.5 text-xs space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: draft.theme.accentColor }}>Contact Details Shown on Storefront</p>
                  <p className="flex items-center gap-2"><Phone className="h-3.5 w-3.5" style={{ color: draft.theme.accentColor }} /> {brandDraft.contactPhone || '—'}</p>
                  <p className="flex items-center gap-2"><Mail className="h-3.5 w-3.5" style={{ color: draft.theme.accentColor }} /> {brandDraft.contactEmail || '—'}</p>
                  <p className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5" style={{ color: draft.theme.accentColor }} /> {brandDraft.address || '—'}</p>
                </div>

                {/* Footer */}
                <div className="rounded-xl bg-[#111315] p-4 text-[#ded8ce] text-xs space-y-1.5">
                  <p className="text-lg font-bold text-white" style={{ fontFamily: draft.theme.displayFont }}>{brandDraft.storeName}</p>
                  <p className="text-[11px] text-[#ded8ce]/75">{brandDraft.address} • {brandDraft.contactEmail} • {brandDraft.contactPhone}</p>
                  <p className="border-t border-white/10 pt-2 text-[10px] text-[#ded8ce]/60">{brandDraft.footerNote}</p>
                </div>
              </div>
            )}

            {/* 2. HEADER MENUS PREVIEW */}
            {section === 'menus' && (
              <div className="space-y-3">
                <p className="text-[11px] text-[#4e5358]">Full simulated storefront header updating as you rename, reorder, hide, or add links:</p>
                <div className="rounded-xl border border-[#e5dfd5] bg-white p-3.5 shadow-xs space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {draft.brandLogoUrl ? (
                        <img src={draft.brandLogoUrl} alt="logo" className="h-8 w-8 rounded-lg border border-[#e5dfd5] bg-white object-contain p-0.5" />
                      ) : (
                        <span className="grid h-8 w-8 place-items-center rounded-lg text-sm font-bold text-[#e4c192]" style={{ background: draft.theme.inkColor, fontFamily: draft.theme.displayFont }}>{draft.brandLogoLetter || 'A'}</span>
                      )}
                      <div className="leading-tight">
                        <span className="block text-base font-bold" style={{ fontFamily: draft.theme.displayFont }}>{brandDraft.storeName || 'Website Header'}</span>
                        {draft.brandSubtext && <span className="block text-[9px] uppercase tracking-widest text-[#7a7f84]">{draft.brandSubtext}</span>}
                      </div>
                    </div>
                    <nav className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-[#4e5358]">
                      {draft.navItems.filter((n) => n.visible).map((n, i) => (
                        <span key={i} className="rounded-md bg-[#faf8f4] border border-[#e5dfd5] px-2 py-1 hover:border-[#b8864b]" title={n.href}>
                          {n.label || '(Untitled)'}
                        </span>
                      ))}
                      {draft.navItems.filter((n) => n.visible).length === 0 && (
                        <span className="text-red-600 italic">No visible links</span>
                      )}
                    </nav>
                  </div>
                  <div className="border-t border-[#efeae1] pt-2.5 flex flex-wrap gap-1.5 text-[10px]">
                    <span className="font-bold text-[#7a7f84]">Target Links:</span>
                    {draft.navItems.filter((n) => n.visible).map((n, i) => (
                      <code key={i} className="rounded bg-[#f5ecdf] px-1.5 py-0.5 text-[#926632]">{n.label} → {n.href}</code>
                    ))}
                  </div>
                </div>
                {draft.navItems.some((n) => !n.visible) && (
                  <div className="rounded-xl border border-dashed border-[#e5dfd5] bg-white/70 p-3 text-xs">
                    <p className="text-[10px] font-bold uppercase text-[#7a7f84] mb-1.5">Hidden Links (not shown on site)</p>
                    <div className="flex flex-wrap gap-1.5">
                      {draft.navItems.filter((n) => !n.visible).map((n, i) => (
                        <span key={i} className="rounded-full bg-stone-200 px-2.5 py-0.5 text-[11px] text-stone-600 line-through">{n.label}</span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 3. HERO BANNER PREVIEW */}
            {section === 'hero' && (
              <div className="space-y-3">
                <div className="relative overflow-hidden rounded-xl min-h-[260px] flex items-end p-5 text-white" style={{ background: draft.theme.inkColor }}>
                  <img src={draft.heroImage || '/assets/hero-container.jpg'} alt="hero preview" className="absolute inset-0 h-full w-full object-cover opacity-70" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />
                  <div className="relative z-10 w-full space-y-2">
                    <p className="text-[10px] uppercase tracking-widest text-[#e4c192]">{draft.heroEyebrow}</p>
                    <h4 className="text-3xl font-bold leading-tight" style={{ fontFamily: draft.theme.displayFont }}>{draft.heroTitle}</h4>
                    <p className="text-xs text-white/85">{draft.heroSubtitle}</p>
                    <div className="pt-1 flex flex-wrap gap-2">
                      <span className={`${rCls} px-3.5 py-1.5 text-[11px] font-bold text-white`} style={{ background: draft.theme.accentColor }}>{draft.heroPrimaryCta}</span>
                      <span className={`${rCls} border border-white/40 bg-white/10 px-3.5 py-1.5 text-[11px] font-semibold`}>{draft.heroSecondaryCta}</span>
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {draft.heroStats.map((st, idx) => (
                    <div key={idx} className="rounded-lg border border-[#e5dfd5] bg-white p-2.5 text-center">
                      <strong className="block text-base" style={{ fontFamily: draft.theme.displayFont, color: draft.theme.accentColor }}>{st.value}</strong>
                      <span className="text-[10px] text-[#7a7f84]">{st.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 4. CATEGORY CARDS & FILTER PILLS PREVIEW */}
            {section === 'categories' && (
              <div className="space-y-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: draft.theme.accentColor }}>{draft.categoriesEyebrow}</p>
                  <h4 className="text-2xl font-bold" style={{ fontFamily: draft.theme.displayFont }}>{draft.categoriesTitle}</h4>
                </div>
                <div className="flex flex-wrap gap-1.5 rounded-xl border border-[#e5dfd5] bg-white p-2">
                  <span className={`${rCls} px-3 py-1 text-[10px] font-semibold text-white`} style={{ background: draft.theme.inkColor }}>All Spaces</span>
                  {catDrafts.map((c) => (
                    <span key={c.id} className={`${rCls} bg-[#f2eee7] px-3 py-1 text-[10px] font-semibold text-[#4e5358]`}>{c.name}</span>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {catDrafts.map((c) => (
                    <div key={c.id} className="relative h-28 overflow-hidden rounded-xl border border-[#e5dfd5]">
                      <img src={c.image} alt={c.name} className="h-full w-full object-cover" />
                      <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/80 via-black/25 to-transparent p-2.5 text-white">
                        <strong className="text-sm leading-tight" style={{ fontFamily: draft.theme.displayFont }}>{c.name}</strong>
                        <span className="text-[9px] text-white/80 line-clamp-1">{c.description}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 5. PAGE TEXTS & PILLARS PREVIEW */}
            {section === 'sections' && (
              <div className="space-y-3">
                {/* Catalog Header */}
                <div className="rounded-xl border border-[#e5dfd5] bg-[#f2eee7] p-3.5">
                  <p className="text-[9px] font-bold uppercase tracking-widest" style={{ color: draft.theme.accentColor }}>{draft.catalogEyebrow}</p>
                  <h4 className="text-2xl font-bold leading-tight" style={{ fontFamily: draft.theme.displayFont }}>{draft.catalogTitle}</h4>
                  <p className="text-[11px] text-[#4e5358] mt-0.5">{draft.catalogSubtitle}</p>
                </div>

                {/* 4 Pillars */}
                <div className="grid grid-cols-2 gap-2">
                  {draft.pillars.map((pl, idx) => (
                    <div key={idx} className="rounded-lg border border-[#e5dfd5] bg-white p-2.5">
                      <p className="text-[11px] font-bold">{pl.title}</p>
                      <p className="text-[10px] text-[#7a7f84] mt-0.5 line-clamp-2">{pl.desc}</p>
                    </div>
                  ))}
                </div>

                {/* Quote Banner */}
                <div className="rounded-xl p-4 text-[#f4efe6]" style={{ background: draft.theme.inkColor }}>
                  <p className="text-[9px] uppercase tracking-widest text-[#e4c192]">{draft.quoteEyebrow}</p>
                  <h4 className="text-xl font-semibold text-white leading-tight mt-0.5" style={{ fontFamily: draft.theme.displayFont }}>{draft.quoteTitle}</h4>
                  <p className="text-[10px] text-white/75 mt-1">{draft.quoteSubtitle}</p>
                  <ul className="mt-2 space-y-1 text-[10px] text-white/85">
                    {(draft.quoteBullets || []).slice(0, 3).map((b, i) => (
                      <li key={i} className="flex items-center gap-1.5"><Check className="h-3 w-3 text-[#e4c192]" /> {b}</li>
                    ))}
                  </ul>
                  <span className={`mt-3 inline-block ${rCls} px-3 py-1 text-[10px] font-bold text-white`} style={{ background: draft.theme.accentColor }}>{draft.quoteButtonText}</span>
                </div>

                {/* Reviews Heading */}
                <div className="rounded-xl border border-[#e5dfd5] bg-white p-3">
                  <p className="text-[9px] font-bold uppercase tracking-widest" style={{ color: draft.theme.accentColor }}>{draft.reviewsEyebrow}</p>
                  <h4 className="text-xl font-bold" style={{ fontFamily: draft.theme.displayFont }}>{draft.reviewsTitle}</h4>
                </div>
              </div>
            )}

            {/* 6. COLORS, FONTS & BUTTON STYLE PREVIEW */}
            {section === 'theme' && (
              <div className="space-y-3">
                {/* Color Swatches */}
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: 'Accent', hex: draft.theme.accentColor },
                    { label: 'Canvas', hex: draft.theme.canvasColor },
                    { label: 'Ink / Dark', hex: draft.theme.inkColor }
                  ].map((sw) => (
                    <div key={sw.label} className="rounded-lg border border-[#e5dfd5] bg-white p-2 text-center">
                      <div className="h-8 w-full rounded border border-black/10" style={{ background: sw.hex }} />
                      <p className="mt-1 text-[10px] font-bold">{sw.label}</p>
                      <code className="text-[9px] text-[#7a7f84]">{sw.hex}</code>
                    </div>
                  ))}
                </div>

                {/* Typography & Buttons */}
                <div className="rounded-xl border border-[#e5dfd5] bg-white p-4 space-y-2.5">
                  <p className="text-[9px] uppercase tracking-widest font-bold" style={{ color: draft.theme.accentColor }}>Typography: {draft.theme.displayFont}</p>
                  <h4 className="text-3xl font-bold leading-tight" style={{ fontFamily: draft.theme.displayFont, color: draft.theme.inkColor }}>Architectural Elegance</h4>
                  <p className="text-xs text-[#4e5358]">Body text uses clean sans-serif paired with your selected display heading font and button corner radius ({draft.theme.buttonRadius}).</p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <span className={`${rCls} px-3.5 py-1.5 text-[11px] font-semibold text-white`} style={{ background: draft.theme.accentColor }}>Accent CTA</span>
                    <span className={`${rCls} px-3.5 py-1.5 text-[11px] font-semibold text-white`} style={{ background: draft.theme.inkColor }}>Primary Dark</span>
                    <span className={`${rCls} border px-3.5 py-1.5 text-[11px] font-semibold`} style={{ borderColor: draft.theme.inkColor, color: draft.theme.inkColor }}>Outline</span>
                  </div>
                </div>

                {/* Sample Product Card */}
                <div className="overflow-hidden rounded-xl border border-[#e5dfd5] bg-white">
                  <div className="relative h-28">
                    <img src="/assets/home-container.jpg" alt="sample" className="h-full w-full object-cover" />
                    <span className={`${rCls} absolute left-2 top-2 px-2 py-0.5 text-[9px] font-bold text-white`} style={{ background: draft.theme.accentColor }}>Featured</span>
                  </div>
                  <div className="p-3 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-base font-bold leading-tight" style={{ fontFamily: draft.theme.displayFont, color: draft.theme.inkColor }}>Veranda Sage Studio</p>
                      <p className="text-xs font-bold">₹3,25,000</p>
                    </div>
                    <span className={`${rCls} px-3 py-1.5 text-[10px] font-semibold text-white`} style={{ background: draft.theme.inkColor }}>Add to Cart</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
