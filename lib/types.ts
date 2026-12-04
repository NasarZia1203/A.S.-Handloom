// Database row type for the products table with full handloom variant & specification support
export interface ProductVariant {
  id?: string;
  name: string;
  color?: string;
  size?: string;
  gsm?: string;
  weight?: string;
  price?: number;
  wholesale_price?: number;
  in_stock?: boolean;
}

export interface Product {
  id: string;
  code: string;
  title?: string;
  description: string;
  image_url: string;
  secondary_image_url?: string; // Secondary image revealed on card hover
  additional_images?: string[];
  category: string; // 'saree' | 'fabric' | 'suit-salwar' | 'dupatta-stole' | 'chadar' | 'gamcha' | 'lungi' | custom
  product_type?: string; // sub-type e.g. "pure desi silk", "linen shirting 80 LEA", "Bhagalpuri DULL chadar"
  price?: number; // Retail price in INR
  wholesale_price?: number; // Wholesale/B2B bulk price in INR
  compare_at_price?: number; // Original strike-through MRP for sale display
  is_on_sale?: boolean; // Puts product in Flash Sale / Clearance
  is_ndd?: boolean; // Next Day Dispatch (ready in loft)
  is_out_of_stock?: boolean; // Mark product as Sold Out / Out of Stock
  rating?: number; // Customer rating (e.g. 4.9)
  reviews_count?: number; // Review count (e.g. 18)
  min_wholesale_qty?: string; // e.g. "10 Pieces" or "50 Meters"
  gsm?: string; // e.g. "80 LEA", "140 GSM", "60 LEA", "33 LEA"
  weight?: string; // e.g. "450g", "600g", "250g"
  colors?: string[]; // e.g. ["Natural Gold", "Lotus Blush", "Sage Green"]
  sizes?: string[]; // e.g. ["Standard Saree 6.3m (with blouse)", "Running Yardage (54\" width)"]
  variants?: ProductVariant[];
  is_active: boolean;
  sort_order: number;
  created_at?: string;
  updated_at?: string;
}

export interface ProductInsert {
  code: string;
  title?: string;
  description: string;
  image_url: string;
  secondary_image_url?: string;
  additional_images?: string[];
  category: string;
  product_type?: string;
  price?: number;
  wholesale_price?: number;
  compare_at_price?: number;
  is_on_sale?: boolean;
  is_ndd?: boolean;
  is_out_of_stock?: boolean;
  rating?: number;
  reviews_count?: number;
  min_wholesale_qty?: string;
  gsm?: string;
  weight?: string;
  colors?: string[];
  sizes?: string[];
  variants?: ProductVariant[];
  is_active?: boolean;
  sort_order?: number;
}

export interface ProductUpdate {
  code?: string;
  title?: string;
  description?: string;
  image_url?: string;
  secondary_image_url?: string;
  additional_images?: string[];
  category?: string;
  product_type?: string;
  price?: number;
  wholesale_price?: number;
  compare_at_price?: number;
  is_on_sale?: boolean;
  is_ndd?: boolean;
  is_out_of_stock?: boolean;
  rating?: number;
  reviews_count?: number;
  min_wholesale_qty?: string;
  gsm?: string;
  weight?: string;
  colors?: string[];
  sizes?: string[];
  variants?: ProductVariant[];
  is_active?: boolean;
  sort_order?: number;
}

// Categories & Weave Types
export interface ProductCategory {
  id: string;
  slug: string;
  name: string;
  description: string;
  icon: string;
  types: string[]; // List of sub-types / weaves for this category
  is_active: boolean;
  sort_order: number;
}

// Modular Homepage Section Configuration
export interface HomepageSectionConfig {
  id: string; // 'hero' | 'wholesale-retail' | 'sarees' | 'fabrics' | 'heritage-weaves' | 'suit-salwar' | 'about' | 'contact'
  heading: string;
  subheading: string;
  category_slug?: string;
  is_enabled: boolean;
  sort_order: number;
}

// Store Outlets & Physical Boutiques
export interface StoreOutlet {
  id: string;
  name: string;
  tagline?: string;
  badge?: string;
  address: string;
  phone?: string;
  whatsapp?: string;
  hours?: string;
  image_url: string;
  map_url?: string;
  is_active: boolean;
}

export type PromotionBannerTheme = 'crimson' | 'gold' | 'emerald' | 'charcoal' | 'sand';

export interface SitewidePromotion {
  is_active: boolean;
  title: string;
  discount_percent: number;
  applies_to: 'all' | 'categories';
  included_categories?: string[];
  exclude_on_sale_items?: boolean;
  badge_label?: string;
  announcement_text?: string;
  starts_at?: string;
  ends_at?: string;
}

export interface PromotionBanner {
  id: string;
  title: string;
  subtitle?: string;
  badge_text?: string;
  cta_label?: string;
  cta_href?: string;
  coupon_code?: string;
  image_url?: string;
  theme: PromotionBannerTheme;
  placement_section: string;
  is_active: boolean;
  sort_order: number;
  starts_at?: string;
  ends_at?: string;
}

export type CouponDiscountType = 'PERCENTAGE' | 'FIXED_INR';

export interface CouponRecord {
  id: string;
  code: string;
  title: string;
  description?: string;
  discount_type: CouponDiscountType;
  discount_value: number;
  max_discount_in_inr?: number;
  min_order_in_inr?: number;
  applies_to: 'all' | 'category';
  category_slug?: string;
  usage_limit?: number;
  used_count: number;
  starts_at?: string;
  expires_at?: string;
  is_active: boolean;
  show_on_storefront?: boolean;
  created_at: string;
  updated_at: string;
}

// Global Website Settings
export interface SiteSettings {
  show_prices: boolean; // Website-wide price toggle!
  show_wholesale_prices: boolean;
  currency_symbol: string;
  business_name: string; // "A S Handloom"
  parent_company?: string; // "A S Handloom"
  shop_image_url?: string; // Hero shop photo url
  shop_address?: string; // Flagship shop location
  shop_description?: string; // Shop overview
  proprietor: string;
  contact_phone: string;
  whatsapp_number: string;
  gstin: string;
  homepage_sections: HomepageSectionConfig[];
  outlets?: StoreOutlet[];
  policies?: Record<string, { title: string; content: string; last_updated?: string }>;
  sitewide_promotion?: SitewidePromotion;
  promotion_banners?: PromotionBanner[];
  free_shipping_threshold_in_inr?: number;
}

export interface OrderItemRecord {
  id?: string;
  code: string;
  title: string;
  image_url?: string;
  quantity: number;
  price: number;
}

export type OrderPaymentMethod = 'ONLINE_RAZORPAY' | 'WHATSAPP_ORDER';
export type OrderPaymentStatus = 'PAID' | 'PENDING' | 'WHATSAPP_REQUEST' | 'FAILED';
export type OrderFulfillmentStatus = 'NEW' | 'PROCESSING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';

export interface OrderRecord {
  id: string;
  order_id: string;
  payment_id?: string;
  payment_method: OrderPaymentMethod;
  payment_status: OrderPaymentStatus;
  fulfillment_status: OrderFulfillmentStatus;
  amount_in_inr: number;
  currency: string;
  items_summary: string;
  items: OrderItemRecord[];
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  shipping_address: string;
  shipping_landmark?: string;
  shipping_city: string;
  shipping_state: string;
  shipping_pincode: string;
  order_notes?: string;
  coupon_code?: string;
  coupon_discount_in_inr?: number;
  sitewide_discount_in_inr?: number;
  delivery_partner?: string;
  awb_number?: string;
  shipped_at?: string;
  created_at: string;
  updated_at: string;
}
