export type BedCollection = 'Platform' | 'Canopy' | 'Storage' | 'Headboard';

export type BedSize = 'Single' | 'Diwan' | 'Queen' | 'King' | 'Super King';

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

export interface SiteOffersConfig {
  festiveBadgeText: string;
  couponCode: string;
  discountPercent: number;
  heroHeadline: string;
  heroVideoUrl: string;
  bannerActive: boolean;
}

export interface BedVariant {
  id: string;
  productId: string;
  sku: string;
  sizeLabel: BedSize;
  dimensionsIn: string;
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
  advanceCents?: number;
  balanceCents?: number;
  isPaid?: boolean;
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
  specs?: StructuralSpecs;
  variants: Array<{
    sku: string;
    sizeLabel: BedSize;
    dimensionsIn: string;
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
  notes?: string;
  items: Array<{
    variantId: string;
    quantity: number;
  }>;
}
