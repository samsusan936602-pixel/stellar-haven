import type { Metadata } from 'next';
import { Suspense } from 'react';
import ShopClient from './ShopClient';

export const metadata: Metadata = {
  title: 'Shop — KAVIRO TRADING LLC',
  description: 'Browse our full collection of premium astronomy accessories, stargazing gear, space decor, and educational kits.',
};

export default function ShopPage() {
  return (
    <Suspense fallback={<div className="pt-32 pb-20 min-h-screen flex items-center justify-center"><p className="text-silver">Loading...</p></div>}>
      <ShopClient />
    </Suspense>
  );
}
