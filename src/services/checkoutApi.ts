import { apiClient } from './apiClient';

export interface ShippingAddress {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address1: string;
  address2?: string;
  city: string;
  state: string;
  zip: string;
  country: string;
}

export interface CheckoutPayload {
  shippingAddress: ShippingAddress;
  shippingMethod: string;
  paymentMethod: string;
  paymentToken?: string;
  notes?: string;
}

export interface CheckoutResponse {
  orderId: string;
  orderNumber: string;
  status: 'pending' | 'processing' | 'shipped' | 'delivered';
  total: number;
  estimatedDelivery: string;
}

export interface ShippingRate {
  id: string;
  name: string;
  description: string;
  price: number;
  estimatedDays: string;
}

export const checkoutApi = {
  getShippingRates: (token: string, address: Partial<ShippingAddress>) =>
    apiClient.post<ShippingRate[]>('/api/checkout/shipping-rates', address, token),

  placeOrder: (payload: CheckoutPayload & { items?: unknown[] }) =>
    apiClient.post<CheckoutResponse>('/api/checkout/place-order', payload),

  getOrder: (token: string, orderId: string) =>
    apiClient.get<CheckoutResponse>(`/api/orders/${orderId}`, token),
};
