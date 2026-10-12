import type { Metadata } from 'next';
import CheckoutClient from './CheckoutClient';

export const metadata: Metadata = {
  title: 'Checkout — KAVIRO TRADING LLC',
  description: 'Enter contact and shipping information, then review payment details.',
};

export default function CheckoutPage() {
  return <CheckoutClient />;
}
