import { useEffect, useState, type FormEvent } from 'react';
import { BedDouble, Check, Image as ImageIcon, Plus, Trash2, Upload, Video, X } from 'lucide-react';
import type {
  BedCollection,
  BedSize,
  CreateBedPayload,
  MattressProduct,
  WoodBedProduct,
  WoodChoice,
} from '../types/inventory.ts';
import { storeApi } from '../lib/storeApi.ts';
import { computeWoodPlatformPriceCents, WOOD_OPTIONS } from '../lib/woodPricing.ts';
import { ResilientImage } from './ResilientImage.tsx';

interface AddBedModalProps {
  isOpen: boolean;
  editProduct?: WoodBedProduct | null;
  onClose: () => void;
  onCreate: (payload: CreateBedPayload) => Promise<void>;
  onUpdate?: (productId: string, payload: CreateBedPayload) => Promise<void>;
}

const DEFAULT_TEAK_PHOTO =
  '/src/assets/images/original/WhatsApp%20Image%202026-11-20%20at%204.46.11%20PM(1).jpeg';
const DEFAULT_MAGAKANI_PHOTO =
  '/src/assets/images/original/WhatsApp%20Image%202026-12-03%20at%201.15.10%20PM(6).jpeg';

const DIMENSIONS_BY_SIZE: Record<BedSize, { dimensionsIn: string; weightLbs: number }> = {
  Single: { dimensionsIn: '36" W × 75" L × 40" H', weightLbs: 115 },
  Diwan: { dimensionsIn: '48" W × 75" L × 40" H', weightLbs: 145 },
  Queen: { dimensionsIn: '60" W × 78" L × 40" H', weightLbs: 185 },
  King: { dimensionsIn: '72" W × 78" L × 40" H', weightLbs: 215 },
  'Super King': { dimensionsIn: '78" W × 84" L × 44" H', weightLbs: 245 },
};

interface DraftVariant {
  id?: string;
  sizeLabel: BedSize;
  dimensionsIn: string;
  priceRupees: string;
  stockQuantity: string;
}

interface WoodBranchDraft {
  imageUrl: string;
  galleryImages: string[];
  videoUrl: string;
  fullWoodExtraRupees: string;
  variants: DraftVariant[];
}

function makeDefaultBranch(wood: WoodChoice): WoodBranchDraft {
  const isTeak = wood === 'Teak Wood';
  return {
    imageUrl: isTeak ? DEFAULT_TEAK_PHOTO : DEFAULT_MAGAKANI_PHOTO,
    galleryImages: [],
    videoUrl: '',
    fullWoodExtraRupees: String(WOOD_OPTIONS[wood].fullWoodExtraCents / 100),
    variants: [
      {
        sizeLabel: 'Queen',
        dimensionsIn: DIMENSIONS_BY_SIZE.Queen.dimensionsIn,
        priceRupees: String(computeWoodPlatformPriceCents('Queen', wood, 'Plywood Platform') / 100),
        stockQuantity: '6',
      },
      {
        sizeLabel: 'King',
        dimensionsIn: DIMENSIONS_BY_SIZE.King.dimensionsIn,
        priceRupees: String(computeWoodPlatformPriceCents('King', wood, 'Plywood Platform') / 100),
        stockQuantity: '4',
      },
    ],
  };
}

function buildBranchFromProduct(product: WoodBedProduct, wood: WoodChoice): WoodBranchDraft {
  const isTeak = wood === 'Teak Wood';
  const explicitVariants = product.variants.filter((v) => v.woodChoice === wood);
  const legacyVariants = product.variants.filter((v) => !v.woodChoice);
  const sourceVariants = explicitVariants.length > 0 ? explicitVariants : legacyVariants;

  const variants: DraftVariant[] =
    sourceVariants.length > 0
      ? sourceVariants.map((v) => ({
          ...(explicitVariants.length > 0 ? { id: v.id } : {}),
          sizeLabel: v.sizeLabel,
          dimensionsIn: v.dimensionsIn,
          priceRupees: String(
            Math.round(
              (v.woodChoice === wood
                ? v.priceCents
                : computeWoodPlatformPriceCents(v.sizeLabel, wood, 'Plywood Platform')) / 100
            )
          ),
          stockQuantity: String(v.stockQuantity),
        }))
      : makeDefaultBranch(wood).variants;

  const extraCents = isTeak
    ? (product.teakFullWoodExtraCents ?? WOOD_OPTIONS['Teak Wood'].fullWoodExtraCents)
    : (product.magakaniFullWoodExtraCents ?? WOOD_OPTIONS['Magakani Wood'].fullWoodExtraCents);

  return {
    imageUrl:
      (isTeak ? product.teakImageUrl : product.magakaniImageUrl) ||
      product.imageUrl ||
      (isTeak ? DEFAULT_TEAK_PHOTO : DEFAULT_MAGAKANI_PHOTO),
    galleryImages: isTeak
      ? (product.teakGalleryImages ?? product.galleryImages ?? [])
      : (product.magakaniGalleryImages ?? []),
    videoUrl: (isTeak ? (product.teakVideoUrl ?? product.videoUrl) : product.magakaniVideoUrl) || '',
    fullWoodExtraRupees: String(Math.round(extraCents / 100)),
    variants,
  };
}

export function AddBedModal({ isOpen, editProduct, onClose, onCreate, onUpdate }: AddBedModalProps) {
  const [name, setName] = useState('');
  const [collection, setCollection] = useState<BedCollection>('Platform');
  const [activeWoodTab, setActiveWoodTab] = useState<WoodChoice>('Teak Wood');
  const [teak, setTeak] = useState<WoodBranchDraft>(() => makeDefaultBranch('Teak Wood'));
  const [magakani, setMagakani] = useState<WoodBranchDraft>(() => makeDefaultBranch('Magakani Wood'));
  const [headSideHeightIn, setHeadSideHeightIn] = useState('40"');
  const [legSideHeightIn, setLegSideHeightIn] = useState('20"');
  const [sideBarSize, setSideBarSize] = useState('5" × 2"');
  const [legThickness, setLegThickness] = useState('4" × 4"');
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [mattresses, setMattresses] = useState<MattressProduct[]>([]);
  const [suggestedMattressSlugs, setSuggestedMattressSlugs] = useState<string[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    setActiveWoodTab('Teak Wood');
    void storeApi.listMattresses().then(setMattresses);
    if (editProduct) {
      setName(editProduct.name);
      setCollection(editProduct.collection);
      setTeak(buildBranchFromProduct(editProduct, 'Teak Wood'));
      setMagakani(buildBranchFromProduct(editProduct, 'Magakani Wood'));
      setHeadSideHeightIn(editProduct.specs?.headSideHeightIn || '40"');
      setLegSideHeightIn(editProduct.specs?.legSideHeightIn || '20"');
      setSideBarSize(editProduct.specs?.sideBarSize || '5" × 2"');
      setLegThickness(editProduct.specs?.legThickness || '4" × 4"');
      setSuggestedMattressSlugs(editProduct.suggestedMattressSlugs || []);
    } else {
      setName('');
      setCollection('Platform');
      setTeak(makeDefaultBranch('Teak Wood'));
      setMagakani(makeDefaultBranch('Magakani Wood'));
      setHeadSideHeightIn('40"');
      setLegSideHeightIn('20"');
      setSideBarSize('5" × 2"');
      setLegThickness('4" × 4"');
      setSuggestedMattressSlugs([]);
    }
  }, [isOpen, editProduct]);

  if (!isOpen) return null;

  const isTeakTab = activeWoodTab === 'Teak Wood';
  const branch = isTeakTab ? teak : magakani;
  const setBranch = (updater: (prev: WoodBranchDraft) => WoodBranchDraft) => {
    if (isTeakTab) setTeak(updater);
    else setMagakani(updater);
  };

  const addVariantRow = () => {
    const used = new Set(branch.variants.map((v) => v.sizeLabel));
    const nextSize: BedSize =
      (['Queen', 'King', 'Diwan', 'Single', 'Super King'] as BedSize[]).find((s) => !used.has(s)) ||
      'King';
    const priceRupees = String(
      computeWoodPlatformPriceCents(nextSize, activeWoodTab, 'Plywood Platform') / 100
    );
    setBranch((prev) => ({
      ...prev,
      variants: [
        ...prev.variants,
        {
          sizeLabel: nextSize,
          dimensionsIn: DIMENSIONS_BY_SIZE[nextSize].dimensionsIn,
          priceRupees,
          stockQuantity: '4',
        },
      ],
    }));
  };

  const updateVariant = (idx: number, field: keyof DraftVariant, val: string) => {
    setBranch((prev) => ({
      ...prev,
      variants: prev.variants.map((v, i) => {
        if (i !== idx) return v;
        if (field === 'sizeLabel') {
          const nextSize = val as BedSize;
          return {
            ...v,
            sizeLabel: nextSize,
            dimensionsIn: DIMENSIONS_BY_SIZE[nextSize].dimensionsIn,
            priceRupees: String(
              computeWoodPlatformPriceCents(nextSize, activeWoodTab, 'Plywood Platform') / 100
            ),
          };
        }
        return { ...v, [field]: val };
      }),
    }));
  };

  const handleFileUpload = async (
    files: FileList | null,
    target: 'photo' | 'gallery' | 'video'
  ) => {
    if (!files || files.length === 0) return;
    setErrorMsg('');
    const woodKey = isTeakTab ? 'teak' : 'magakani';
    setUploadingField(`${woodKey}-${target}`);
    try {
      for (const file of Array.from(files)) {
        const uploadedUrl = await storeApi.uploadMedia(file);
        if (target === 'photo') {
          setBranch((prev) => ({ ...prev, imageUrl: uploadedUrl }));
        } else if (target === 'gallery') {
          setBranch((prev) => ({ ...prev, galleryImages: [...prev.galleryImages, uploadedUrl] }));
        } else if (target === 'video') {
          setBranch((prev) => ({ ...prev, videoUrl: uploadedUrl }));
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Media upload failed.');
    } finally {
      setUploadingField(null);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!teak.imageUrl.trim() || !magakani.imageUrl.trim()) {
      setErrorMsg('Please provide photos for both Teak Wood and Magakani Wood.');
      return;
    }
    if (teak.variants.length === 0 || magakani.variants.length === 0) {
      setErrorMsg('Both Teak Wood and Magakani Wood must have at least one size variant.');
      return;
    }
    setSaving(true);
    try {
      const cleanName = name.trim();
      const prefix =
        cleanName
          .toUpperCase()
          .replace(/[^A-Z0-9]+/g, '')
          .slice(0, 5) || 'COT';

      const mapVariants = (list: DraftVariant[], wood: WoodChoice, code: string) =>
        list.map((v, idx) => ({
          ...(v.id ? { id: v.id } : {}),
          sku: `TN-${prefix}-${code}-${v.sizeLabel.slice(0, 2).toUpperCase()}-${idx + 1}`,
          sizeLabel: v.sizeLabel,
          woodChoice: wood,
          dimensionsIn: v.dimensionsIn.trim() || DIMENSIONS_BY_SIZE[v.sizeLabel].dimensionsIn,
          weightLbs: DIMENSIONS_BY_SIZE[v.sizeLabel].weightLbs,
          priceCents: Math.max(10000, Math.round((Number(v.priceRupees) || 40000) * 100)),
          stockQuantity: Math.max(0, Math.floor(Number(v.stockQuantity) || 0)),
          reorderThreshold: 3,
        }));

      const payload: CreateBedPayload = {
        name: cleanName,
        collection,
        woodSpecies: editProduct?.woodSpecies || 'Teak Wood & Magakani Wood',
        timberOrigin: editProduct?.timberOrigin || 'Pollachi & Karaikudi Guild, Tamil Nadu',
        joineryMethod: editProduct?.joineryMethod || 'Wedged mortise & tenon',
        finishType: editProduct?.finishType || 'Cold-pressed linseed & beeswax',
        leadTimeDays: editProduct?.leadTimeDays || 8,
        description:
          editProduct?.description ||
          `Handcrafted solid wood ${cleanName} available in Teak Wood and Magakani Wood.`,
        imageUrl: teak.imageUrl.trim(),
        teakImageUrl: teak.imageUrl.trim(),
        teakGalleryImages: teak.galleryImages,
        teakVideoUrl: teak.videoUrl.trim(),
        teakFullWoodExtraCents: Math.max(
          0,
          Math.round((Number(teak.fullWoodExtraRupees) || 0) * 100)
        ),
        magakaniImageUrl: magakani.imageUrl.trim(),
        magakaniGalleryImages: magakani.galleryImages,
        magakaniVideoUrl: magakani.videoUrl.trim(),
        magakaniFullWoodExtraCents: Math.max(
          0,
          Math.round((Number(magakani.fullWoodExtraRupees) || 0) * 100)
        ),
        specs: {
          headSideHeightIn: headSideHeightIn.trim() || '40"',
          legSideHeightIn: legSideHeightIn.trim() || '20"',
          sideBarSize: sideBarSize.trim() || '5" × 2"',
          legThickness: legThickness.trim() || '4" × 4"',
          baseSpec: `Plywood Platform (Full Wood +₹${teak.fullWoodExtraRupees || '12000'} Teak / +₹${magakani.fullWoodExtraRupees || '10000'} Magakani)`,
          crossBarsCount: 4,
        },
        variants: [
          ...mapVariants(teak.variants, 'Teak Wood', 'TEK'),
          ...mapVariants(magakani.variants, 'Magakani Wood', 'MGK'),
        ],
        suggestedMattressSlugs,
      };

      if (editProduct && onUpdate) {
        await onUpdate(editProduct.id, payload);
      } else {
        await onCreate(payload);
      }
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save wood cot.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-bed-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-[#FAF6EE] border border-[#E2CFA8] rounded-3xl overflow-hidden shadow-2xl my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Emerald & Gold Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-[#0F2A1F] via-[#143326] to-[#1D4836] text-white flex items-center justify-between border-b border-[#D4A14A]/40">
          <div>
            <p className="text-[10px] font-mono tracking-[0.2em] uppercase text-[#F5C56B]">
              {editProduct ? 'Edit Catalog Bed' : 'Catalog Builder'}
            </p>
            <h2 id="add-bed-title" className="font-serif text-2xl font-semibold">
              {editProduct ? `Edit ${editProduct.name}` : 'Add New Wood Bed'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs font-medium text-[#B91C1C]">
              {errorMsg}
            </div>
          )}

          {/* Step 1: Bed Model Name & Category */}
          <div className="rounded-2xl bg-white border border-[#E2CFA8] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3.5 shadow-2xs">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-[#143326] mb-1.5">
                Bed Model Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Royal Carved Cot"
                className="w-full h-10 px-3.5 rounded-xl border border-[#E6DFD3] bg-[#FAFAF8] text-sm focus:outline-none focus:border-[#143326]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#143326] mb-1.5">
                Category
              </label>
              <select
                value={collection}
                onChange={(e) => setCollection(e.target.value as BedCollection)}
                className="w-full h-10 px-3 rounded-xl border border-[#E6DFD3] bg-[#FAFAF8] text-sm font-medium focus:outline-none focus:border-[#143326]"
              >
                <option value="Platform">Platform</option>
                <option value="Headboard">Headboard</option>
                <option value="Canopy">Canopy</option>
                <option value="Storage">Storage</option>
              </select>
            </div>
          </div>

          {/* Step 2: Wood Tabs (Everything Separate for Teak Wood vs Magakani Wood) */}
          <div className="rounded-2xl bg-white border border-[#E2CFA8] overflow-hidden shadow-2xs">
            <div className="p-3 bg-[#FAF6EE] border-b border-[#E2CFA8] grid grid-cols-2 gap-2.5">
              {(['Teak Wood', 'Magakani Wood'] as WoodChoice[]).map((wc) => {
                const active = activeWoodTab === wc;
                const b = wc === 'Teak Wood' ? teak : magakani;
                return (
                  <button
                    key={wc}
                    type="button"
                    onClick={() => setActiveWoodTab(wc)}
                    className={`flex items-center gap-3 p-2.5 rounded-xl border-2 text-left transition-all cursor-pointer ${
                      active
                        ? 'border-[#143326] bg-gradient-to-r from-[#0F2A1F] to-[#1A4332] text-white shadow-sm'
                        : 'border-[#E2CFA8] bg-white text-[#18181B] hover:border-[#C9924A]'
                    }`}
                  >
                    <img
                      src={b.imageUrl || '/logo.png'}
                      alt={wc}
                      className="w-12 h-9 rounded-lg object-cover border border-white/30 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold leading-tight">{wc}</p>
                      <p className={`text-[10px] mt-0.5 ${active ? 'text-[#F5C56B]' : 'text-[#57534E]'}`}>
                        {b.variants.length} sizes · {b.galleryImages.length} gallery{b.videoUrl ? ' · Video' : ''}
                      </p>
                    </div>
                    {active && (
                      <span className="w-5 h-5 rounded-full bg-[#D4A14A] text-[#143326] flex items-center justify-center shrink-0">
                        <Check className="w-3 h-3" aria-hidden="true" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="p-4 space-y-4">
              {/* Main Wood Photo + Extra Gallery + Video */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
                <div className="sm:col-span-5 rounded-xl border border-[#E6DFD3] bg-[#FAF6EE]/60 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#143326]">
                      <ImageIcon className="w-3.5 h-3.5 text-[#A6752A]" aria-hidden="true" />
                      {activeWoodTab} Photo *
                    </span>
                    <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#143326] text-white text-[11px] font-semibold hover:bg-[#1E4735] cursor-pointer">
                      <Upload className="w-3 h-3 text-[#F5C56B]" aria-hidden="true" />
                      <span>{uploadingField?.endsWith('-photo') ? '...' : 'Upload'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        onChange={(e) => void handleFileUpload(e.target.files, 'photo')}
                      />
                    </label>
                  </div>
                  <div className="aspect-[16/10] w-full rounded-lg border border-[#E6DFD3] bg-white overflow-hidden">
                    <ResilientImage
                      src={branch.imageUrl || '/logo.png'}
                      alt={activeWoodTab}
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <input
                    type="text"
                    required
                    value={branch.imageUrl}
                    onChange={(e) => setBranch((prev) => ({ ...prev, imageUrl: e.target.value }))}
                    placeholder="Or paste photo URL..."
                    className="w-full h-8 px-2.5 rounded-lg border border-[#E6DFD3] bg-white text-[11px] font-mono text-[#57534E]"
                  />
                </div>

                <div className="sm:col-span-7 space-y-3">
                  {/* Extra Gallery Photos for this wood */}
                  <div className="rounded-xl border border-[#E6DFD3] bg-[#FAFAF8] p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#18181B]">
                        {activeWoodTab} Extra Photos ({branch.galleryImages.length})
                      </span>
                      <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E2CFA8] bg-white text-[11px] font-semibold text-[#143326] hover:bg-[#FAF6EE] cursor-pointer">
                        <Upload className="w-3 h-3" aria-hidden="true" />
                        <span>{uploadingField?.endsWith('-gallery') ? 'Uploading...' : '+ Upload Photos'}</span>
                        <input
                          type="file"
                          multiple
                          accept="image/jpeg,image/png,image/webp"
                          className="sr-only"
                          onChange={(e) => void handleFileUpload(e.target.files, 'gallery')}
                        />
                      </label>
                    </div>
                    {branch.galleryImages.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {branch.galleryImages.map((gUrl, idx) => (
                          <div
                            key={`${gUrl}-${idx}`}
                            className="relative w-14 h-10 rounded-lg border border-[#E6DFD3] overflow-hidden bg-white"
                          >
                            <ResilientImage src={gUrl} alt={`${activeWoodTab} ${idx + 1}`} className="w-full h-full object-contain" />
                            <button
                              type="button"
                              onClick={() =>
                                setBranch((prev) => ({
                                  ...prev,
                                  galleryImages: prev.galleryImages.filter((_, i) => i !== idx),
                                }))
                              }
                              aria-label="Remove photo"
                              className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/75 text-white text-[10px] flex items-center justify-center cursor-pointer"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[11px] text-[#78716C]">No extra gallery photos added yet.</p>
                    )}
                  </div>

                  {/* Separate Video for this wood */}
                  <div className="rounded-xl border border-[#E6DFD3] bg-[#FAFAF8] p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#18181B]">
                        <Video className="w-3.5 h-3.5 text-[#A6752A]" aria-hidden="true" />
                        {activeWoodTab} Video (Optional)
                      </span>
                      <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E2CFA8] bg-white text-[11px] font-semibold text-[#143326] hover:bg-[#FAF6EE] cursor-pointer">
                        <Upload className="w-3 h-3" aria-hidden="true" />
                        <span>{uploadingField?.endsWith('-video') ? 'Uploading...' : 'Upload Video'}</span>
                        <input
                          type="file"
                          accept="video/mp4,video/webm,video/quicktime"
                          className="sr-only"
                          onChange={(e) => void handleFileUpload(e.target.files, 'video')}
                        />
                      </label>
                    </div>
                    <input
                      type="text"
                      value={branch.videoUrl}
                      onChange={(e) => setBranch((prev) => ({ ...prev, videoUrl: e.target.value }))}
                      placeholder="YouTube link or /uploads/video.mp4"
                      className="w-full h-8 px-2.5 rounded-lg border border-[#E6DFD3] bg-white text-[11px] font-mono text-[#57534E]"
                    />
                  </div>

                  {/* Full Solid Wood Extra Price for this wood */}
                  <div className="rounded-xl border border-[#E6DFD3] bg-[#FAF6EE]/70 p-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-[#143326]">
                        Full Solid Wood Upgrade Charge (₹)
                      </p>
                      <p className="text-[10px] text-[#57534E]">
                        Added when customer selects Full Solid Wood instead of Plywood Platform
                      </p>
                    </div>
                    <input
                      type="number"
                      min={0}
                      value={branch.fullWoodExtraRupees}
                      onChange={(e) =>
                        setBranch((prev) => ({ ...prev, fullWoodExtraRupees: e.target.value }))
                      }
                      className="w-28 h-9 px-2.5 rounded-lg border border-[#E2CFA8] bg-white font-mono text-xs font-bold text-[#143326] tabular-nums"
                    />
                  </div>
                </div>
              </div>

              {/* Separate Sizes, Dimensions, Prices & Stock for active Wood */}
              <div className="pt-2 border-t border-[#F3ECE1] space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#143326]">
                    <BedDouble className="w-3.5 h-3.5 text-[#A6752A]" aria-hidden="true" />
                    {activeWoodTab} — Sizes, Prices &amp; Stock
                  </h4>
                  <button
                    type="button"
                    onClick={addVariantRow}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-[#E2CFA8] bg-[#FAF6EE] text-xs font-semibold text-[#143326] hover:bg-[#F3ECE1] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Size</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {branch.variants.map((variant, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF6EE]/60 grid grid-cols-2 sm:grid-cols-12 gap-2 items-end"
                    >
                      <div className="sm:col-span-3">
                        <label className="block text-[10px] font-semibold text-[#57534E] mb-1">Size</label>
                        <select
                          value={variant.sizeLabel}
                          onChange={(e) => updateVariant(idx, 'sizeLabel', e.target.value)}
                          className="w-full h-9 px-2 rounded-lg border border-[#E6DFD3] bg-white text-xs font-semibold"
                        >
                          <option value="Single">Single</option>
                          <option value="Diwan">Diwan</option>
                          <option value="Queen">Queen</option>
                          <option value="King">King</option>
                          <option value="Super King">Super King</option>
                        </select>
                      </div>
                      <div className="sm:col-span-4">
                        <label className="block text-[10px] font-semibold text-[#57534E] mb-1">Dimensions</label>
                        <input
                          type="text"
                          value={variant.dimensionsIn}
                          onChange={(e) => updateVariant(idx, 'dimensionsIn', e.target.value)}
                          className="w-full h-9 px-2.5 rounded-lg border border-[#E6DFD3] bg-white font-mono text-xs"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[10px] font-semibold text-[#57534E] mb-1">Price (₹)</label>
                        <input
                          type="number"
                          min={1000}
                          required
                          value={variant.priceRupees}
                          onChange={(e) => updateVariant(idx, 'priceRupees', e.target.value)}
                          className="w-full h-9 px-2 rounded-lg border border-[#E6DFD3] bg-white font-mono text-xs tabular-nums"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[10px] font-semibold text-[#57534E] mb-1">Stock Qty</label>
                        <input
                          type="number"
                          min={0}
                          required
                          value={variant.stockQuantity}
                          onChange={(e) => updateVariant(idx, 'stockQuantity', e.target.value)}
                          className="w-full h-9 px-2 rounded-lg border border-[#E6DFD3] bg-white font-mono text-xs tabular-nums"
                        />
                      </div>
                      <div className="sm:col-span-1 flex justify-end">
                        <button
                          type="button"
                          disabled={branch.variants.length === 1}
                          onClick={() =>
                            setBranch((prev) => ({
                              ...prev,
                              variants: prev.variants.filter((_, rowIdx) => rowIdx !== idx),
                            }))
                          }
                          aria-label="Remove size"
                          className="h-9 w-9 rounded-lg border border-[#E6DFD3] bg-white text-[#57534E] hover:text-[#B91C1C] disabled:opacity-35 flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Step 3: Frame Callout Measurements */}
          <div className="rounded-2xl bg-white border border-[#E2CFA8] p-4 space-y-2.5 shadow-2xs">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#143326]">
              Frame Callout Dimensions
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {[
                ['Head Size', headSideHeightIn, setHeadSideHeightIn],
                ['Leg Size', legSideHeightIn, setLegSideHeightIn],
                ['Side Box', sideBarSize, setSideBarSize],
                ['Leg Thickness', legThickness, setLegThickness],
              ].map(([lbl, val, setter]) => (
                <div key={lbl as string}>
                  <label className="block text-[11px] font-medium text-[#57534E] mb-1">
                    {lbl as string}
                  </label>
                  <input
                    type="text"
                    value={val as string}
                    onChange={(e) => (setter as (v: string) => void)(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg border border-[#E6DFD3] bg-[#FAFAF8] font-mono text-xs focus:outline-none focus:border-[#143326]"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Step 4: Suggested Dr. Well Care Mattresses */}
          <div className="rounded-2xl bg-white border border-[#E2CFA8] p-4 space-y-2.5 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#143326]">
                  Suggested Mattresses (Dr. Well Care)
                </h3>
                <p className="text-[11px] text-[#57534E]">
                  Pick mattresses to recommend with this cot (leave empty to auto-pick top 3 picks).
                </p>
              </div>
              {suggestedMattressSlugs.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSuggestedMattressSlugs([])}
                  className="text-[11px] font-semibold text-[#A6752A] hover:underline cursor-pointer"
                >
                  Clear ({suggestedMattressSlugs.length})
                </button>
              )}
            </div>

            {mattresses.length === 0 ? (
              <p className="text-xs text-[#71717A] italic">
                Loading mattress catalog from drwellcaremattress.com...
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                {mattresses.map((m) => {
                  const selected = suggestedMattressSlugs.includes(m.slug);
                  const basePrice = m.variants[0]?.priceRupees;
                  return (
                    <button
                      key={m.slug}
                      type="button"
                      onClick={() =>
                        setSuggestedMattressSlugs((prev) =>
                          prev.includes(m.slug)
                            ? prev.filter((s) => s !== m.slug)
                            : [...prev, m.slug]
                        )
                      }
                      className={`flex items-center gap-2.5 p-2 rounded-xl border text-left transition-all cursor-pointer ${
                        selected
                          ? 'bg-[#143326] border-[#143326] text-white'
                          : 'bg-[#FAF6EE]/60 border-[#E6DFD3] text-[#18181B] hover:border-[#D4A14A]'
                      }`}
                    >
                      {m.imageUrl && (
                        <img
                          src={m.imageUrl}
                          alt={m.name}
                          className="w-10 h-10 rounded-lg object-cover shrink-0 bg-white"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold truncate">{m.name}</p>
                        <p
                          className={`text-[10px] truncate ${
                            selected ? 'text-[#F5C56B]' : 'text-[#57534E]'
                          }`}
                        >
                          {m.category}
                          {basePrice ? ` · From ₹${basePrice.toLocaleString('en-IN')}` : ''}
                        </p>
                      </div>
                      <span
                        className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                          selected
                            ? 'border-[#F5C56B] bg-[#F5C56B] text-[#143326]'
                            : 'border-[#D4CFC7]'
                        }`}
                      >
                        {selected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="pt-1 flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-5 rounded-full border border-[#E2CFA8] bg-white text-xs font-semibold text-[#18181B] hover:bg-[#F3ECE1] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || Boolean(uploadingField)}
              className="h-10 px-6 rounded-full bg-gradient-to-r from-[#0F2A1F] via-[#143326] to-[#1D4836] border border-[#D4A14A]/70 text-white text-xs font-bold uppercase tracking-wider shadow-md hover:brightness-110 disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Saving Bed...' : editProduct ? 'Update Wood Bed' : 'Save Wood Bed'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
