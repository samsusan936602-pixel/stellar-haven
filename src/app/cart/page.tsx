import type { Metadata } from 'next';
import CartClient from './CartClient';

export const metadata: Metadata = {
  title: 'Shopping Cart — Stellar Haven',
  description: 'Review your selected astronomy accessories before checkout.',
};

export default function CartPage() {
  return <CartClient />;
}
