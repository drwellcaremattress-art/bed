import { useMemo, useState, type FormEvent } from 'react';
import { BedDouble, Pencil, Plus, Trash2, Upload, X } from 'lucide-react';
import type { MattressProduct, MattressVariant } from '../types/inventory.ts';
import { MATTRESS_CATEGORIES, normalizeLegacyMattressDim } from '../lib/mattresses.ts';
import { formatCurrency, storeApi } from '../lib/storeApi.ts';
import { ResilientImage } from './ResilientImage.tsx';

interface AdminMattressesPanelProps {
  mattresses: MattressProduct[];
  onRefresh: () => Promise<void>;
}

const DEFAULT_SIZE_DIMS: Array<{ size: string; dimensions: string; code: string }> = [
  { size: 'Single', dimensions: '75" × 36"', code: 'SG' },
  { size: 'Double', dimensions: '75" × 48"', code: 'DB' },
  { size: 'Queen', dimensions: '75" × 60"', code: 'QN' },
  { size: 'King', dimensions: '75" × 72"', code: 'KG' },
];

function buildDefaultVariants(thicknessLabel: string, skuBase: string): MattressVariant[] {
  const inches = Math.max(4, Math.min(14, Number(thicknessLabel.replace(/[^0-9.]/g, '')) || 6));
  const cm = Math.round(inches * 2.54);
  const prices = [6999, 7499, 9499, 10999];
  return DEFAULT_SIZE_DIMS.map((s, idx) => ({
    size: s.size,
    dimensions: s.dimensions,
    thicknessCm: cm,
    priceRupees: prices[idx],
    mrpRupees: Math.round(prices[idx] * 1.25),
    sku: `DWC-${skuBase}-${s.code}`,
  }));
}

export function AdminMattressesPanel({ mattresses, onRefresh }: AdminMattressesPanelProps) {
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [confirmDeleteSlug, setConfirmDeleteSlug] = useState<string | null>(null);
  const [busySlug, setBusySlug] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [category, setCategory] = useState<string>('Foam Mattress');
  const [customCategory, setCustomCategory] = useState('');
  const [thicknessLabel, setThicknessLabel] = useState('6"');
  const [warrantyYears, setWarrantyYears] = useState('5');
  const [imageUrl, setImageUrl] = useState('/images/mattresses/dwc-spring-6.jpg');
  const [description, setDescription] = useState('');
  const [benefitsText, setBenefitsText] = useState('');
  const [variants, setVariants] = useState<MattressVariant[]>(() => buildDefaultVariants('6"', 'NEW-6IN'));
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const categories = useMemo(
    () => Array.from(new Set([...MATTRESS_CATEGORIES, ...mattresses.map((m) => m.category)])),
    [mattresses]
  );

  const filtered = useMemo(
    () =>
      categoryFilter === 'All'
        ? mattresses
        : mattresses.filter((m) => m.category === categoryFilter),
    [mattresses, categoryFilter]
  );

  const openAddModal = () => {
    setErrorMsg('');
    setEditingSlug(null);
    setName('');
    setSlug('');
    setCategory(categoryFilter !== 'All' ? categoryFilter : 'Foam Mattress');
    setCustomCategory('');
    setThicknessLabel('6"');
    setWarrantyYears('5');
    setImageUrl('/images/mattresses/dwc-spring-6.jpg');
    setDescription('');
    setBenefitsText('Breathable Cover, Orthopaedic Support, 5-Year Warranty');
    setVariants(buildDefaultVariants('6"', `MAT-${Date.now().toString(36).slice(-3).toUpperCase()}`));
    setModalOpen(true);
  };

  const openEditModal = (m: MattressProduct) => {
    setErrorMsg('');
    setEditingSlug(m.slug);
    setName(m.name);
    setSlug(m.slug);
    if (categories.includes(m.category)) {
      setCategory(m.category);
      setCustomCategory('');
    } else {
      setCategory('__custom__');
      setCustomCategory(m.category);
    }
    setThicknessLabel(m.thicknessLabel || '6"');
    setWarrantyYears(String(m.warrantyYears ?? 5));
    setImageUrl(m.imageUrl || '');
    setDescription(m.description || '');
    setBenefitsText((m.benefits || []).join(', '));
    setVariants(
      m.variants.length > 0
        ? m.variants.map((v) => ({
            ...v,
            dimensions: normalizeLegacyMattressDim(v.size, v.dimensions),
          }))
        : buildDefaultVariants(m.thicknessLabel || '6"', m.slug.toUpperCase().slice(0, 6))
    );
    setModalOpen(true);
  };

  const handleUploadImage = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    setErrorMsg('');
    try {
      const url = await storeApi.uploadMedia(files[0]);
      setImageUrl(url);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (m: MattressProduct) => {
    if (confirmDeleteSlug !== m.slug) {
      setConfirmDeleteSlug(m.slug);
      return;
    }
    setBusySlug(m.slug);
    setErrorMsg('');
    try {
      await storeApi.deleteMattress(m.slug);
      setConfirmDeleteSlug(null);
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to delete mattress.');
    } finally {
      setBusySlug(null);
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const resolvedCategory = category === '__custom__' ? customCategory.trim() : category.trim();
    if (!name.trim() || !resolvedCategory || !imageUrl.trim()) {
      setErrorMsg('Model name, category, and image are required.');
      return;
    }
    setSaving(true);
    setErrorMsg('');
    try {
      const inches = Math.max(4, Math.min(16, Number(thicknessLabel.replace(/[^0-9.]/g, '')) || 6));
      const cm = Math.round(inches * 2.54);
      const payload: MattressProduct = {
        slug:
          slug.trim() ||
          name
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, ''),
        name: name.trim(),
        category: resolvedCategory,
        thicknessLabel: thicknessLabel.trim() || '6"',
        warrantyYears: Math.max(1, Math.round(Number(warrantyYears) || 5)),
        imageUrl: imageUrl.trim(),
        description: description.trim() || `${resolvedCategory} by Dr Well Care.`,
        benefits: benefitsText
          .split(',')
          .map((b) => b.trim())
          .filter(Boolean),
        variants: variants.map((v) => ({
          ...v,
          dimensions: normalizeLegacyMattressDim(v.size, v.dimensions),
          thicknessCm: cm,
          priceRupees: Math.max(100, Math.round(Number(v.priceRupees) || 5000)),
          mrpRupees: Math.max(100, Math.round(Number(v.mrpRupees) || (Number(v.priceRupees) || 5000) * 1.25)),
        })),
      };
      if (editingSlug) {
        await storeApi.updateMattress(editingSlug, payload);
      } else {
        await storeApi.createMattress(payload);
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save mattress.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {errorMsg && (
        <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-medium text-[#B91C1C]">
          {errorMsg}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {['All', ...Array.from(new Set(mattresses.map((m) => m.category)))].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                categoryFilter === cat
                  ? 'bg-[#143326] text-[#F5C56B]'
                  : 'border border-[#E6E4DE] bg-white text-[#57534E] hover:bg-[#F3F2EE]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#143326] text-white text-xs font-semibold hover:bg-[#1E4735] cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5 text-[#F5C56B]" aria-hidden="true" />
          <span>Add Mattress Model</span>
        </button>
      </div>

      <div className="border border-[#E6E4DE] rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#E6E4DE] bg-[#FAFAF8] text-[#57534E]">
              <th className="py-2.5 px-4 font-semibold">Mattress Model</th>
              <th className="py-2.5 px-4 font-semibold">Category</th>
              <th className="py-2.5 px-4 font-semibold">Thickness &amp; Warranty</th>
              <th className="py-2.5 px-4 font-semibold">Prices (S / D / Q / K)</th>
              <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E6E4DE]">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-8 text-center text-[#57534E]">
                  No mattress models in this category.
                </td>
              </tr>
            ) : (
              filtered.map((m) => (
                <tr key={m.slug} className="hover:bg-[#FAFAF8]">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <div className="w-14 h-10 rounded border border-[#E6E4DE] bg-white overflow-hidden shrink-0">
                        <ResilientImage
                          src={m.imageUrl}
                          alt={m.name}
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-[#18181B]">{m.name}</p>
                        <p className="font-mono text-[10px] text-[#57534E]">{m.slug}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 font-medium text-[#143326]">{m.category}</td>
                  <td className="py-3 px-4 text-[#57534E]">
                    {m.thicknessLabel || '6"'} · {m.warrantyYears ?? 5}-Yr Warranty
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-[#18181B]">
                    {m.variants
                      .map((v) => `${v.size[0]}:${formatCurrency(v.priceRupees * 100)}`)
                      .join(' · ')}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditModal(m)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#E2CFA8] bg-[#FAF6EE] text-[#143326] font-semibold hover:bg-[#F3ECE1] cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        disabled={busySlug === m.slug}
                        onClick={() => void handleDelete(m)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded border font-semibold cursor-pointer ${
                          confirmDeleteSlug === m.slug
                            ? 'border-[#B91C1C] bg-[#B91C1C] text-white'
                            : 'border-[#E6E4DE] bg-white text-[#57534E] hover:text-[#B91C1C] hover:border-[#FECACA]'
                        }`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{confirmDeleteSlug === m.slug ? 'Confirm Delete' : 'Remove'}</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-2xl bg-[#FAF6EE] border border-[#E2CFA8] rounded-3xl overflow-hidden shadow-2xl my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-[#143326] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BedDouble className="w-5 h-5 text-[#F5C56B]" aria-hidden="true" />
                <h2 className="font-serif text-xl font-semibold">
                  {editingSlug ? `Edit ${name}` : 'Add Mattress Model'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#143326] mb-1">Model Name *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder='e.g. Mona Lite (Foam) — 5"'
                    className="w-full h-9 px-3 rounded-lg border border-[#E2CFA8] bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#143326] mb-1">Category *</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-[#E2CFA8] bg-white font-medium"
                  >
                    {categories.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                    <option value="__custom__">+ Custom Category...</option>
                  </select>
                </div>
                {category === '__custom__' && (
                  <div className="sm:col-span-2">
                    <label className="block font-bold text-[#143326] mb-1">Custom Category Name *</label>
                    <input
                      type="text"
                      required
                      value={customCategory}
                      onChange={(e) => setCustomCategory(e.target.value)}
                      placeholder="e.g. Coir Mattress"
                      className="w-full h-9 px-3 rounded-lg border border-[#E2CFA8] bg-white"
                    />
                  </div>
                )}
                <div>
                  <label className="block font-bold text-[#143326] mb-1">Thickness Label *</label>
                  <input
                    type="text"
                    required
                    value={thicknessLabel}
                    onChange={(e) => setThicknessLabel(e.target.value)}
                    placeholder='e.g. 5"'
                    className="w-full h-9 px-3 rounded-lg border border-[#E2CFA8] bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#143326] mb-1">Warranty (Years) *</label>
                  <input
                    type="number"
                    min={1}
                    max={25}
                    required
                    value={warrantyYears}
                    onChange={(e) => setWarrantyYears(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-[#E2CFA8] bg-white"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-[#E2CFA8] bg-white p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#143326]">Mattress Photo *</span>
                  <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#143326] text-white text-[11px] font-semibold cursor-pointer">
                    <Upload className="w-3 h-3 text-[#F5C56B]" />
                    <span>{uploading ? 'Uploading...' : 'Upload Photo'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      onChange={(e) => void handleUploadImage(e.target.files)}
                    />
                  </label>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-24 h-16 rounded-lg border border-[#E6DFD3] bg-[#FAF6EE] overflow-hidden shrink-0">
                    <ResilientImage src={imageUrl || '/logo.png'} alt={name || 'Preview'} className="w-full h-full object-contain" />
                  </div>
                  <input
                    type="text"
                    required
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="/images/mattresses/..."
                    className="flex-1 h-9 px-3 rounded-lg border border-[#E6DFD3] font-mono text-[11px]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-[#143326] mb-1">Description</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-[#E2CFA8] bg-white"
                />
              </div>

              <div>
                <label className="block font-bold text-[#143326] mb-1">Key Benefits (comma-separated)</label>
                <input
                  type="text"
                  value={benefitsText}
                  onChange={(e) => setBenefitsText(e.target.value)}
                  placeholder="6-Inch Core, Breathable Quilted Fabric, 5-Year Warranty"
                  className="w-full h-9 px-3 rounded-lg border border-[#E2CFA8] bg-white"
                />
              </div>

              <div className="rounded-xl border border-[#E2CFA8] bg-white p-3 space-y-2">
                <p className="font-bold text-[#143326]">Size Prices (Single · Double · Queen · King)</p>
                <div className="space-y-2">
                  {variants.map((v, idx) => (
                    <div key={v.size} className="grid grid-cols-2 sm:grid-cols-12 gap-2 items-center bg-[#FAF6EE]/60 p-2.5 sm:p-2 rounded-lg">
                      <span className="col-span-2 sm:col-span-4 font-semibold text-[#143326]">
                        {v.size} <span className="font-normal text-[#57534E]">({v.dimensions})</span>
                      </span>
                      <div className="col-span-1 sm:col-span-3">
                        <span className="block sm:hidden text-[10px] text-[#57534E] mb-0.5">Price (₹)</span>
                        <input
                          type="number"
                          min={100}
                          required
                          value={v.priceRupees}
                          onChange={(e) =>
                            setVariants((prev) =>
                              prev.map((row, rIdx) =>
                                rIdx === idx ? { ...row, priceRupees: Number(e.target.value) || 0 } : row
                              )
                            )
                          }
                          aria-label={`${v.size} price`}
                          placeholder="Price ₹"
                          className="w-full h-8 px-2 rounded border border-[#E2CFA8] bg-white font-mono"
                        />
                      </div>
                      <div className="col-span-1 sm:col-span-3">
                        <span className="block sm:hidden text-[10px] text-[#57534E] mb-0.5">MRP (₹)</span>
                        <input
                          type="number"
                          min={100}
                          required
                          value={v.mrpRupees}
                          onChange={(e) =>
                            setVariants((prev) =>
                              prev.map((row, rIdx) =>
                                rIdx === idx ? { ...row, mrpRupees: Number(e.target.value) || 0 } : row
                              )
                            )
                          }
                          aria-label={`${v.size} MRP`}
                          placeholder="MRP ₹"
                          className="w-full h-8 px-2 rounded border border-[#E6DFD3] bg-white font-mono"
                        />
                      </div>
                      <div className="col-span-2 sm:col-span-2">
                        <span className="block sm:hidden text-[10px] text-[#57534E] mb-0.5">SKU</span>
                        <input
                          type="text"
                          value={v.sku}
                          onChange={(e) =>
                            setVariants((prev) =>
                              prev.map((row, rIdx) =>
                                rIdx === idx ? { ...row, sku: e.target.value } : row
                              )
                            )
                          }
                          aria-label={`${v.size} SKU`}
                          placeholder="SKU"
                          className="w-full h-8 px-2 rounded border border-[#E6DFD3] bg-white font-mono text-[10px]"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-1 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-9 px-4 rounded-full border border-[#E2CFA8] bg-white font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || uploading}
                  className="h-9 px-5 rounded-full bg-[#143326] text-white font-bold cursor-pointer disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editingSlug ? 'Update Mattress' : 'Save Mattress'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
