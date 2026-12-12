export type BedCollection =
  | 'Hybrid'
  | 'Solid'
  | 'Upholstery Cot'
  | 'Upholstery Sofa'
  | 'Recliner';

export function normalizeBedCollection(raw: string | undefined): BedCollection {
  if (raw === 'Recliner') return 'Recliner';
  if (raw === 'Upholstery Cot') return 'Upholstery Cot';
  if (raw === 'Upholstery Sofa') return 'Upholstery Sofa';
  if (raw === 'Solid' || raw === 'Platform') return 'Solid';
  return 'Hybrid';
}

export type BedSize =
  | 'Single'
  | 'Diwan'
  | 'Double'
  | 'Triple'
  | 'Five Seater'
  | 'Queen'
  | 'King'
  | 'Super King';

export type WoodChoice = 'Teak Wood' | 'Mahogany Wood';

export type PlatformChoice = 'Plywood Platform' | 'Full Solid Wood';

export type HybridLegChoice = '4x4 Leg (PH Top)' | '4x3 Leg';

export type SofaColorChoice = string;

export interface SofaColorOption {
  name: string;
  hex?: string;
  imageUrl?: string;
}

export const DEFAULT_SOFA_COLORS: SofaColorOption[] = [
  { name: 'White', hex: '#FFFFFF' },
  { name: 'Blue', hex: '#2563EB' },
  { name: 'Grey', hex: '#64748B' },
];

export type UserRole = 'user' | 'admin' | 'dealer' | 'employee';

export type OrderStatus =
  | 'Confirmed'
  | 'In Joinery'
  | 'Dispatched'
  | 'Delivered'
  | 'Cancelled';

export type PaymentMethod = 'Card' | 'UPI' | 'Cash on Delivery';

export interface AppUser {
  id: string;
  name: string;
  email: string;
  username?: string;
  phone: string;
  role: UserRole;
  address?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  // Dealer fields
  storeName?: string;
  gstNumber?: string;
  // Employee fields
  department?: string;
  designation?: string;
  employeeCode?: string;
  isActive: boolean;
  createdAt: string;
}

export type CouponDiscountType = 'percent' | 'flat';

export interface CouponRule {
  code: string;
  discountType: CouponDiscountType;
  discountValue: number;
  minOrderRupees?: number;
  label?: string;
  active: boolean;
  usedCount?: number;
}

export interface SiteOffersConfig {
  festiveBadgeText: string;
  couponCode: string;
  discountPercent: number;
  heroHeadline: string;
  heroVideoUrl: string;
  bannerActive: boolean;
  heroOfferTopLabel?: string;
  heroOfferPercentText?: string;
  heroOfferBottomLabel?: string;
  heroOfferExtraPrefix?: string;
  heroOfferExtraAmountText?: string;
  heroOfferSubtitle?: string;
  heroOfferShowCoupon?: boolean;
  coupons?: CouponRule[];
}

export interface BedVariant {
  id: string;
  productId: string;
  sku: string;
  sizeLabel: BedSize;
  woodChoice?: WoodChoice;
  imageUrl?: string;
  dimensionsIn: string;
  suggestedMattressDim?: string;
  weightLbs: number;
  priceCents: number;
  stockQuantity: number;
  reorderThreshold: number;
}

export interface StructuralSpecs {
  headSideHeightIn: string;
  legSideHeightIn: string;
  sideBarSize: string;
  legThickness: string;
  baseSpec: string;
  crossBarsCount: number;
}

export interface WoodBedProduct {
  id: string;
  slug: string;
  name: string;
  collection: BedCollection;
  woodSpecies: string;
  timberOrigin: string;
  joineryMethod: string;
  finishType: string;
  leadTimeDays: number;
  description: string;
  imageUrl: string;
  teakImageUrl?: string;
  teakGalleryImages?: string[];
  teakVideoUrl?: string;
  teakFullWoodExtraCents?: number;
  mahoganyImageUrl?: string;
  mahoganyGalleryImages?: string[];
  mahoganyVideoUrl?: string;
  mahoganyFullWoodExtraCents?: number;
  hybrid4x4ImageUrl?: string;
  hybrid4x3ImageUrl?: string;
  hybrid4x4PricesCents?: Partial<Record<BedSize, number>>;
  hybrid4x3PricesCents?: Partial<Record<BedSize, number>>;
  plywoodPlatformImageUrl?: string;
  fullSolidWoodImageUrl?: string;
  colorOptions?: SofaColorOption[];
  galleryImages?: string[];
  videoUrl?: string;
  suggestedMattressSlugs?: string[];
  isFeatured: boolean;
  createdAt: string;
  specs?: StructuralSpecs;
  variants: BedVariant[];
}

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string;
  variantId: string;
  productName: string;
  sizeLabel: BedSize;
  sku: string;
  quantity: number;
  unitPriceCents: number;
  isCustom?: boolean;
  specsLabel?: string;
  woodSpecies?: string;
  woodChoice?: WoodChoice;
  platformChoice?: PlatformChoice;
  legChoice?: HybridLegChoice;
  colorChoice?: SofaColorChoice;
  itemType?: 'cot' | 'mattress';
  mattressSlug?: string;
  imageUrl?: string;
}

export interface MattressVariant {
  size: string;
  dimensions: string;
  thicknessCm: number;
  priceRupees: number;
  mrpRupees: number;
  sku: string;
}

export interface MattressProduct {
  slug: string;
  name: string;
  category: string;
  description: string;
  benefits: string[];
  imageUrl: string;
  videoUrl?: string;
  ratingAvg?: number;
  ratingCount?: number;
  warrantyYears?: number;
  thicknessLabel?: string;
  variants: MattressVariant[];
}

export interface Order {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  postalCode: string;
  paymentMethod: PaymentMethod;
  status: OrderStatus;
  subtotalCents: number;
  deliveryCents: number;
  discountCents?: number;
  couponCode?: string;
  advanceCents?: number;
  balanceCents?: number;
  isPaid?: boolean;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  totalCents: number;
  notes: string;
  createdAt: string;
  items: OrderItem[];
  // Live dispatch tracking
  courierPartner?: string;
  trackingAwb?: string;
  trackingUrl?: string;
  // Creator attribution
  createdByRole?: UserRole;
  dealerId?: string;
  dealerName?: string;
  dealerStoreName?: string;
  dealerPhone?: string;
  dealerEmail?: string;
  employeeId?: string;
  employeeName?: string;
  employeeEmail?: string;
  employeePhone?: string;
  employeeCode?: string;
}

export interface StockMovement {
  id: string;
  variantId: string;
  sku: string;
  productName: string;
  sizeLabel: BedSize;
  delta: number;
  previousStock: number;
  newStock: number;
  reason: string;
  referenceId: string;
  createdAt: string;
}

export interface CartItem {
  productId: string;
  variantId: string;
  productName: string;
  woodSpecies: string;
  sizeLabel: BedSize;
  sku: string;
  imageUrl: string;
  unitPriceCents: number;
  quantity: number;
  woodChoice?: WoodChoice;
  platformChoice?: PlatformChoice;
  legChoice?: HybridLegChoice;
  colorChoice?: SofaColorChoice;
  itemType?: 'cot' | 'mattress';
  mattressSlug?: string;
}

export interface CreateBedPayload {
  name: string;
  collection: BedCollection;
  woodSpecies: string;
  timberOrigin: string;
  joineryMethod: string;
  finishType: string;
  leadTimeDays: number;
  description: string;
  imageUrl: string;
  teakImageUrl?: string;
  teakGalleryImages?: string[];
  teakVideoUrl?: string;
  teakFullWoodExtraCents?: number;
  mahoganyImageUrl?: string;
  mahoganyGalleryImages?: string[];
  mahoganyVideoUrl?: string;
  mahoganyFullWoodExtraCents?: number;
  hybrid4x4ImageUrl?: string;
  hybrid4x3ImageUrl?: string;
  hybrid4x4PricesCents?: Partial<Record<BedSize, number>>;
  hybrid4x3PricesCents?: Partial<Record<BedSize, number>>;
  plywoodPlatformImageUrl?: string;
  fullSolidWoodImageUrl?: string;
  colorOptions?: SofaColorOption[];
  galleryImages?: string[];
  videoUrl?: string;
  suggestedMattressSlugs?: string[];
  specs?: StructuralSpecs;
  variants: Array<{
    id?: string;
    sku: string;
    sizeLabel: BedSize;
    woodChoice?: WoodChoice;
    imageUrl?: string;
    dimensionsIn: string;
    suggestedMattressDim?: string;
    weightLbs: number;
    priceCents: number;
    stockQuantity: number;
    reorderThreshold: number;
  }>;
}

export interface PlaceOrderPayload {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  postalCode: string;
  paymentMethod: PaymentMethod;
  couponCode?: string;
  notes?: string;
  razorpayPayment?: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
    orderToken?: string;
  };
  items: Array<{
    variantId: string;
    quantity: number;
    woodChoice?: WoodChoice;
    platformChoice?: PlatformChoice;
    legChoice?: HybridLegChoice;
    colorChoice?: SofaColorChoice;
  }>;
  mattressItems?: Array<{
    slug: string;
    variantSku?: string;
    sizeLabel: BedSize;
    quantity: number;
  }>;
  customItems?: Array<{
    productId?: string;
    variantId?: string;
    name: string;
    sizeLabel?: BedSize | string;
    sku?: string;
    unitPriceCents: number;
    quantity: number;
    specsLabel?: string;
    imageUrl?: string;
  }>;
}
