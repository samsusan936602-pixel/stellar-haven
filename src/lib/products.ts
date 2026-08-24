import { Product } from './types';
import productsData from '@/data/products.json';

export function getAllProducts(): Product[] {
  return productsData as unknown as Product[];
}

export function getProductBySlug(slug: string): Product | undefined {
  return getAllProducts().find((p) => p.slug === slug);
}

export function getProductsByCategory(categorySlug: string): Product[] {
  return getAllProducts().filter((p) => p.category === categorySlug);
}

export function getProductsBySubcategory(categorySlug: string, subSlug: string): Product[] {
  return getAllProducts().filter((p) => p.category === categorySlug && p.subcategory === subSlug);
}

export function getFeaturedProducts(): Product[] {
  return getAllProducts().filter((p) => p.featured);
}

export function getBestSellers(): Product[] {
  const bestSellerSlugs = ['celestron-travel-scope-70-refractor', 'celestron-nexstar-8se-computerized', '3d-printed-moon-lamp-16-colors', 'pelican-1200-waterproof-hard-case', 'celestron-eyepiece-filter-accessory-kit'];
  return bestSellerSlugs.map((slug) => getProductBySlug(slug)).filter(Boolean) as Product[];
} 

export function searchProducts(query: string): Product[] {
  const q = query.toLowerCase();
  return getAllProducts().filter(
    (p) =>
      p.title.toLowerCase().includes(q) ||
      p.description.toLowerCase().includes(q) ||
      p.tags.some((t) => t.toLowerCase().includes(q))
  );
}

export function getRelatedProducts(slug: string, limit = 4): Product[] {
  const product = getProductBySlug(slug);
  if (!product) return [];
  return getAllProducts()
    .filter((p) => p.slug !== slug && p.category === product.category)
    .slice(0, limit);
}
