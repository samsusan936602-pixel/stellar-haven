import { COMPANY } from '@/lib/constants';
import Link from 'next/link';
export default function AboutClient() {
  return <div className="pt-32 pb-20 min-h-screen"><section className="container-custom max-w-3xl">
    <p className="text-gold font-mono mb-4">ABOUT US</p>
    <h1 className="font-display text-4xl text-starlight mb-6">{COMPANY.name}</h1>
    <p className="text-silver/70 text-lg mb-6">Explore telescopes, astronomy accessories, educational materials, and space decor. Browse our product collection and contact us for current availability and ordering information.</p>
    <div className="glass-card p-8 rounded-lg text-silver/70 space-y-4">
      <p>Registered: {COMPANY.registeredOn}</p>
      <p>Business address: {COMPANY.address}, {COMPANY.city}, {COMPANY.state} {COMPANY.zip}, {COMPANY.country}</p>
      <p><a className="text-gold" href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a></p>
    </div><Link href="/shop" className="btn-gold inline-block mt-8">Explore Products</Link>
  </section></div>;
}
