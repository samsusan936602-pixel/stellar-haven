import { apiClient } from './apiClient';
import { Product } from '@/lib/types';

export interface ProductQuery {
  category?: string;
  subcategory?: string;
  search?: string;
  minPrice?: number;
  maxPrice?: number;
  sort?: 'price-asc' | 'price-desc' | 'newest' | 'rating';
  page?: number;
  limit?: number;
}

export interface ProductListResponse {
  products: Product[];
  total: number;
  page: number;
  totalPages: number;
}

export const productApi = {
  getAll: (query?: ProductQuery) =>
    apiClient.get<ProductListResponse>(`/api/products?${new URLSearchParams(query as Record<string, string>).toString()}`),

  getBySlug: (slug: string) =>
    apiClient.get<Product>(`/api/products/${slug}`),

  getByCategory: (categorySlug: string) =>
    apiClient.get<ProductListResponse>(`/api/products?category=${categorySlug}`),

  search: (query: string) =>
    apiClient.get<ProductListResponse>(`/api/products?search=${encodeURIComponent(query)}`),

  getFeatured: () =>
    apiClient.get<ProductListResponse>('/api/products?featured=true'),

  getRelated: (slug: string) =>
    apiClient.get<Product[]>(`/api/products/${slug}/related`),
};
