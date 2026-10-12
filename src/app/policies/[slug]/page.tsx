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
    shipping: 'Shipping Policy — KAVIRO TRADING LLC',
    returns: 'Return & Refund Policy — KAVIRO TRADING LLC',
    privacy: 'Privacy Policy — KAVIRO TRADING LLC',
    terms: 'Terms of Service — KAVIRO TRADING LLC',
    accessibility: 'Accessibility — KAVIRO TRADING LLC',
    refund: 'Refund Policy — KAVIRO TRADING LLC',
  };
  return {
    title: titles[slug] || 'Policy — KAVIRO TRADING LLC',
    description: 'KAVIRO TRADING LLC store policies and terms.',
  };
}

export default async function PolicyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  return <PolicyClient slug={slug} />;
}
