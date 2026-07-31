import type { Metadata } from 'next';
import { getAllProducts } from '@/lib/products';
import ProductDetail from './ProductDetail';

export async function generateStaticParams() {
  return getAllProducts().map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = getAllProducts().find((p) => p.slug === slug);
  return {
    title: product ? `${product.title} — Stellar Haven` : 'Product — Stellar Haven',
    description: product?.shortDescription || 'Premium astronomy product.',
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  return <ProductDetail slug={slug} />;
}
