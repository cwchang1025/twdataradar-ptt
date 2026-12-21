export type MarketScope = "trade" | "swap" | "give";

export interface Env {
  DATA_BUCKET: R2Bucket;
  ASSETS: Fetcher;
}

export interface BoardInfo {
  id: string;
  city: string;
  district: string;
  short: string;
  tradeDays: string;
  autoPurged: boolean;
  hasPinnedThread: boolean;
  isNationwide?: boolean;
  freeOnly?: boolean;
}

export interface MarketPost {
  postId: string;
  sourceType: string;
  city: string;
  board: string;
  boardShort: string;
  boards?: string[];
  districts?: string[];
  boardUrls?: Array<{ board: string; label: string; url: string }>;
  title: string;
  author: string;
  postedAt: string;
  pttUrl: string;
  meetupSummary?: string;
  note?: string;
}

export interface ClientRegionGroup {
  id: string;
  label: string;
  cities: Array<{ city: string; short: string }>;
}

export type DeliveryMode =
  | "meetup"
  | "pickup"
  | "meetup_shipping"
  | "shipping_only"
  | "online";

export interface MarketItem {
  id: string;
  postId: string;
  sourceType: string;
  pushTime?: string;
  pushRaw?: string;
  intent: "sell" | "free" | "swap" | string;
  status: "available" | "pending" | "closed" | string;
  title: string;
  category: string;
  condition: string;
  price: number | null;
  priceDisplay: string;
  cities: string[];
  districts: string[];
  boards: string[];
  meetupSpots: string[];
  mrtStations: string[];
  meetupTime: string;
  pickupConstraints: string | null;
  deliveryMode: DeliveryMode | string;
  shipping: boolean;
  author: string;
  postedAt: string;
  postedShort: string;
  postedTs: number;
  images: string[];
  summary: string;
  tags: string[];
  isReseller: boolean;
}

export interface MarketPayload {
  schemaVersion?: string;
  generatedAt?: string;
  LAST_SYNC: string;
  BOARDS: BoardInfo[];
  CATEGORIES: string[];
  POSTS: Record<string, MarketPost>;
  ITEMS: MarketItem[];
}

export interface TicketListing {
  id: string;
  postId: string;
  author?: string;
  standardProductId: string | null;
  brand: string;
  priceType: string;
  currency: string;
  title: string;
  specNote: string;
  price: number | null;
  priceDisplay: string;
  unitPriceValue: number | null;
  bulkOnly: boolean;
  isNearExpiry: boolean;
  quantity: number | string;
  quantityText: string;
  status: "available" | "pending" | "sold" | string;
  expiryDate: string;
  expiryDaysLeft: number;
  tags: string[];
  postedAt: string | null;
  postedMinutesAgo: number;
  updatedMinutesAgo: number;
  source?: "ecoupon" | "local";
  sourceBoard?: string;
  boardLabel?: string;
  deliveryMode?: DeliveryMode | string;
  cities?: string[];
  locationLabel?: string;
}

export interface TicketPost {
  postId: string;
  title: string;
  author: string;
  postedAt: string | null;
  lastEditedAt: string | null;
  postedMinutesAgo: number;
  lastEditedMinutesAgo: number;
  pttUrl: string;
  paymentMethods: string[];
  deliveryMethods: string[];
  note: string;
  source?: "ecoupon" | "local";
  boardLabel?: string;
  city?: string;
  meetupSummary?: string;
}

export interface AdaptedMarketTicketsPayload {
  generatedAt: string;
  lastSyncText: string;
  posts: Record<string, TicketPost>;
  listings: TicketListing[];
}

export interface TicketListingsPayload {
  schemaVersion?: string;
  includesLocalMarket?: boolean;
  generatedAt: string;
  latestPostAt: string | null;
  lastSyncText: string;
  dataSource: string;
  counts?: {
    total: number;
    active: number;
    ecouponActive: number;
    localActive: number;
  };
  posts: Record<string, TicketPost>;
  listings: TicketListing[];
  affiliateDeals?: unknown[];
}

export interface TrendPoint {
  date: string;
  fullDate: string;
  min: number | null;
  p25: number | null;
  median: number | null;
  avg: number | null;
  p75: number | null;
  max: number | null;
  count: number;
  excluded: number;
}

export interface StandardProductTrend {
  id: string;
  name: string;
  shortName: string;
  aliases: string[];
  brand: string;
  priceType: string;
  higherIsBetter?: boolean;
  unit: string;
  pricePrefix: string;
  priceSuffix: string;
  decimals: number;
  dealThreshold: number;
  retailPrice: number | null;
  history: TrendPoint[];
}

export interface TicketTrendsPayload {
  schemaVersion?: string;
  generatedAt: string;
  latestPostAt: string | null;
  standardProducts: Record<string, StandardProductTrend>;
}

export interface MetaStats {
  schemaVersion?: string;
  updatedAt?: string;
  tradeActiveCount?: number;
  swapActiveCount?: number;
  giveActiveCount?: number;
  marketTicketActiveCount?: number;
  marketTotalItems?: number;
  ticketActiveCount?: number;
  ticketCombinedActiveCount?: number;
  ticketTotalListings?: number;
  ticketProductCount?: number;
  lastMarketSync?: string;
  lastMarketSyncLabel?: string;
  lastTicketSync?: string;
  lastTicketSyncLabel?: string;
}

export interface ProductCatalogItem {
  id: string;
  name: string;
  shortName: string;
  brand: string;
  priceType: "cash" | "per1k" | "discount" | "rate";
  higherIsBetter: boolean;
  unit: string;
  pricePrefix: string;
  priceSuffix: string;
  decimals: number;
  dealThreshold: number;
  retailPrice: number | null;
  aliases: string[];
}
