import { apiClient } from './apiClient';
import { CartItem } from '@/lib/types';

export interface CartResponse {
  items: CartItem[];
  subtotal: number;
  tax: number;
  shipping: number;
  total: number;
}

export interface AddToCartPayload {
  productId: string;
  quantity: number;
  variant?: Record<string, string>;
}

export const cartApi = {
  get: (token: string) =>
    apiClient.get<CartResponse>('/api/cart', token),

  add: (token: string, payload: AddToCartPayload) =>
    apiClient.post<CartResponse>('/api/cart/add', payload, token),

  update: (token: string, itemId: string, quantity: number) =>
    apiClient.put<CartResponse>(`/api/cart/${itemId}`, { quantity }, token),

  remove: (token: string, itemId: string) =>
    apiClient.delete<CartResponse>(`/api/cart/${itemId}`, token),

  clear: (token: string) =>
    apiClient.delete<CartResponse>('/api/cart', token),
};
