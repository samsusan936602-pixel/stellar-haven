'use client';

import Link from 'next/link';
import { useState, useEffect } from 'react';
import { Menu, X, ShoppingBag, Search, User } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { NAV_LINKS, CATEGORIES } from '@/lib/constants';
import { cn } from '@/lib/utils';

export default function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [shopDropdownOpen, setShopDropdownOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const { itemCount, openDrawer } = useCart();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <>
      <header
        className={cn(
          'fixed top-0 left-0 right-0 z-50 transition-all duration-500',
          scrolled ? 'glass shadow-xl py-2' : 'bg-transparent py-4'
        )}
      >
        <div className="container-custom flex items-center justify-between">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 group">
            <div className="relative">
              <svg width="32" height="32" viewBox="0 0 32 32" fill="none" className="transition-transform group-hover:rotate-180 duration-700">
                <circle cx="16" cy="16" r="14" stroke="#E0B860" strokeWidth="1.5" />
                <circle cx="16" cy="16" r="6" fill="#E0B860" fillOpacity="0.3" />
                <circle cx="16" cy="16" r="2" fill="#E0B860" />
                <line x1="16" y1="2" x2="16" y2="8" stroke="#E0B860" strokeWidth="1" />
                <line x1="16" y1="24" x2="16" y2="30" stroke="#E0B860" strokeWidth="1" />
                <line x1="2" y1="16" x2="8" y2="16" stroke="#E0B860" strokeWidth="1" />
                <line x1="24" y1="16" x2="30" y2="16" stroke="#E0B860" strokeWidth="1" />
              </svg>
            </div>
            <span className="font-display text-xl font-bold text-starlight tracking-wide">Stellar Haven</span>
          </Link>

          {/* Desktop Nav */}
          <nav className="hidden lg:flex items-center gap-8">
            {NAV_LINKS.map((link) =>
              link.label === 'Shop' ? (
                <div
                  key={link.href}
                  className="relative"
                  onMouseEnter={() => setShopDropdownOpen(true)}
                  onMouseLeave={() => setShopDropdownOpen(false)}
                >
                  <Link
                    href={link.href}
                    className="text-silver hover:text-gold transition-colors text-sm font-medium uppercase tracking-wider flex items-center gap-1"
                  >
                    {link.label}
                    <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                      <path d="M3 5l3 3 3-3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                    </svg>
                  </Link>
                  {shopDropdownOpen && (
                    <div className="absolute top-full left-1/2 -translate-x-1/2 pt-4 w-[600px]">
                      <div className="glass rounded-lg p-6 grid grid-cols-2 gap-4 shadow-2xl">
                        {CATEGORIES.map((cat) => (
                          <Link
                            key={cat.slug}
                            href={`/shop/${cat.slug}`}
                            className="block p-3 rounded-lg hover:bg-gold/5 transition-colors group"
                          >
                            <h4 className="text-gold text-sm font-semibold mb-1 group-hover:gold-text transition-all">{cat.name}</h4>
                            <p className="text-silver/60 text-xs leading-relaxed">{cat.description.slice(0, 80)}...</p>
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <Link
                  key={link.href}
                  href={link.href}
                  className="text-silver hover:text-gold transition-colors text-sm font-medium uppercase tracking-wider"
                >
                  {link.label}
                </Link>
              )
            )}
          </nav>

          {/* Actions */}
          <div className="flex items-center gap-4">
            <button
              onClick={() => setSearchOpen(!searchOpen)}
              className="text-silver hover:text-gold transition-colors p-1"
              aria-label="Search"
            >
              <Search size={20} />
            </button>
            <Link href="/login" className="text-silver hover:text-gold transition-colors p-1 hidden sm:block" aria-label="Account">
              <User size={20} />
            </Link>
            <button
              onClick={openDrawer}
              className="relative text-silver hover:text-gold transition-colors p-1"
              aria-label="Cart"
            >
              <ShoppingBag size={20} />
              {itemCount > 0 && (
                <span className="absolute -top-2 -right-2 bg-gold text-cosmic text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center animate-fade-in">
                  {itemCount}
                </span>
              )}
            </button>
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden text-silver hover:text-gold transition-colors p-1"
              aria-label="Menu"
            >
              <Menu size={22} />
            </button>
          </div>
        </div>

        {/* Search bar */}
        {searchOpen && (
          <div className="absolute top-full left-0 right-0 glass border-t border-silver/10 animate-fade-in">
            <div className="container-custom py-4">
              <form action="/shop" method="GET" className="flex gap-3">
                <input
                  type="text"
                  name="q"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search for stargazing gear, decor, and more..."
                  className="input-field flex-1"
                  autoFocus
                />
                <button type="submit" className="btn-gold">Search</button>
              </form>
            </div>
          </div>
        )}
      </header>

      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <div className="absolute inset-0 bg-cosmic/80 backdrop-blur-sm" onClick={() => setMobileMenuOpen(false)} />
          <div className="absolute right-0 top-0 bottom-0 w-80 max-w-full bg-deep-navy border-l border-silver/10 overflow-y-auto animate-slide-in-right">
            <div className="flex items-center justify-between p-6 border-b border-silver/10">
              <span className="font-display text-lg font-bold text-starlight">Menu</span>
              <button onClick={() => setMobileMenuOpen(false)} className="text-silver hover:text-gold">
                <X size={24} />
              </button>
            </div>
            <nav className="p-6 space-y-4">
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="block text-silver hover:text-gold text-base font-medium uppercase tracking-wider"
                >
                  {link.label}
                </Link>
              ))}
            </nav>
            <div className="px-6 pb-6">
              <h4 className="text-gold text-xs font-semibold uppercase tracking-wider mb-3">Categories</h4>
              <div className="space-y-2">
                {CATEGORIES.map((cat) => (
                  <Link
                    key={cat.slug}
                    href={`/shop/${cat.slug}`}
                    onClick={() => setMobileMenuOpen(false)}
                    className="block text-silver/70 hover:text-gold text-sm transition-colors"
                  >
                    {cat.name}
                  </Link>
                ))}
              </div>
            </div>
            <div className="px-6 pb-6 border-t border-silver/10 pt-4">
              <Link href="/login" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-2 text-silver hover:text-gold">
                <User size={18} /> Login / Register
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
