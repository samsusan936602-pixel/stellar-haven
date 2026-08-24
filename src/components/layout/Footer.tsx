'use client';

import Link from 'next/link';
import { useState } from 'react';
import { COMPANY, CATEGORIES } from '@/lib/constants';
import { PaymentRow } from '@/components/icons/PaymentIcons';
import { Mail, Phone, MapPin } from 'lucide-react';
import { useToast } from '@/context/ToastContext';

export default function Footer() {
  const { showToast } = useToast();
  const [email, setEmail] = useState('');

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (email) {
      showToast('Subscribed! Welcome to the Stellar Haven community.');
      setEmail('');
    }
  };

  return (
    <footer className="bg-cosmic border-t border-silver/10 mt-20">
      {/* Newsletter */}
      <div className="border-b border-silver/10 py-12">
        <div className="container-custom text-center">
          <h3 className="font-display text-2xl font-bold text-starlight mb-2">Join Our Cosmic Community</h3>
          <p className="text-silver/70 mb-6 max-w-lg mx-auto">
            Subscribe for stargazing tips, new arrivals, and exclusive offers from Stellar Haven.
          </p>
          <form onSubmit={handleSubscribe} className="flex gap-3 max-w-md mx-auto">
            <input
              type="email"
              placeholder="Enter your email"
              className="input-field flex-1"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <button type="submit" className="btn-gold whitespace-nowrap">Subscribe</button>
          </form>
        </div>
      </div>

      {/* Main footer */}
      <div className="container-custom py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* Brand */}
          <div>
            <div className="flex items-center gap-2 mb-4">
              <svg width="28" height="28" viewBox="0 0 32 32" fill="none">
                <circle cx="16" cy="16" r="14" stroke="#E0B860" strokeWidth="1.5" />
                <circle cx="16" cy="16" r="6" fill="#E0B860" fillOpacity="0.3" />
                <circle cx="16" cy="16" r="2" fill="#E0B860" />
              </svg>
              <span className="font-display text-lg font-bold text-starlight">Stellar Haven</span>
            </div>
            <p className="text-silver/60 text-sm leading-relaxed">
              Premium accessories for stargazers, collectors, and curious minds. Explore the universe from home.
            </p>
          </div>

          {/* Shop */}
          <div>
            <h4 className="text-gold text-sm font-semibold uppercase tracking-wider mb-4">Shop</h4>
            <ul className="space-y-2">
              {CATEGORIES.map((cat) => (
                <li key={cat.slug}>
                  <Link href={`/shop/${cat.slug}`} className="text-silver/60 hover:text-gold text-sm transition-colors">
                    {cat.name}
                  </Link>
                </li>
              ))}
              <li><Link href="/gifts" className="text-silver/60 hover:text-gold text-sm transition-colors">Gifts</Link></li>
            </ul>
          </div>

          {/* Company */}
          <div>
            <h4 className="text-gold text-sm font-semibold uppercase tracking-wider mb-4">Company</h4>
            <ul className="space-y-2">
              <li><Link href="/about" className="text-silver/60 hover:text-gold text-sm transition-colors">About Us</Link></li>
              <li><Link href="/learn" className="text-silver/60 hover:text-gold text-sm transition-colors">Learn</Link></li>
              <li><Link href="/contact" className="text-silver/60 hover:text-gold text-sm transition-colors">Contact Us</Link></li>
              <li><Link href="/accessibility" className="text-silver/60 hover:text-gold text-sm transition-colors">Accessibility</Link></li>
            </ul>
            <h4 className="text-gold text-sm font-semibold uppercase tracking-wider mb-3 mt-6">Legal</h4>
            <ul className="space-y-2">
              <li><Link href="/policies/shipping" className="text-silver/60 hover:text-gold text-sm transition-colors">Shipping</Link></li>
              <li><Link href="/policies/returns" className="text-silver/60 hover:text-gold text-sm transition-colors">Returns</Link></li>
              <li><Link href="/policies/refund" className="text-silver/60 hover:text-gold text-sm transition-colors">Refunds</Link></li>
              <li><Link href="/policies/privacy" className="text-silver/60 hover:text-gold text-sm transition-colors">Privacy</Link></li>
              <li><Link href="/policies/terms" className="text-silver/60 hover:text-gold text-sm transition-colors">Terms of Service</Link></li>
              <li><Link href="/policies/privacy" className="text-silver/60 hover:text-gold text-sm transition-colors">Do Not Sell My Info</Link></li>
            </ul>
          </div> 

          {/* Contact */}
          <div>
            <h4 className="text-gold text-sm font-semibold uppercase tracking-wider mb-4">Contact</h4>
            <ul className="space-y-3">
              <li className="flex items-start gap-2 text-silver/60 text-sm">
                <MapPin size={16} className="mt-0.5 flex-shrink-0 text-gold/60" />
                <span>{COMPANY.address}, {COMPANY.city}, {COMPANY.state} {COMPANY.zip}</span>
              </li>
              <li className="flex items-center gap-2 text-silver/60 text-sm">
                <Phone size={16} className="flex-shrink-0 text-gold/60" />
                <span>{COMPANY.phone}</span>
              </li>
              <li className="flex items-center gap-2 text-silver/60 text-sm">
                <Mail size={16} className="flex-shrink-0 text-gold/60" />
                <span>{COMPANY.email}</span>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Bottom bar */}
      <div className="border-t border-silver/10 py-6">
        <div className="container-custom flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-silver/40 text-xs">
            &copy; {new Date().getFullYear()} {COMPANY.name}. All rights reserved. Registered in {COMPANY.state}, {COMPANY.country}.
          </p>
          <PaymentRow />
        </div>
      </div>
    </footer>
  );
}
