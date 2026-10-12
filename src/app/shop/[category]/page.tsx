import type { Metadata } from 'next';
import { CATEGORIES } from '@/lib/constants';
import { getProductsByCategory } from '@/lib/products';
import ProductGrid from './ProductGrid';

export async function generateStaticParams() {
  return CATEGORIES.map((cat) => ({ category: cat.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ category: string }> }): Promise<Metadata> {
  const { category } = await params;
  const cat = CATEGORIES.find((c) => c.slug === category);
  return {
    title: cat ? `${cat.name} — KAVIRO TRADING LLC` : 'Shop — KAVIRO TRADING LLC',
    description: cat?.description || 'Browse our astronomy collection.',
  };
}

export default async function CategoryPage({ params }: { params: Promise<{ category: string }> }) {
  const { category } = await params;
  const cat = CATEGORIES.find((c) => c.slug === category);
  const products = getProductsByCategory(category);

  return (
    <div className="pt-24 pb-20 min-h-screen">
      <div className="container-custom">
        <div className="text-center mb-12">
          <p className="text-gold text-sm font-mono uppercase tracking-[0.3em] mb-3">
            {cat?.subcategories.length || 0} Subcategories
          </p>
          <h1 className="font-display text-4xl md:text-5xl font-bold text-starlight mb-4">{cat?.name}</h1>
          <p className="text-silver/60 max-w-2xl mx-auto">{cat?.description}</p>
        </div>
        <ProductGrid products={products} />
      </div>
    </div>
  );
}
