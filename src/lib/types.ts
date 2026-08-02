export interface SourceImageProvenance {
  source?: string;
  platform?: string;
  sourceUrl: string;
  license: string;
  author?: string;
  attribution?: string;
  query?: string;
  apiSource?: string;
  apiUrl?: string;
  sourceMethod?: 'api' | 'public-page';
}

export interface SourceImage extends SourceImageProvenance {
  url: string;
  provenance?: SourceImageProvenance;
}

export interface Product {
  id: string;
  slug: string;
  sku: string;
  title: string;
  category: string;
  subcategory: string;
  price: number;
  compareAtPrice?: number;
  description: string;
  shortDescription: string;
  specifications: Record<string, string>;
  materials: string[];
  variants: { name: string; options: string[] }[];
  images: string[];
  sourceId?: string;
  sourceUrl?: string;
  sourceSnapshot?: {
    platform?: string;
    sourceId?: string;
    sourceUrl: string;
    source?: unknown;
    license?: string;
    author?: unknown;
    attribution?: unknown;
    capturedAt?: string;
    currency?: string;
    price?: number;
    availability?: string;
    sourceMethod?: 'api' | 'public-page';
    query?: string;
    apiSource?: string;
    apiUrl?: string;
    images?: SourceImage[];
  };
  inventoryStatus?: string;
  rating?: number;
  reviewCount?: number;
  tags: string[];
  badge?: string;
  featured?: boolean;
}

export interface CartItem {
  product: Product;
  quantity: number;
  selectedVariant?: Record<string, string>;
}

export interface Category {
  slug: string;
  name: string;
  description: string;
  image: string;
  subcategories: SubCategory[];
}

export interface SubCategory {
  slug: string;
  name: string;
  description: string;
}

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  token?: string;
}
