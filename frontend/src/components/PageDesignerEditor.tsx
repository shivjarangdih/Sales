import { useState } from 'react';
import {
  Save, RotateCcw, Upload, Plus, Trash2, Eye, Type, Image as ImageIcon,
  Palette, Layout, Navigation, MessageSquare, ExternalLink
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

function readFileAsCompressedDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxW = 1280;
        const scale = Math.min(1, maxW / img.width);
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = reject;
      img.src = String(ev.target?.result || '');
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function PageDesignerEditor() {
  const {
    pageContent, settings, categories, demoMode,
    savePageContent, setLocalSettings, setLocalCategories, toast
  } = useStore();

  const [section, setSection] = useState<SectionKey>('hero');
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
      setLocalSettings((prev) => ({ ...prev, ...brandDraft }));
      setLocalCategories(catDrafts);
      toast('Website design published live!', 'success');
    } catch (err: any) {
      toast(err.message || 'Could not publish changes.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const uploadImage = async (e: React.ChangeEvent<HTMLInputElement>, onDone: (dataUrl: string) => void) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await readFileAsCompressedDataUrl(file);
      onDone(url);
      toast('Image loaded — click Publish to save live!', 'info');
    } catch {
      toast('Could not read image file.', 'error');
    }
  };

  const tabs: Array<{ id: SectionKey; label: string; icon: typeof Type }> = [
    { id: 'brand', label: 'Brand & Footer', icon: Layout },
    { id: 'menus', label: 'Header Menus', icon: Navigation },
    { id: 'hero', label: 'Hero Banner & Image', icon: ImageIcon },
    { id: 'categories', label: 'Category Cards', icon: Layout },
    { id: 'sections', label: 'Page Texts & Pillars', icon: MessageSquare },
    { id: 'theme', label: 'Colors & Fonts', icon: Palette }
  ];

  return (
    <div className="space-y-4">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e5dfd5] bg-white px-5 py-3.5 shadow-sm">
        <div>
          <h2 className="font-display text-2xl font-bold">Website Designer Studio</h2>
          <p className="text-xs text-[#7a7f84]">Edit every text block, image, menu link, category card, and color theme live.</p>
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

      <div className="grid gap-4 xl:grid-cols-[1.25fr_0.75fr]">
        {/* Editor Form */}
        <div className="rounded-xl border border-[#e5dfd5] bg-white p-5 space-y-4 text-xs">
          {section === 'brand' && (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block"><span className="font-bold text-[#7a7f84]">Store Name</span><input value={brandDraft.storeName} onChange={(e) => setBrandDraft({ ...brandDraft, storeName: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
                <label className="block"><span className="font-bold text-[#7a7f84]">Logo Subtext</span><input value={draft.brandSubtext} onChange={(e) => setDraft({ ...draft, brandSubtext: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
              </div>
              <div className="grid gap-3 sm:grid-cols-[100px_1fr]">
                <label className="block"><span className="font-bold text-[#7a7f84]">Logo Letter</span><input maxLength={2} value={draft.brandLogoLetter} onChange={(e) => setDraft({ ...draft, brandLogoLetter: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2 text-center font-bold" /></label>
                <label className="block">
                  <span className="font-bold text-[#7a7f84]">Custom Logo Image URL (optional)</span>
                  <div className="mt-1 flex gap-2">
                    <input value={draft.brandLogoUrl} onChange={(e) => setDraft({ ...draft, brandLogoUrl: e.target.value })} placeholder="https://... or upload" className="flex-1 rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" />
                    <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#e5dfd5] px-3 py-2 font-semibold hover:bg-[#f2eee7]">
                      <Upload className="h-3.5 w-3.5" /> Upload
                      <input type="file" accept="image/*" hidden onChange={(e) => uploadImage(e, (url) => setDraft({ ...draft, brandLogoUrl: url }))} />
                    </label>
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
              <div className="flex items-center justify-between">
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
                <label className="block"><span className="font-bold text-[#7a7f84]">Catalog Title</span><input value={draft.catalogTitle} onChange={(e) => setDraft({ ...draft, catalogTitle: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
                <label className="block"><span className="font-bold text-[#7a7f84]">Catalog Subtitle</span><input value={draft.catalogSubtitle} onChange={(e) => setDraft({ ...draft, catalogSubtitle: e.target.value })} className="mt-1 w-full rounded-lg border border-[#e5dfd5] bg-[#faf8f4] px-3 py-2" /></label>
              </div>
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

        {/* Live Mini Preview */}
        <div className="rounded-xl border border-[#e5dfd5] bg-white overflow-hidden shadow-sm self-start sticky top-20">
          <div className="flex items-center gap-2 border-b border-[#e5dfd5] bg-[#faf8f4] px-4 py-2.5 text-xs font-bold text-[#4e5358]">
            <Eye className="h-4 w-4" /> Live Hero Preview
          </div>
          <div className="p-3" style={{ background: draft.theme.canvasColor }}>
            <div className="flex items-center justify-between rounded-lg bg-white/90 px-3 py-2 mb-2 border border-[#e5dfd5]">
              <div className="flex items-center gap-1.5">
                {draft.brandLogoUrl ? (
                  <img src={draft.brandLogoUrl} alt="logo" className="h-6 w-6 rounded object-cover" />
                ) : (
                  <span className="grid h-6 w-6 place-items-center rounded text-xs font-bold text-[#e4c192]" style={{ background: draft.theme.inkColor }}>{draft.brandLogoLetter || 'A'}</span>
                )}
                <span className="text-xs font-bold" style={{ color: draft.theme.inkColor }}>{brandDraft.storeName}</span>
              </div>
              <div className="flex gap-1.5 text-[9px] text-[#7a7f84]">
                {draft.navItems.filter((n) => n.visible).slice(0, 3).map((n) => <span key={n.label}>{n.label}</span>)}
              </div>
            </div>
            <div className="relative overflow-hidden rounded-xl min-h-[230px] flex items-end p-4 text-white" style={{ background: draft.theme.inkColor }}>
              <img src={draft.heroImage} alt="preview" className="absolute inset-0 h-full w-full object-cover opacity-70" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
              <div className="relative z-10">
                <p className="text-[9px] uppercase tracking-widest text-[#e4c192]">{draft.heroEyebrow}</p>
                <h4 className="mt-1 text-2xl font-bold leading-tight" style={{ fontFamily: draft.theme.displayFont }}>{draft.heroTitle}</h4>
                <p className="mt-1 text-[10px] text-white/80 line-clamp-2">{draft.heroSubtitle}</p>
                <div className="mt-3 flex gap-2">
                  <span className={`px-3 py-1 text-[10px] font-bold text-white ${draft.theme.buttonRadius === 'sharp' ? 'rounded' : draft.theme.buttonRadius === 'rounded' ? 'rounded-lg' : 'rounded-full'}`} style={{ background: draft.theme.accentColor }}>{draft.heroPrimaryCta}</span>
                  <span className={`border border-white/40 px-3 py-1 text-[10px] font-semibold ${draft.theme.buttonRadius === 'sharp' ? 'rounded' : draft.theme.buttonRadius === 'rounded' ? 'rounded-lg' : 'rounded-full'}`}>{draft.heroSecondaryCta}</span>
                </div>
              </div>
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-1.5">
              {catDrafts.slice(0, 2).map((c) => (
                <div key={c.id} className="relative h-16 overflow-hidden rounded-lg">
                  <img src={c.image} alt={c.name} className="h-full w-full object-cover" />
                  <div className="absolute inset-0 bg-black/45 flex items-end p-2 text-[10px] font-bold text-white">{c.name}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
