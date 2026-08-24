import { apiClient } from './apiClient';

export interface UserAddress {
  id: string;
  label: string;
  firstName: string;
  lastName: string;
  address1: string;
  address2?: string;
  city: string;
  state: string;
  zip: string;
  country: string;
  isDefault: boolean;
}

export interface OrderHistory {
  id: string;
  orderNumber: string;
  date: string;
  status: string;
  total: number;
  items: { title: string; quantity: number; image: string }[];
}

export const userApi = {
  getAddresses: (token: string) =>
    apiClient.get<UserAddress[]>('/api/user/addresses', token),

  addAddress: (token: string, address: Omit<UserAddress, 'id'>) =>
    apiClient.post<UserAddress>('/api/user/addresses', address, token),

  updateAddress: (token: string, id: string, address: Partial<UserAddress>) =>
    apiClient.put<UserAddress>(`/api/user/addresses/${id}`, address, token),

  deleteAddress: (token: string, id: string) =>
    apiClient.delete<{ success: boolean }>(`/api/user/addresses/${id}`, token),

  getOrders: (token: string) =>
    apiClient.get<OrderHistory[]>('/api/user/orders', token),

  getOrderDetail: (token: string, orderId: string) =>
    apiClient.get<OrderHistory>(`/api/user/orders/${orderId}`, token),
};
