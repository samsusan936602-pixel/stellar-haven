import type { Metadata } from 'next';
import CheckoutClient from './CheckoutClient';

export const metadata: Metadata = {
  title: 'Checkout — Stellar Haven',
  description: 'Complete your purchase securely.',
};

export default function CheckoutPage() {
  return <CheckoutClient />;
}
