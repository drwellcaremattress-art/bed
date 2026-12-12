import { useEffect, useState, type FormEvent } from 'react';
import { BedDouble, Check, Image as ImageIcon, Plus, Star, Trash2, Upload, Video, X } from 'lucide-react';
import {
  DEFAULT_SOFA_COLORS,
  normalizeBedCollection,
  type BedCollection,
  type BedSize,
  type CreateBedPayload,
  type HybridLegChoice,
  type MattressProduct,
  type SofaColorOption,
  type WoodBedProduct,
  type WoodChoice,
} from '../types/inventory.ts';
import { storeApi } from '../lib/storeApi.ts';
import { recommendedMattressDimension } from '../lib/mattresses.ts';
import {
  computeHybridLegPriceCents,
  computeWoodPlatformPriceCents,
  HYBRID_LEG_OPTIONS,
  promotePrimaryImage,
  WOOD_OPTIONS,
} from '../lib/woodPricing.ts';
import { ORIGINAL_COT_PHOTOS } from '../data/originalImages.ts';
import { ResilientImage } from './ResilientImage.tsx';

interface AddBedModalProps {
  isOpen: boolean;
  editProduct?: WoodBedProduct | null;
  defaultCollection?: BedCollection;
  onClose: () => void;
  onCreate: (payload: CreateBedPayload) => Promise<void>;
  onUpdate?: (productId: string, payload: CreateBedPayload) => Promise<void>;
}

const DEFAULT_COT_PHOTO =
  '/src/assets/images/original/WhatsApp%20Image%202026-11-20%20at%204.46.11%20PM(1).jpeg';

const DIMENSIONS_BY_SIZE: Record<BedSize, { dimensionsIn: string; weightLbs: number }> = {
  Single: { dimensionsIn: '36" W × 75" L × 40" H', weightLbs: 115 },
  Diwan: { dimensionsIn: '48" W × 75" L × 40" H', weightLbs: 145 },
  Double: { dimensionsIn: '64" W × 37" D × 41" H (2-Seater)', weightLbs: 155 },
  Queen: { dimensionsIn: '60" W × 75" L × 40" H', weightLbs: 185 },
  Triple: { dimensionsIn: '84" W × 37" D × 41" H (3-Seater)', weightLbs: 210 },
  King: { dimensionsIn: '72" W × 75" L × 40" H', weightLbs: 215 },
  'Five Seater': { dimensionsIn: '122" W × 37" D × 41" H (5-Seater)', weightLbs: 325 },
  'Super King': { dimensionsIn: '78" W × 84" L × 44" H', weightLbs: 245 },
};

interface DraftVariant {
  id?: string;
  sizeLabel: BedSize;
  dimensionsIn: string;
  suggestedMattressDim: string;
  priceRupees: string;
  stockQuantity: string;
  imageUrl?: string;
}

interface WoodBranchDraft {
  fullWoodExtraRupees: string;
  variants: DraftVariant[];
}

function makeDefaultBranch(wood: WoodChoice, col: BedCollection = 'Solid'): WoodBranchDraft {
  const sizes: BedSize[] = ['Single', 'Diwan', 'Queen', 'King'];
  const isHybrid = col === 'Hybrid';
  return {
    fullWoodExtraRupees: String(WOOD_OPTIONS[wood].fullWoodExtraCents / 100),
    variants: sizes.map((sizeLabel) => ({
      sizeLabel,
      dimensionsIn: DIMENSIONS_BY_SIZE[sizeLabel].dimensionsIn,
      suggestedMattressDim: recommendedMattressDimension(sizeLabel).label,
      priceRupees: String(
        (isHybrid
          ? computeHybridLegPriceCents(sizeLabel, '4x3 Leg')
          : computeWoodPlatformPriceCents(sizeLabel, wood, 'Plywood Platform')) / 100
      ),
      stockQuantity: sizeLabel === 'King' ? '4' : '6',
    })),
  };
}

function buildBranchFromProduct(product: WoodBedProduct, wood: WoodChoice): WoodBranchDraft {
  const isTeak = wood === 'Teak Wood';
  const col = normalizeBedCollection(product.collection);
  const explicitVariants = product.variants.filter((v) => v.woodChoice === wood);
  const legacyVariants = product.variants.filter((v) => !v.woodChoice);
  let sourceVariants = explicitVariants.length > 0 ? explicitVariants : legacyVariants;
  if (col !== 'Solid' && sourceVariants.length === 0) {
    const seenSizes = new Set<BedSize>();
    sourceVariants = product.variants.filter((v) => {
      if (seenSizes.has(v.sizeLabel)) return false;
      seenSizes.add(v.sizeLabel);
      return true;
    });
  }

  const variants: DraftVariant[] =
    sourceVariants.length > 0
      ? sourceVariants.map((v) => ({
          ...(v.id ? { id: v.id } : {}),
          sizeLabel: v.sizeLabel,
          dimensionsIn: v.dimensionsIn,
          suggestedMattressDim: recommendedMattressDimension(
            v.sizeLabel,
            v.suggestedMattressDim
          ).label,
          ...(v.imageUrl ? { imageUrl: v.imageUrl } : {}),
          priceRupees: String(
            Math.round(
              (col !== 'Solid' || v.woodChoice === wood
                ? v.priceCents
                : computeWoodPlatformPriceCents(v.sizeLabel, wood, 'Plywood Platform')) / 100
            )
          ),
          stockQuantity: String(v.stockQuantity),
        }))
      : makeDefaultBranch(wood, col).variants;

  const extraCents = isTeak
    ? (product.teakFullWoodExtraCents ?? WOOD_OPTIONS['Teak Wood'].fullWoodExtraCents)
    : (product.mahoganyFullWoodExtraCents ?? WOOD_OPTIONS['Mahogany Wood'].fullWoodExtraCents);

  return {
    fullWoodExtraRupees: String(Math.round(extraCents / 100)),
    variants,
  };
}

export function AddBedModal({
  isOpen,
  editProduct,
  defaultCollection = 'Hybrid',
  onClose,
  onCreate,
  onUpdate,
}: AddBedModalProps) {
  const [name, setName] = useState('');
  const [collection, setCollection] = useState<BedCollection>(defaultCollection);
  const [imageUrl, setImageUrl] = useState(DEFAULT_COT_PHOTO);
  const [hybrid4x4ImageUrl, setHybrid4x4ImageUrl] = useState('');
  const [hybrid4x3ImageUrl, setHybrid4x3ImageUrl] = useState('');
  const [plywoodPlatformImageUrl, setPlywoodPlatformImageUrl] = useState('');
  const [fullSolidWoodImageUrl, setFullSolidWoodImageUrl] = useState('');
  const [colorOptions, setColorOptions] = useState<SofaColorOption[]>(() =>
    DEFAULT_SOFA_COLORS.map((c) => ({ ...c }))
  );
  const [galleryImages, setGalleryImages] = useState<string[]>([]);
  const [videoUrl, setVideoUrl] = useState('');
  const [activeWoodTab, setActiveWoodTab] = useState<WoodChoice>('Teak Wood');
  const [activeHybridTab, setActiveHybridTab] = useState<HybridLegChoice>('4x4 Leg (PH Top)');
  const [hybrid4x4Prices, setHybrid4x4Prices] = useState<Record<string, string>>({});
  const [hybrid4x3Prices, setHybrid4x3Prices] = useState<Record<string, string>>({});
  const [teak, setTeak] = useState<WoodBranchDraft>(() => makeDefaultBranch('Teak Wood', 'Hybrid'));
  const [mahogany, setMahogany] = useState<WoodBranchDraft>(() => makeDefaultBranch('Mahogany Wood', 'Hybrid'));
  const [headSideHeightIn, setHeadSideHeightIn] = useState('40"');
  const [legSideHeightIn, setLegSideHeightIn] = useState('20"');
  const [sideBarSize, setSideBarSize] = useState('5" × 2"');
  const [legThickness, setLegThickness] = useState('4" × 4" (PH Top) / 4" × 3"');
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [showFolderPicker, setShowFolderPicker] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [mattresses, setMattresses] = useState<MattressProduct[]>([]);
  const [suggestedMattressSlugs, setSuggestedMattressSlugs] = useState<string[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    setActiveWoodTab('Teak Wood');
    setActiveHybridTab('4x4 Leg (PH Top)');
    void storeApi.listMattresses().then(setMattresses);
    const buildHybridPriceMap = (
      leg: HybridLegChoice,
      source?: WoodBedProduct
    ): Record<string, string> => {
      const sizes: BedSize[] = ['Single', 'Diwan', 'Double', 'Queen', 'Triple', 'King', 'Five Seater', 'Super King'];
      const map: Record<string, string> = {};
      for (const sz of sizes) {
        const matched = source?.variants.find((v) => v.sizeLabel === sz);
        map[sz] = String(
          Math.round(computeHybridLegPriceCents(sz, leg, matched?.priceCents ?? 1300000, source) / 100)
        );
      }
      return map;
    };
    if (editProduct) {
      setName(editProduct.name);
      const editCol = normalizeBedCollection(editProduct.collection);
      setCollection(editCol);
      setImageUrl(editProduct.imageUrl || editProduct.teakImageUrl || DEFAULT_COT_PHOTO);
      setHybrid4x4ImageUrl(
        editProduct.hybrid4x4ImageUrl ||
          editProduct.imageUrl ||
          DEFAULT_COT_PHOTO
      );
      setHybrid4x3ImageUrl(
        editProduct.hybrid4x3ImageUrl || editProduct.galleryImages?.[0] || ''
      );
      setPlywoodPlatformImageUrl(
        editProduct.plywoodPlatformImageUrl ||
          editProduct.imageUrl ||
          DEFAULT_COT_PHOTO
      );
      setFullSolidWoodImageUrl(
        editProduct.fullSolidWoodImageUrl || editProduct.galleryImages?.[0] || ''
      );
      setGalleryImages(
        editProduct.galleryImages?.length
          ? editProduct.galleryImages
          : (editProduct.teakGalleryImages ?? [])
      );
      setVideoUrl(editProduct.videoUrl || editProduct.teakVideoUrl || '');
      setTeak(buildBranchFromProduct(editProduct, 'Teak Wood'));
      setMahogany(buildBranchFromProduct(editProduct, 'Mahogany Wood'));
      setHybrid4x4Prices(buildHybridPriceMap('4x4 Leg (PH Top)', editProduct));
      setHybrid4x3Prices(buildHybridPriceMap('4x3 Leg', editProduct));
      setHeadSideHeightIn(editProduct.specs?.headSideHeightIn || '40"');
      setLegSideHeightIn(editProduct.specs?.legSideHeightIn || '20"');
      setSideBarSize(editProduct.specs?.sideBarSize || '5" × 2"');
      setLegThickness(
        editProduct.specs?.legThickness ||
          (editCol === 'Hybrid' ? '4" × 4" (PH Top) / 4" × 3"' : '4" × 4"')
      );
      setSuggestedMattressSlugs(editProduct.suggestedMattressSlugs || []);
      setColorOptions(
        editProduct.colorOptions?.length
          ? editProduct.colorOptions.map((c) => ({ ...c }))
          : DEFAULT_SOFA_COLORS.map((c) => ({ ...c }))
      );
    } else {
      setName('');
      setCollection(defaultCollection);
      setImageUrl(DEFAULT_COT_PHOTO);
      setHybrid4x4ImageUrl(DEFAULT_COT_PHOTO);
      setHybrid4x3ImageUrl('');
      setPlywoodPlatformImageUrl(DEFAULT_COT_PHOTO);
      setFullSolidWoodImageUrl('');
      setColorOptions(DEFAULT_SOFA_COLORS.map((c) => ({ ...c })));
      setGalleryImages([]);
      setVideoUrl('');
      setTeak(makeDefaultBranch('Teak Wood', defaultCollection));
      setMahogany(makeDefaultBranch('Mahogany Wood', defaultCollection));
      setHybrid4x4Prices(buildHybridPriceMap('4x4 Leg (PH Top)'));
      setHybrid4x3Prices(buildHybridPriceMap('4x3 Leg'));
      setHeadSideHeightIn('40"');
      setLegSideHeightIn('20"');
      setSideBarSize('5" × 2"');
      setLegThickness(defaultCollection === 'Hybrid' ? '4" × 4" (PH Top) / 4" × 3"' : '4" × 4"');
      setSuggestedMattressSlugs([]);
    }
  }, [isOpen, editProduct, defaultCollection]);

  if (!isOpen) return null;

  const isSolidCollection = collection === 'Solid';
  const isHybridCollection = collection === 'Hybrid';
  const isSofaCollection = collection === 'Upholstery Sofa';
  const isTeakTab = !isSolidCollection || activeWoodTab === 'Teak Wood';
  const branch = isTeakTab ? teak : mahogany;
  const setBranch = (updater: (prev: WoodBranchDraft) => WoodBranchDraft) => {
    if (isTeakTab) setTeak(updater);
    else setMahogany(updater);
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
          suggestedMattressDim: recommendedMattressDimension(nextSize).label,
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
            suggestedMattressDim: recommendedMattressDimension(nextSize).label,
            priceRupees: String(
              computeWoodPlatformPriceCents(nextSize, activeWoodTab, 'Plywood Platform') / 100
            ),
          };
        }
        return { ...v, [field]: val };
      }),
    }));
  };

  const handleSetAsPrimary = (nextUrl: string) => {
    const promoted = promotePrimaryImage(imageUrl, galleryImages, nextUrl);
    setImageUrl(promoted.imageUrl);
    setGalleryImages(promoted.galleryImages);
  };

  const handleAddToGallery = (url: string) => {
    const clean = url.trim();
    if (!clean || clean === imageUrl.trim()) return;
    setGalleryImages((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
  };

  const handleColorPhotoUpload = async (colorIdx: number, files: FileList | null) => {
    if (!files || files.length === 0) return;
    setErrorMsg('');
    setUploadingField(`color-${colorIdx}`);
    try {
      const uploadedUrl = await storeApi.uploadMedia(files[0]);
      setColorOptions((prev) =>
        prev.map((c, idx) => (idx === colorIdx ? { ...c, imageUrl: uploadedUrl } : c))
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Colour photo upload failed.');
    } finally {
      setUploadingField(null);
    }
  };

  const handleFileUpload = async (
    files: FileList | null,
    target: 'photo' | 'gallery' | 'video' | 'hybrid4x4' | 'hybrid4x3' | 'plywood' | 'fullSolidWood'
  ) => {
    if (!files || files.length === 0) return;
    setErrorMsg('');
    setUploadingField(target);
    try {
      for (const file of Array.from(files)) {
        const uploadedUrl = await storeApi.uploadMedia(file);
        if (target === 'photo') {
          setImageUrl(uploadedUrl);
          if (isHybridCollection && !hybrid4x4ImageUrl) setHybrid4x4ImageUrl(uploadedUrl);
          if (isSolidCollection && !plywoodPlatformImageUrl) setPlywoodPlatformImageUrl(uploadedUrl);
        } else if (target === 'hybrid4x4') {
          setHybrid4x4ImageUrl(uploadedUrl);
          setImageUrl(uploadedUrl);
        } else if (target === 'hybrid4x3') {
          setHybrid4x3ImageUrl(uploadedUrl);
        } else if (target === 'plywood') {
          setPlywoodPlatformImageUrl(uploadedUrl);
          setImageUrl(uploadedUrl);
        } else if (target === 'fullSolidWood') {
          setFullSolidWoodImageUrl(uploadedUrl);
        } else if (target === 'gallery') {
          setGalleryImages((prev) => [...prev, uploadedUrl]);
        } else if (target === 'video') {
          setVideoUrl(uploadedUrl);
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
    const cleanPhoto = imageUrl.trim();
    if (!cleanPhoto) {
      setErrorMsg('Please provide the bed main photo.');
      return;
    }
    if (isSolidCollection && (teak.variants.length === 0 || mahogany.variants.length === 0)) {
      setErrorMsg('Both Teak Wood and Mahogany Wood must have at least one size variant.');
      return;
    }
    if (!isSolidCollection && teak.variants.length === 0) {
      setErrorMsg('Please add at least one size variant.');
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

      const mapVariants = (list: DraftVariant[], wood: WoodChoice | undefined, code: string) =>
        list.map((v, idx) => ({
          ...(v.id ? { id: v.id } : {}),
          sku: `TN-${prefix}-${code}-${v.sizeLabel.slice(0, 2).toUpperCase()}-${idx + 1}`,
          sizeLabel: v.sizeLabel,
          ...(wood ? { woodChoice: wood } : {}),
          ...(v.imageUrl?.trim() ? { imageUrl: v.imageUrl.trim() } : {}),
          dimensionsIn: v.dimensionsIn.trim() || DIMENSIONS_BY_SIZE[v.sizeLabel].dimensionsIn,
          suggestedMattressDim: recommendedMattressDimension(
            v.sizeLabel,
            v.suggestedMattressDim
          ).label,
          weightLbs: DIMENSIONS_BY_SIZE[v.sizeLabel].weightLbs,
          priceCents: Math.max(10000, Math.round((Number(v.priceRupees) || 13000) * 100)),
          stockQuantity: Math.max(0, Math.floor(Number(v.stockQuantity) || 0)),
          reorderThreshold: 3,
        }));

      const cleanVideo = videoUrl.trim();
      const clean4x4 = hybrid4x4ImageUrl.trim() || cleanPhoto;
      const clean4x3 = hybrid4x3ImageUrl.trim();
      const cleanPlywood = plywoodPlatformImageUrl.trim() || cleanPhoto;
      const cleanFullSolid = fullSolidWoodImageUrl.trim();
      const extraPlatformPhoto = isHybridCollection ? clean4x3 : isSolidCollection ? cleanFullSolid : '';
      const resolvedGallery =
        extraPlatformPhoto && !galleryImages.includes(extraPlatformPhoto)
          ? [extraPlatformPhoto, ...galleryImages]
          : galleryImages;
      const payload: CreateBedPayload = {
        name: cleanName,
        collection,
        woodSpecies:
          editProduct?.woodSpecies ||
          (isHybridCollection
            ? 'Hybrid Timber & 18 mm PH Top (5-Yr Warranty)'
            : 'Teak Wood & Mahogany Wood'),
        timberOrigin: editProduct?.timberOrigin || 'Pollachi & Karaikudi Guild, Tamil Nadu',
        joineryMethod: editProduct?.joineryMethod || 'Wedged mortise & tenon',
        finishType: editProduct?.finishType || 'Cold-pressed linseed & beeswax',
        leadTimeDays: editProduct?.leadTimeDays || 8,
        description:
          editProduct?.description ||
          (isHybridCollection
            ? `Hybrid wood ${cleanName} available in 4" × 4" Leg (PH Top) and 4" × 3" Leg builds with a 5-year warranty.`
            : `Handcrafted solid wood ${cleanName} available in Teak Wood and Mahogany Wood.`),
        imageUrl: cleanPhoto,
        ...(isHybridCollection
          ? (() => {
              const p4x4: Partial<Record<BedSize, number>> = {};
              const p4x3: Partial<Record<BedSize, number>> = {};
              for (const v of teak.variants) {
                const v4x4 = Number(hybrid4x4Prices[v.sizeLabel]);
                const v4x3 = Number(hybrid4x3Prices[v.sizeLabel]);
                p4x4[v.sizeLabel] = Math.max(
                  10000,
                  Math.round(
                    (Number.isFinite(v4x4) && v4x4 > 0
                      ? v4x4
                      : computeHybridLegPriceCents(v.sizeLabel, '4x4 Leg (PH Top)') / 100) * 100
                  )
                );
                p4x3[v.sizeLabel] = Math.max(
                  10000,
                  Math.round(
                    (Number.isFinite(v4x3) && v4x3 > 0
                      ? v4x3
                      : computeHybridLegPriceCents(v.sizeLabel, '4x3 Leg') / 100) * 100
                  )
                );
              }
              return {
                hybrid4x4ImageUrl: clean4x4,
                hybrid4x3ImageUrl: clean4x3,
                hybrid4x4PricesCents: p4x4,
                hybrid4x3PricesCents: p4x3,
              };
            })()
          : {}),
        ...(isSolidCollection
          ? {
              plywoodPlatformImageUrl: cleanPlywood,
              fullSolidWoodImageUrl: cleanFullSolid,
            }
          : {}),
        ...(isSofaCollection
          ? {
              colorOptions: colorOptions
                .map((c) => ({
                  name: c.name.trim(),
                  ...(c.hex?.trim() ? { hex: c.hex.trim() } : {}),
                  ...(c.imageUrl?.trim() ? { imageUrl: c.imageUrl.trim() } : {}),
                }))
                .filter((c) => Boolean(c.name)),
            }
          : {}),
        galleryImages: resolvedGallery,
        videoUrl: cleanVideo,
        teakImageUrl: cleanPhoto,
        teakGalleryImages: resolvedGallery,
        teakVideoUrl: cleanVideo,
        teakFullWoodExtraCents: Math.max(
          0,
          Math.round((Number(teak.fullWoodExtraRupees) || 0) * 100)
        ),
        mahoganyImageUrl: cleanPhoto,
        mahoganyGalleryImages: resolvedGallery,
        mahoganyVideoUrl: cleanVideo,
        mahoganyFullWoodExtraCents: Math.max(
          0,
          Math.round((Number(mahogany.fullWoodExtraRupees) || 0) * 100)
        ),
        specs: {
          headSideHeightIn: headSideHeightIn.trim() || '40"',
          legSideHeightIn: legSideHeightIn.trim() || '20"',
          sideBarSize: sideBarSize.trim() || '5" × 2"',
          legThickness: legThickness.trim() || (isHybridCollection ? '4" × 4" (PH Top) / 4" × 3"' : '4" × 4"'),
          baseSpec: isHybridCollection
            ? '18 mm Plywood Top · 5-Year Warranty (4×4 PH Top / 4×3 Leg)'
            : `Plywood Platform (Full Wood +₹${teak.fullWoodExtraRupees || '12000'} Teak / +₹${mahogany.fullWoodExtraRupees || '10000'} Mahogany)`,
          crossBarsCount: 4,
        },
        variants: isSolidCollection
          ? [
              ...mapVariants(teak.variants, 'Teak Wood', 'TEK'),
              ...mapVariants(mahogany.variants, 'Mahogany Wood', 'MHG'),
            ]
          : mapVariants(
              isHybridCollection
                ? teak.variants.map((v) => ({
                    ...v,
                    priceRupees:
                      hybrid4x3Prices[v.sizeLabel] || v.priceRupees || '13000',
                  }))
                : teak.variants,
              undefined,
              isHybridCollection ? 'HYB' : 'COT'
            ),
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
                onChange={(e) => {
                  const nextCol = e.target.value as BedCollection;
                  setCollection(nextCol);
                  if (!editProduct && (nextCol === 'Hybrid' || nextCol === 'Solid')) {
                    setTeak(makeDefaultBranch('Teak Wood', nextCol));
                    setMahogany(makeDefaultBranch('Mahogany Wood', nextCol));
                    setLegThickness(
                      nextCol === 'Hybrid' ? '4" × 4" (PH Top) / 4" × 3"' : '4" × 4"'
                    );
                  }
                }}
                className="w-full h-10 px-3 rounded-xl border border-[#E6DFD3] bg-[#FAFAF8] text-sm font-medium focus:outline-none focus:border-[#143326]"
              >
                <option value="Hybrid">Hybrid Wood</option>
                <option value="Solid">Solid Wood</option>
                <option value="Upholstery Cot">Upholstery Cot</option>
                <option value="Upholstery Sofa">Upholstery Sofa</option>
                <option value="Recliner">Recliner</option>
              </select>
            </div>
          </div>

          {/* Step 2: Shared Bed Photos & Video (Single Gallery across Wood Options) */}
          <div className="rounded-2xl bg-white border border-[#E2CFA8] p-4 space-y-3 shadow-2xs">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#143326]">
              Bed Photos &amp; Video
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
              <div className="sm:col-span-5 rounded-xl border border-[#E6DFD3] bg-[#FAF6EE]/60 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#143326]">
                    <ImageIcon className="w-3.5 h-3.5 text-[#A6752A]" aria-hidden="true" />
                    Primary Image *
                  </span>
                  <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#143326] text-white text-[11px] font-semibold hover:bg-[#1E4735] cursor-pointer">
                    <Upload className="w-3 h-3 text-[#F5C56B]" aria-hidden="true" />
                    <span>{uploadingField === 'photo' ? '...' : 'Upload'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      onChange={(e) => void handleFileUpload(e.target.files, 'photo')}
                    />
                  </label>
                </div>
                <div className="relative aspect-[16/10] w-full rounded-lg border-2 border-[#D4A14A] bg-white overflow-hidden">
                  <span className="absolute top-1.5 left-1.5 z-10 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#143326] text-[#F5C56B] text-[10px] font-bold shadow-xs">
                    <Star className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
                    Primary
                  </span>
                  <ResilientImage
                    src={imageUrl || '/logo.png'}
                    alt={name || 'Bed preview'}
                    className="w-full h-full object-contain"
                  />
                </div>
                <input
                  type="text"
                  required
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="Or paste photo URL..."
                  className="w-full h-8 px-2.5 rounded-lg border border-[#E6DFD3] bg-white text-[11px] font-mono text-[#57534E]"
                />
              </div>

              <div className="sm:col-span-7 space-y-3">
                <div className="rounded-xl border border-[#E6DFD3] bg-[#FAFAF8] p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#18181B]">
                      Extra Gallery Photos ({galleryImages.length})
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setShowFolderPicker((v) => !v)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#D4A14A] bg-[#FAF6EE] text-[11px] font-semibold text-[#143326] hover:bg-[#F3ECE1] cursor-pointer"
                      >
                        <ImageIcon className="w-3 h-3 text-[#A6752A]" aria-hidden="true" />
                        <span>{showFolderPicker ? 'Hide Folder Photos' : 'Folder Photos'}</span>
                      </button>
                      <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E2CFA8] bg-white text-[11px] font-semibold text-[#143326] hover:bg-[#FAF6EE] cursor-pointer">
                        <Upload className="w-3 h-3" aria-hidden="true" />
                        <span>{uploadingField === 'gallery' ? 'Uploading...' : '+ Upload Photos'}</span>
                        <input
                          type="file"
                          multiple
                          accept="image/jpeg,image/png,image/webp"
                          className="sr-only"
                          onChange={(e) => void handleFileUpload(e.target.files, 'gallery')}
                        />
                      </label>
                    </div>
                  </div>
                  {galleryImages.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {galleryImages.map((gUrl, idx) => (
                        <div
                          key={`${gUrl}-${idx}`}
                          className="relative w-24 rounded-lg border border-[#E6DFD3] overflow-hidden bg-white p-1 space-y-1"
                        >
                          <div className="relative h-14 rounded overflow-hidden bg-[#FAF6EE]">
                            <ResilientImage src={gUrl} alt={`Gallery ${idx + 1}`} className="w-full h-full object-contain" />
                            <button
                              type="button"
                              onClick={() =>
                                setGalleryImages((prev) => prev.filter((_, i) => i !== idx))
                              }
                              aria-label="Remove photo"
                              className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/75 text-white text-[10px] flex items-center justify-center cursor-pointer"
                            >
                              ×
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleSetAsPrimary(gUrl)}
                            className="w-full py-0.5 rounded bg-[#143326] text-[#F5C56B] text-[10px] font-semibold hover:bg-[#1E4735] cursor-pointer"
                          >
                            Set Primary
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-[#78716C]">No extra gallery photos added yet.</p>
                  )}

                  {showFolderPicker && (
                    <div className="pt-2 mt-2 border-t border-[#E6DFD3] space-y-2">
                      <p className="text-[11px] font-semibold text-[#143326]">
                        Original Folder Photos — click Set Primary or + Gallery
                      </p>
                      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-48 overflow-y-auto pr-1">
                        {ORIGINAL_COT_PHOTOS.map((photo) => {
                          const isPrimary = imageUrl.trim() === photo.url;
                          const inGallery = galleryImages.includes(photo.url);
                          return (
                            <div
                              key={photo.filename}
                              className={`rounded-lg border p-1 bg-white space-y-1 ${
                                isPrimary ? 'border-[#143326] ring-1 ring-[#D4A14A]' : 'border-[#E6DFD3]'
                              }`}
                            >
                              <div className="aspect-[4/3] rounded overflow-hidden bg-[#FAF6EE]">
                                <ResilientImage
                                  src={photo.url}
                                  alt={photo.label}
                                  className="w-full h-full object-contain"
                                />
                              </div>
                              <div className="flex gap-1">
                                <button
                                  type="button"
                                  disabled={isPrimary}
                                  onClick={() => handleSetAsPrimary(photo.url)}
                                  className={`flex-1 py-0.5 rounded text-[9px] font-semibold cursor-pointer ${
                                    isPrimary
                                      ? 'bg-[#143326] text-[#F5C56B]'
                                      : 'bg-[#FAF6EE] text-[#143326] border border-[#E2CFA8] hover:bg-[#F3ECE1]'
                                  }`}
                                >
                                  {isPrimary ? 'Primary' : 'Set Primary'}
                                </button>
                                {!isPrimary && !inGallery && (
                                  <button
                                    type="button"
                                    onClick={() => handleAddToGallery(photo.url)}
                                    className="px-1.5 py-0.5 rounded bg-white border border-[#E6E4DE] text-[9px] font-semibold text-[#57534E] hover:border-[#143326] cursor-pointer"
                                  >
                                    +2nd
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-[#E6DFD3] bg-[#FAFAF8] p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#18181B]">
                      <Video className="w-3.5 h-3.5 text-[#A6752A]" aria-hidden="true" />
                      Product Video (Optional)
                    </span>
                    <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E2CFA8] bg-white text-[11px] font-semibold text-[#143326] hover:bg-[#FAF6EE] cursor-pointer">
                      <Upload className="w-3 h-3" aria-hidden="true" />
                      <span>{uploadingField === 'video' ? 'Uploading...' : 'Upload Video'}</span>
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
                    value={videoUrl}
                    onChange={(e) => setVideoUrl(e.target.value)}
                    placeholder="YouTube link or /api/uploads/video.mp4"
                    className="w-full h-8 px-2.5 rounded-lg border border-[#E6DFD3] bg-white text-[11px] font-mono text-[#57534E]"
                  />
                </div>
              </div>
            </div>

            {isHybridCollection && (
              <div className="mt-3 rounded-xl border border-[#D4A14A]/60 bg-[#FAF6EE] p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#143326]">
                    Hybrid Leg Build Photos (Switches Live When Customer Picks 4&quot;×4&quot; vs 4&quot;×3&quot;)
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-[#143326] text-[#F5C56B] text-[10px] font-semibold">
                    5-Year Warranty
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-xl border border-[#E2CFA8] bg-white p-2.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-[#143326]">
                        4&quot; × 4&quot; Leg (PH Top) Photo
                      </span>
                      <label className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#143326] text-white text-[10px] font-semibold cursor-pointer">
                        <Upload className="w-3 h-3 text-[#F5C56B]" />
                        <span>{uploadingField === 'hybrid4x4' ? '...' : 'Upload'}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="sr-only"
                          onChange={(e) => void handleFileUpload(e.target.files, 'hybrid4x4')}
                        />
                      </label>
                    </div>
                    <div className="aspect-[16/10] w-full rounded-lg border border-[#E6DFD3] bg-[#FAF6EE] overflow-hidden">
                      <ResilientImage
                        src={hybrid4x4ImageUrl || imageUrl || '/logo.png'}
                        alt="4x4 Leg PH Top"
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <input
                      type="text"
                      value={hybrid4x4ImageUrl}
                      onChange={(e) => setHybrid4x4ImageUrl(e.target.value)}
                      placeholder="Defaults to Primary Image URL..."
                      className="w-full h-8 px-2 rounded-lg border border-[#E6DFD3] bg-[#FAFAF8] text-[11px] font-mono text-[#57534E]"
                    />
                  </div>

                  <div className="rounded-xl border border-[#E2CFA8] bg-white p-2.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-[#143326]">
                        4&quot; × 3&quot; Leg Photo
                      </span>
                      <label className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#143326] text-white text-[10px] font-semibold cursor-pointer">
                        <Upload className="w-3 h-3 text-[#F5C56B]" />
                        <span>{uploadingField === 'hybrid4x3' ? '...' : 'Upload'}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="sr-only"
                          onChange={(e) => void handleFileUpload(e.target.files, 'hybrid4x3')}
                        />
                      </label>
                    </div>
                    <div className="aspect-[16/10] w-full rounded-lg border border-[#E6DFD3] bg-[#FAF6EE] overflow-hidden">
                      <ResilientImage
                        src={hybrid4x3ImageUrl || galleryImages[0] || imageUrl || '/logo.png'}
                        alt="4x3 Leg"
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <input
                      type="text"
                      value={hybrid4x3ImageUrl}
                      onChange={(e) => setHybrid4x3ImageUrl(e.target.value)}
                      placeholder="Upload or paste 4×3 leg photo URL..."
                      className="w-full h-8 px-2 rounded-lg border border-[#E6DFD3] bg-[#FAFAF8] text-[11px] font-mono text-[#57534E]"
                    />
                  </div>
                </div>
              </div>
            )}

            {isSolidCollection && (
              <div className="mt-3 rounded-xl border border-[#D4A14A]/60 bg-[#FAF6EE] p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#143326]">
                    Solid Wood Platform Base Photos (Switches Live When Customer Picks Plywood vs Full Solid Wood)
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-[#143326] text-[#F5C56B] text-[10px] font-semibold">
                    2 Platform Builds
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-xl border border-[#E2CFA8] bg-white p-2.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-[#143326]">
                        Plywood Platform Photo
                      </span>
                      <label className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#143326] text-white text-[10px] font-semibold cursor-pointer">
                        <Upload className="w-3 h-3 text-[#F5C56B]" />
                        <span>{uploadingField === 'plywood' ? '...' : 'Upload'}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="sr-only"
                          onChange={(e) => void handleFileUpload(e.target.files, 'plywood')}
                        />
                      </label>
                    </div>
                    <div className="aspect-[16/10] w-full rounded-lg border border-[#E6DFD3] bg-[#FAF6EE] overflow-hidden">
                      <ResilientImage
                        src={plywoodPlatformImageUrl || imageUrl || '/logo.png'}
                        alt="Plywood Platform"
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <input
                      type="text"
                      value={plywoodPlatformImageUrl}
                      onChange={(e) => setPlywoodPlatformImageUrl(e.target.value)}
                      placeholder="Defaults to Primary Image URL..."
                      className="w-full h-8 px-2 rounded-lg border border-[#E6DFD3] bg-[#FAFAF8] text-[11px] font-mono text-[#57534E]"
                    />
                  </div>

                  <div className="rounded-xl border border-[#E2CFA8] bg-white p-2.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-[#143326]">
                        Full Solid Wood Photo
                      </span>
                      <label className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#143326] text-white text-[10px] font-semibold cursor-pointer">
                        <Upload className="w-3 h-3 text-[#F5C56B]" />
                        <span>{uploadingField === 'fullSolidWood' ? '...' : 'Upload'}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="sr-only"
                          onChange={(e) => void handleFileUpload(e.target.files, 'fullSolidWood')}
                        />
                      </label>
                    </div>
                    <div className="aspect-[16/10] w-full rounded-lg border border-[#E6DFD3] bg-[#FAF6EE] overflow-hidden">
                      <ResilientImage
                        src={fullSolidWoodImageUrl || galleryImages[0] || imageUrl || '/logo.png'}
                        alt="Full Solid Wood"
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <input
                      type="text"
                      value={fullSolidWoodImageUrl}
                      onChange={(e) => setFullSolidWoodImageUrl(e.target.value)}
                      placeholder="Upload or paste Full Solid Wood photo URL..."
                      className="w-full h-8 px-2 rounded-lg border border-[#E6DFD3] bg-[#FAFAF8] text-[11px] font-mono text-[#57534E]"
                    />
                  </div>
                </div>
              </div>
            )}
            {isSofaCollection && (
              <div className="mt-3 rounded-xl border border-[#D4A14A]/60 bg-[#FAF6EE] p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-[#143326]">
                      Sofa Upholstery Colours (Add, Edit, or Remove)
                    </p>
                    <p className="text-[11px] text-[#57534E]">
                      Saved to MongoDB and shown as selectable swatches on the Sofa product page.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setColorOptions((prev) => [
                        ...prev,
                        { name: `Colour ${prev.length + 1}`, hex: '#94A3B8' },
                      ])
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#143326] text-white text-[11px] font-semibold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#F5C56B]" />
                    <span>Add Colour</span>
                  </button>
                </div>

                {colorOptions.length === 0 ? (
                  <p className="text-[11px] text-[#57534E]">
                    No custom colours added (clicks Add Colour to configure swatches).
                  </p>
                ) : (
                  <div className="space-y-2">
                    {colorOptions.map((clr, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-[#E2CFA8] bg-white p-2.5 grid grid-cols-12 gap-2 items-center"
                      >
                        <div className="col-span-2 sm:col-span-1 flex justify-center">
                          <input
                            type="color"
                            value={/^#[0-9a-fA-F]{6}$/.test(clr.hex || '') ? clr.hex : '#64748B'}
                            onChange={(e) =>
                              setColorOptions((prev) =>
                                prev.map((row, rIdx) =>
                                  rIdx === idx ? { ...row, hex: e.target.value } : row
                                )
                              )
                            }
                            aria-label={`Swatch colour for ${clr.name}`}
                            className="w-8 h-8 rounded cursor-pointer border border-[#E6DFD3] bg-transparent p-0"
                          />
                        </div>
                        <div className="col-span-10 sm:col-span-4">
                          <input
                            type="text"
                            required
                            value={clr.name}
                            onChange={(e) =>
                              setColorOptions((prev) =>
                                prev.map((row, rIdx) =>
                                  rIdx === idx ? { ...row, name: e.target.value } : row
                                )
                              )
                            }
                            placeholder="e.g. White, Blue, Grey..."
                            className="w-full h-8 px-2.5 rounded-lg border border-[#E2CFA8] bg-[#FAFAF8] text-xs font-semibold"
                          />
                        </div>
                        <div className="col-span-9 sm:col-span-5 flex items-center gap-1.5">
                          <input
                            type="text"
                            value={clr.imageUrl || ''}
                            onChange={(e) =>
                              setColorOptions((prev) =>
                                prev.map((row, rIdx) =>
                                  rIdx === idx ? { ...row, imageUrl: e.target.value } : row
                                )
                              )
                            }
                            placeholder="Optional colour photo URL..."
                            className="flex-1 min-w-0 h-8 px-2 rounded-lg border border-[#E6DFD3] bg-[#FAFAF8] text-[11px] font-mono"
                          />
                          <label className="px-2 h-8 rounded-lg border border-[#E2CFA8] bg-white text-[10px] font-semibold text-[#143326] inline-flex items-center gap-1 cursor-pointer shrink-0">
                            <Upload className="w-3 h-3" />
                            <span>{uploadingField === `color-${idx}` ? '...' : 'Img'}</span>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              className="sr-only"
                              onChange={(e) => void handleColorPhotoUpload(idx, e.target.files)}
                            />
                          </label>
                        </div>
                        <div className="col-span-3 sm:col-span-2 flex justify-end">
                          <button
                            type="button"
                            onClick={() =>
                              setColorOptions((prev) => prev.filter((_, rIdx) => rIdx !== idx))
                            }
                            aria-label={`Remove ${clr.name}`}
                            className="h-8 px-2.5 rounded-lg border border-[#E6DFD3] bg-white text-[#57534E] hover:text-[#B91C1C] hover:border-[#FECACA] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Del</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Step 3: Pricing & Sizes */}
          <div className="rounded-2xl bg-white border border-[#E2CFA8] overflow-hidden shadow-2xs">
            {isSolidCollection && (
            <div className="p-3 bg-[#FAF6EE] border-b border-[#E2CFA8] grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(['Teak Wood', 'Mahogany Wood'] as WoodChoice[]).map((wc) => {
                const active = activeWoodTab === wc;
                const b = wc === 'Teak Wood' ? teak : mahogany;
                return (
                  <button
                    key={wc}
                    type="button"
                    onClick={() => setActiveWoodTab(wc)}
                    className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl border-2 text-left transition-all cursor-pointer ${
                      active
                        ? 'border-[#143326] bg-gradient-to-r from-[#0F2A1F] to-[#1A4332] text-white shadow-sm'
                        : 'border-[#E2CFA8] bg-white text-[#18181B] hover:border-[#C9924A]'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`w-3.5 h-3.5 rounded-full shrink-0 border ${
                        wc === 'Teak Wood'
                          ? 'bg-[#C48B3B] border-[#F5C56B]/60'
                          : 'bg-[#6E3422] border-[#E2CFA8]/60'
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold leading-tight">{wc}</p>
                      <p className={`text-[10px] mt-0.5 ${active ? 'text-[#F5C56B]' : 'text-[#57534E]'}`}>
                        {b.variants.length} sizes · Price &amp; Stock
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
            )}

            <div className="p-4 space-y-4">
              {isSolidCollection ? (
              <div className="rounded-xl border border-[#E6DFD3] bg-[#FAF6EE]/70 p-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[#143326]">
                    {activeWoodTab} — Full Solid Wood Upgrade Charge (₹)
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
              ) : isHybridCollection ? (
              <div className="space-y-2">
                <p className="text-[11px] font-bold text-[#143326] uppercase tracking-wider">
                  Select Leg &amp; Build to Edit Prices (5-Year Warranty)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(['4x4 Leg (PH Top)', '4x3 Leg'] as HybridLegChoice[]).map((leg) => {
                    const active = activeHybridTab === leg;
                    const priceMap = leg === '4x4 Leg (PH Top)' ? hybrid4x4Prices : hybrid4x3Prices;
                    const nums = branch.variants
                      .map((v) => Number(priceMap[v.sizeLabel]))
                      .filter((n) => Number.isFinite(n) && n > 0);
                    const minR = nums.length > 0 ? Math.min(...nums) : leg === '4x4 Leg (PH Top)' ? 15500 : 13000;
                    const maxR = nums.length > 0 ? Math.max(...nums) : leg === '4x4 Leg (PH Top)' ? 22000 : 21000;
                    const rangeLabel = `₹${minR.toLocaleString('en-IN')} – ₹${maxR.toLocaleString('en-IN')}`;
                    return (
                      <button
                        key={leg}
                        type="button"
                        onClick={() => setActiveHybridTab(leg)}
                        className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border-2 text-left transition-all cursor-pointer ${
                          active
                            ? 'border-[#143326] bg-gradient-to-r from-[#0F2A1F] to-[#1A4332] text-white shadow-sm'
                            : 'border-[#E2CFA8] bg-[#FAF6EE] text-[#18181B] hover:border-[#C9924A]'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold leading-tight">{HYBRID_LEG_OPTIONS[leg].label}</p>
                          <p className={`text-[10px] font-semibold mt-0.5 tabular-nums ${active ? 'text-[#F5C56B]' : 'text-[#57534E]'}`}>
                            {rangeLabel}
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
              </div>
              ) : null}

              {/* Separate Sizes, Dimensions, Prices & Stock for active Wood */}
              <div className="pt-2 border-t border-[#F3ECE1] space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#143326]">
                    <BedDouble className="w-3.5 h-3.5 text-[#A6752A]" aria-hidden="true" />
                    {isSolidCollection
                      ? `${activeWoodTab} — Sizes, Prices & Stock`
                      : isHybridCollection
                        ? `${HYBRID_LEG_OPTIONS[activeHybridTab].label} — Sizes, Prices & Stock`
                        : `${collection} — Sizes, Prices & Stock`}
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
                      <div className="sm:col-span-2">
                        <label className="block text-[10px] font-semibold text-[#57534E] mb-1">Size</label>
                        <select
                          value={variant.sizeLabel}
                          onChange={(e) => updateVariant(idx, 'sizeLabel', e.target.value)}
                          className="w-full h-9 px-2 rounded-lg border border-[#E6DFD3] bg-white text-xs font-semibold"
                        >
                          <option value="Single">Single</option>
                          <option value="Diwan">Double (Diwan)</option>
                          <option value="Double">Double (2-Seater)</option>
                          <option value="Queen">Queen</option>
                          <option value="Triple">Triple (3-Seater)</option>
                          <option value="King">King</option>
                          <option value="Five Seater">Five Seater (5-Seater)</option>
                          <option value="Super King">Super King</option>
                        </select>
                      </div>
                      <div className="sm:col-span-3">
                        <label className="block text-[10px] font-semibold text-[#57534E] mb-1">Cot Size</label>
                        <input
                          type="text"
                          value={variant.dimensionsIn}
                          onChange={(e) => updateVariant(idx, 'dimensionsIn', e.target.value)}
                          className="w-full h-9 px-2.5 rounded-lg border border-[#E6DFD3] bg-white font-mono text-xs"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[10px] font-semibold text-[#0369A1] mb-1">Mattress Fit</label>
                        <input
                          type="text"
                          value={variant.suggestedMattressDim}
                          onChange={(e) => updateVariant(idx, 'suggestedMattressDim', e.target.value)}
                          placeholder='75" × 60"'
                          className="w-full h-9 px-2 rounded-lg border border-[#BAE6FD] bg-[#F0F9FF]/50 font-mono text-xs font-semibold text-[#0369A1]"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[10px] font-semibold text-[#57534E] mb-1">
                          {isHybridCollection
                            ? activeHybridTab === '4x4 Leg (PH Top)'
                              ? '4×4 Price (₹)'
                              : '4×3 Price (₹)'
                            : 'Price (₹)'}
                        </label>
                        <input
                          type="number"
                          min={1000}
                          required
                          value={
                            isHybridCollection
                              ? activeHybridTab === '4x4 Leg (PH Top)'
                                ? hybrid4x4Prices[variant.sizeLabel] ?? ''
                                : hybrid4x3Prices[variant.sizeLabel] ?? ''
                              : variant.priceRupees
                          }
                          onChange={(e) => {
                            if (isHybridCollection) {
                              const nextVal = e.target.value;
                              if (activeHybridTab === '4x4 Leg (PH Top)') {
                                setHybrid4x4Prices((p) => ({ ...p, [variant.sizeLabel]: nextVal }));
                              } else {
                                setHybrid4x3Prices((p) => ({ ...p, [variant.sizeLabel]: nextVal }));
                                updateVariant(idx, 'priceRupees', nextVal);
                              }
                            } else {
                              updateVariant(idx, 'priceRupees', e.target.value);
                            }
                          }}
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

          {/* Step 4: Suggested Paired Mattresses */}
          <div className="rounded-2xl bg-white border border-[#E2CFA8] p-4 space-y-2.5 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#143326]">
                  Suggested Mattresses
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
                Loading mattress catalog...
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
