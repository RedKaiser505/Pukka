export type ElectronicsCategory =
  | 'Smartphones'
  | 'Laptops'
  | 'Tablets'
  | 'Audio'
  | 'Cameras'
  | 'Gaming'
  | 'Smartwatches'
  | 'Accessories';

export type ConditionGrade =
  | 'Brand New Sealed'
  | 'Open Box'
  | 'Excellent'
  | 'Good'
  | 'Fair';

export type ListingFormat = 'fixed' | 'offer' | 'auction';

export type PriceFairness = 'great' | 'fair' | 'near_cap';

export type WarrantyStatus =
  | 'Under Brand Warranty'
  | 'Extended Care Active'
  | 'Expired';

export type PaymentMethod = 'UPI' | 'Card' | 'Net Banking' | 'COD';

export type FulfillmentStatus =
  | 'placed'
  | 'label_generated'
  | 'in_transit_hub'
  | 'verified'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled';

export type EscrowStatus = 'held' | 'released' | 'refunded';

export type CourierName = 'Delhivery' | 'BlueDart' | 'DTDC' | 'Xpressbees';

export type AccessoryOption =
  | 'Original Box'
  | 'Charger / Cable'
  | 'Original Invoice'
  | 'Case / Cover'
  | 'Extra Strap / Tips'
  | 'Carry Bag';

export interface ShippingAddress {
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  pinCode: string;
}

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  city: string;
  state: string;
  phone: string;
  addressLine1: string;
  pinCode: string;
  upiId: string;
  rating: number;
  completedSales: number;
  verifiedSeller: boolean;
  role?: 'user' | 'admin';
  joinedAt: string;
}

export interface DeviceSpecs {
  keySpec: string;
  ageMonths: number;
  warrantyStatus: WarrantyStatus;
  batteryHealthPct: number | null;
  hasOriginalBill: boolean;
  accessories: AccessoryOption[];
  serialMasked: string;
  serialFullPrivate: string;
  defectsDisclosure: string;
}

export interface Listing {
  id: string;
  sellerId: string;
  sellerName: string;
  sellerCity: string;
  sellerState: string;
  sellerRating: number;
  sellerSales: number;
  title: string;
  brand: string;
  model: string;
  category: ElectronicsCategory;
  condition: ConditionGrade;
  format: ListingFormat;
  allowOffers: boolean;
  mrpInr: number;
  priceInr: number; // Buy Now price OR asking price OR auction start price
  buyNowInr?: number;
  currentBidInr: number;
  highestBidderId?: string;
  highestBidderName?: string;
  bidCount: number;
  auctionEndsAt?: string;
  suggestedMinInr: number;
  suggestedMaxInr: number;
  priceFairness: PriceFairness;
  specs: DeviceSpecs;
  weightGrams: number;
  pickupPinCode: string;
  imageUrl?: string;
  accentTone?: string;
  status: 'active' | 'sold' | 'ended';
  createdAt: string;
  updatedAt: string;
}

export interface BidRecord {
  id: string;
  listingId: string;
  bidderId: string;
  bidderName: string;
  amountInr: number;
  createdAt: string;
}

export interface OfferRecord {
  id: string;
  listingId: string;
  listingTitle: string;
  listingImageUrl?: string;
  listingPriceInr: number;
  buyerId: string;
  buyerName: string;
  sellerId: string;
  sellerName: string;
  amountInr: number;
  counterAmountInr?: number;
  message: string;
  status: 'pending' | 'accepted' | 'countered' | 'declined' | 'converted';
  createdAt: string;
  updatedAt: string;
}

export interface QcCheckItem {
  label: string;
  passed: boolean;
  note: string;
}

export interface TrackingEvent {
  id: string;
  stage: FulfillmentStatus;
  title: string;
  location: string;
  note: string;
  timestamp: string;
}

export interface ShippingLabelData {
  awbNumber: string;
  orderNumber: string;
  courier: CourierName;
  routingCode: string;
  hubName: string;
  hubAddress: string;
  paymentMode: 'PREPAID' | 'COD';
  codAmountInr: number;
  declaredValueInr: number;
  weightGrams: number;
  dimensionsCm: string;
  pickupAddress: ShippingAddress;
  deliveryAddress: ShippingAddress;
  itemTitle: string;
  category: ElectronicsCategory;
  serialMasked: string;
  barcodePayload: string;
  fragileElectronics: boolean;
  generatedAt: string;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  source: 'marketplace' | 'external_escrow';
  listingId?: string;
  title: string;
  brand: string;
  category: ElectronicsCategory;
  keySpec: string;
  serialMasked: string;
  serialFullPrivate: string;
  imageUrl?: string;
  buyerId: string;
  buyerName: string;
  sellerId: string;
  sellerName: string;
  sellerCity: string;
  pickupPinCode: string;
  weightGrams: number;
  itemPriceInr: number;
  escrowFeeInr: number;
  shippingFeeInr: number;
  gstInr: number;
  totalInr: number;
  codAdvanceInr?: number;
  paymentMethod: PaymentMethod;
  escrowStatus: EscrowStatus;
  fulfillmentStatus: FulfillmentStatus;
  shippingAddress: ShippingAddress;
  awbNumber?: string;
  courier?: CourierName;
  label?: ShippingLabelData;
  qcChecklist: QcCheckItem[];
  verificationNotes?: string;
  events: TrackingEvent[];
  createdAt: string;
  updatedAt: string;
}

export interface EscrowLedgerEntry {
  id: string;
  userId: string;
  orderId: string;
  orderNumber: string;
  title: string;
  type: 'hold' | 'release' | 'refund' | 'fee' | 'purchase';
  amountInr: number;
  status: 'pending' | 'settled' | 'refunded';
  createdAt: string;
}

export interface PriceValidationResult {
  allowed: boolean;
  suggestedMinInr: number;
  suggestedMaxInr: number;
  minAllowedInr: number;
  maxAllowedInr: number;
  recommendedPriceInr: number;
  priceFairness: PriceFairness;
  discountVsMrpPct: number;
  maxAllowedPctOfMrp: number;
  reason: string;
}

export interface OrderQuoteResult {
  itemPriceInr: number;
  escrowFeeInr: number;
  shippingFeeInr: number;
  gstInr: number;
  totalInr: number;
  codAdvanceInr: number;
  estimatedDays: string;
  hubName: string;
}

export type AppView =
  | 'marketplace'
  | 'auctions'
  | 'product'
  | 'track'
  | 'escrow'
  | 'dashboard'
  | 'admin';

export type DashboardTab =
  | 'overview'
  | 'buying'
  | 'selling'
  | 'offers'
  | 'labels'
  | 'wallet'
  | 'profile';

export type AdminTab =
  | 'overview'
  | 'qc'
  | 'orders'
  | 'listings'
  | 'users';
