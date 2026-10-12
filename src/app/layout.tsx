import type { Metadata } from 'next';
import { Playfair_Display, Inter, Space_Grotesk } from 'next/font/google';
import './globals.css';
import { CartProvider } from '@/context/CartContext';
import { AuthProvider } from '@/context/AuthContext';
import { ToastProvider } from '@/context/ToastContext';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import CartDrawer from '@/components/layout/CartDrawer';
import StarfieldBackground from '@/components/layout/StarfieldBackground';

const playfair = Playfair_Display({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800', '900'],
  variable: '--font-playfair',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700', '800'],
  variable: '--font-inter',
  display: 'swap',
});

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  icons: { icon: '/favicon.svg' },
  metadataBase: new URL('https://kavirotrading.com'),
  title: 'KAVIRO TRADING LLC — Explore The Universe From Home',
  description: 'Premium accessories for stargazers, collectors, and curious minds. Star maps, astronomy journals, telescope accessories, space decor, and more.',
  keywords: ['astronomy', 'stargazing', 'telescope accessories', 'star maps', 'space decor', 'astronomy journal', 'moon lamp'],
  openGraph: {
    title: 'KAVIRO TRADING LLC — Explore The Universe From Home',
    description: 'Premium accessories for stargazers, collectors, and curious minds.',
    type: 'website',
    siteName: 'KAVIRO TRADING LLC',
    url: 'https://kavirotrading.com',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'KAVIRO TRADING LLC — Explore The Universe From Home',
    description: 'Premium accessories for stargazers, collectors, and curious minds.',
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${playfair.variable} ${inter.variable} ${spaceGrotesk.variable}`}>
      <body>
        <AuthProvider>
          <CartProvider>
            <ToastProvider>
              <StarfieldBackground />
              <div className="relative z-10 min-h-screen flex flex-col">
                <Header />
                <main className="flex-1">{children}</main>
                <Footer />
              </div>
              <CartDrawer />
            </ToastProvider>
          </CartProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
