import type { Metadata } from 'next';
import PolicyClient from './PolicyClient';

export async function generateStaticParams() {
  return [
    { slug: 'shipping' },
    { slug: 'returns' },
    { slug: 'privacy' },
    { slug: 'terms' },
    { slug: 'accessibility' },
    { slug: 'refund' },
  ];
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const titles: Record<string, string> = {
    shipping: 'Shipping Policy — Stellar Haven',
    returns: 'Return & Refund Policy — Stellar Haven',
    privacy: 'Privacy Policy — Stellar Haven',
    terms: 'Terms of Service — Stellar Haven',
    accessibility: 'Accessibility — Stellar Haven',
    refund: 'Refund Policy — Stellar Haven',
  };
  return {
    title: titles[slug] || 'Policy — Stellar Haven',
    description: 'Stellar Haven store policies and terms.',
  };
}

export default async function PolicyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  return <PolicyClient slug={slug} />;
}
