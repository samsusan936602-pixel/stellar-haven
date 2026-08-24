'use client';

import { motion } from 'framer-motion';
import Link from 'next/link';
import { useState, useEffect } from 'react';
import { Printer, ChevronDown, Mail, Phone, MapPin } from 'lucide-react';

type Section = { heading: string; body: string };

type Policy = {
  title: string;
  summary: string;
  content: Section[];
};

const POLICIES: Record<string, Policy> = {
  shipping: {
    title: 'Shipping Policy',
    summary:
      'Free shipping on orders over $75 within the US. Standard delivery 3-5 business days, express 1-2 days. International shipping to 30+ countries.',
    content: [
      { heading: 'Processing Time', body: 'Orders are processed within 1-2 business days. You will receive a confirmation email with tracking information once your order ships.' },
      { heading: 'Free Shipping', body: 'We offer free standard shipping on all orders over $75 within the United States. Orders under $75 ship for a flat rate of $7.99.' },
      { heading: 'Delivery Times', body: 'Standard shipping: 3-5 business days. Express shipping: 1-2 business days. International shipping: 7-14 business days depending on destination.' },
      { heading: 'International Shipping', body: 'We ship to 30+ countries worldwide. International orders may be subject to customs fees, import duties, and taxes levied by the destination country. These charges are the responsibility of the recipient.' },
      { heading: 'Order Tracking', body: 'All orders include tracking. You will receive a link via email once your order has been dispatched. You can also track your order through your account dashboard.' },
      { heading: 'Shipping Restrictions', body: 'Some items may have shipping restrictions due to size, weight, or destination regulations. We will notify you if your order is affected.' },
      { heading: 'Address Accuracy', body: 'Please ensure your shipping address is correct at checkout. Stellar Haven is not responsible for packages delivered to incorrect addresses provided by the customer.' },
    ],
  },
  returns: {
    title: 'Return & Refund Policy',
    summary:
      '7-day return window for unused items in original packaging. Contact support@stellarhaven.com to initiate. Defective items receive prepaid return labels.',
    content: [
      { heading: '7-Day Return Window', body: 'We accept returns within 7 days of delivery. Items must be unused, in original packaging, and in the same condition as received.' },
      { heading: 'How to Initiate a Return', body: 'Contact us at support@stellarhaven.com with your order number and reason for return. We will provide a return shipping label and instructions within 24 hours.' },
      { heading: 'Return Shipping', body: 'Return shipping costs are the responsibility of the customer unless the item was defective, damaged in transit, or incorrectly shipped. Defective items receive a prepaid return label.' },
      { heading: 'Refund Processing', body: 'Refunds are processed within 3-5 business days of receiving the returned item. Refunds go to the original payment method.' },
      { heading: 'Exchanges', body: 'Need a different size or variant? Contact us within 7 days to arrange an exchange. Price differences will be charged or refunded accordingly.' },
      { heading: 'Damaged or Defective Items', body: 'If your item arrives damaged or defective, contact us within 48 hours of delivery with photos. We will arrange a replacement or full refund at no cost to you.' },
      { heading: 'Non-Returnable Items', body: 'Custom items, personalized star maps, clearance items, and gift cards are non-returnable unless they arrive defective.' },
      { heading: 'Restocking Fee', body: 'A 10% restocking fee may apply to returns of non-defective items over $100. This fee is waived for exchanges.' },
      { heading: 'Warranty', body: 'Most products carry a manufacturer warranty of 1 year against defects in materials and workmanship. Warranty does not cover damage from misuse, improper care, or normal wear. Contact us with proof of purchase for warranty claims.' },
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    summary:
      'We collect only necessary data to process orders and improve your experience. We never sell your personal data. CCPA, CPRA, and GDPR compliant.',
    content: [
      { heading: 'Information We Collect', body: 'We collect information you provide directly: name, email, shipping address, phone number, and payment information for processing orders. We also collect browsing data such as IP address, browser type, and pages visited.' },
      { heading: 'How We Use Your Information', body: 'Your information is used to process orders, communicate with you about your purchases, provide customer support, send marketing emails (with your consent), and improve our services and website.' },
      { heading: 'Data Security', body: 'We use industry-standard encryption (SSL/TLS) to protect your data in transit. We never store full credit card numbers on our servers. Payment data is processed by PCI-DSS compliant payment processors.' },
      { heading: 'Cookies and Tracking Technologies', body: 'We use cookies, web beacons, and similar technologies to enhance your shopping experience, remember preferences, analyze site traffic, and serve relevant advertisements. You can control cookies through your browser settings.' },
      { heading: 'Information Sharing', body: 'We do not sell your personal data. We share data only with: (1) payment processors to complete transactions, (2) shipping carriers to deliver orders, and (3) analytics providers to understand site usage — all under strict data protection agreements.' },
      { heading: 'Your Rights — CCPA and CPRA', body: 'California residents have the right to: know what personal information is collected, request deletion of personal information, opt out of the sale or sharing of personal information, and not be discriminated against for exercising these rights. To exercise any of these rights, contact us at support@stellarhaven.com or call +1 (720) 555-0142.' },
      { heading: 'Do Not Sell My Personal Information', body: 'Stellar Haven does not sell your personal data to third parties. However, certain data sharing with analytics and advertising partners may be considered a "sale" under CCPA. To opt out, contact us at support@stellarhaven.com. We will process your request within 30 days.' },
      { heading: 'GDPR Compliance', body: 'If you are located in the European Economic Area (EEA), United Kingdom, or Switzerland, you have the right to access, rectify, erase, restrict processing, data portability, and object to processing. Contact us at support@stellarhaven.com to exercise these rights.' },
      { heading: "Children's Privacy", body: 'Our services are not directed to children under 13. We do not knowingly collect personal information from children under 13. If you believe a child has provided us with personal information, contact us for immediate deletion.' },
      { heading: 'Data Retention', body: 'We retain customer information for as long as necessary to provide our services and comply with legal obligations. Account data is retained for the life of the account; order data is retained for 7 years for tax and legal compliance.' },
      { heading: 'Policy Updates', body: 'We may update this Privacy Policy from time to time. We will notify you of material changes via email or a prominent notice on our website. The effective date below indicates the last revision.' },
      { heading: 'Contact for Privacy', body: 'For privacy-related questions or requests, contact us at: Stellar Haven, 1801 Broadway St, Suite 200, Denver, CO 80202, or support@stellarhaven.com, or +1 (720) 555-0142.' },
    ],
  },
  terms: {
    title: 'Terms of Service',
    summary:
      'By using Stellar Haven you agree to these terms. Must be 18+ to purchase. We reserve the right to refuse orders. Colorado governing law.',
    content: [
      { heading: 'Acceptance of Terms', body: 'By accessing or using Stellar Haven (stellarhaven.com), you agree to be bound by these Terms of Service and all applicable laws and regulations. If you do not agree, please do not use our website or services.' },
      { heading: 'Eligibility', body: 'You must be at least 18 years old to make purchases on Stellar Haven. By placing an order, you represent and warrant that you meet this age requirement.' },
      { heading: 'Products and Pricing', body: 'We strive for accurate product descriptions, images, and pricing. However, errors may occur. We reserve the right to correct errors and cancel orders affected by pricing or description mistakes. Colors and images may vary slightly from actual products due to monitor settings.' },
      { heading: 'Order Acceptance', body: 'We reserve the right to refuse or cancel any order at our discretion. Payment must be received and verified before items are shipped. If we cancel your order, we will issue a full refund.' },
      { heading: 'Payment Terms', body: 'We accept Visa, Mastercard, American Express, Discover, PayPal, Apple Pay, Google Pay, and Shop Pay. Payment is processed securely through our payment partners. We do not store your full card details.' },
      { heading: 'Shipping and Delivery', body: 'Delivery times are estimates and not guaranteed. Stellar Haven is not liable for delays caused by shipping carriers, weather, customs, or other events beyond our control. Risk of loss passes to you upon delivery.' },
      { heading: 'Warranty Disclaimer', body: 'Products are provided "as is" without warranties of any kind, either express or implied, including but not limited to implied warranties of merchantability and fitness for a particular purpose. Manufacturer warranties, where applicable, are passed through to the customer.' },
      { heading: 'Intellectual Property', body: 'All content on this site — including text, graphics, logos, images, designs, and software — is owned by Stellar Haven or its licensors and protected by U.S. and international copyright, trademark, and intellectual property laws. Unauthorized use is prohibited.' },
      { heading: 'User Conduct', body: 'You agree not to: (1) use our site for any unlawful purpose, (2) attempt to gain unauthorized access to our systems, (3) interfere with other users, (4) use bots or scrapers without permission, or (5) reproduce or distribute our content without authorization.' },
      { heading: 'Limitation of Liability', body: 'Stellar Haven is not liable for indirect, incidental, consequential, or punitive damages. Our total liability for any claim shall not exceed the amount you paid for the product(s) in question. Astronomy observation involves inherent risks; users are responsible for safe practices including proper solar filtering and equipment use.' },
      { heading: 'Force Majeure', body: 'Stellar Haven shall not be liable for any failure or delay in performance caused by events beyond our reasonable control, including but not limited to: natural disasters, pandemics, war, terrorism, government actions, labor disputes, power outages, internet failures, or supply chain disruptions.' },
      { heading: 'Indemnification', body: 'You agree to indemnify and hold harmless Stellar Haven, its officers, directors, employees, and agents from any claims, damages, or expenses arising from your use of our site or products, or your violation of these Terms.' },
      { heading: 'Governing Law', body: 'These Terms are governed by the laws of the State of Colorado, United States, without regard to conflict of law principles. Any disputes shall be resolved in the state or federal courts located in Denver County, Colorado.' },
      { heading: 'Changes to Terms', body: 'We may update these Terms at any time. Continued use of our site after changes constitutes acceptance of the updated Terms. The effective date below indicates the last revision.' },
      { heading: 'Severability', body: 'If any provision of these Terms is found unenforceable, the remaining provisions shall remain in full force and effect.' },
    ],
  },
  refund: {
    title: 'Refund Policy',
    summary:
      'Refunds for returns within 7 days. Processed in 3-5 business days to original payment method. Shipping costs non-refundable.',
    content: [
      { heading: 'Refund Eligibility', body: 'Refunds are available for items returned within 7 days of delivery, provided they are unused and in original packaging with all accessories and documentation.' },
      { heading: 'Refund Processing Time', body: 'Approved refunds are processed within 3-5 business days. The refund will appear on your original payment method within 5-10 business days, depending on your bank or card issuer.' },
      { heading: 'Refund Method', body: 'Refunds are issued to the original payment method used for the purchase. If you paid by credit card, the refund goes to the same card. PayPal refunds go to your PayPal account.' },
      { heading: 'Partial Refunds', body: 'Items returned with missing components, damaged packaging, or signs of use beyond inspection may be subject to partial refunds (10-30% deduction) at our discretion.' },
      { heading: 'Shipping Costs', body: 'Original shipping costs are non-refundable. Return shipping is the responsibility of the customer unless the item was defective, damaged, or incorrectly shipped.' },
      { heading: 'Order Cancellation', body: 'Orders can be cancelled for a full refund if cancelled before shipping (within 1-2 business days of order placement). Once an order has shipped, it must be returned per our return policy.' },
      { heading: 'Non-Refundable Items', body: 'Custom items, personalized star maps, clearance items, digital downloads, and gift cards are non-refundable unless they arrive defective.' },
      { heading: 'Chargebacks', body: 'Please contact us before initiating a chargeback with your bank. We are committed to resolving issues quickly and will work with you to find a fair solution.' },
    ],
  },
  accessibility: {
    title: 'Accessibility Statement',
    summary:
      'WCAG 2.1 AA compliant. Keyboard navigable, screen reader compatible, sufficient color contrast. Contact us for assistance.',
    content: [
      { heading: 'Our Commitment', body: 'Stellar Haven is committed to making our website accessible to everyone, including users with disabilities. We believe that the wonders of the universe should be accessible to all.' },
      { heading: 'Conformance Standards', body: 'We aim to comply with the Web Content Accessibility Guidelines (WCAG) 2.1 Level AA. These guidelines explain how to make web content more accessible for people with disabilities.' },
      { heading: 'Keyboard Navigation', body: 'Our site can be fully navigated using keyboard controls. All interactive elements — links, buttons, forms, and menus — are accessible without a mouse using Tab, Enter, and Arrow keys.' },
      { heading: 'Screen Reader Support', body: 'We use semantic HTML5 elements, ARIA labels, and descriptive alt text to ensure compatibility with screen readers including JAWS, NVDA, and VoiceOver.' },
      { heading: 'Color and Contrast', body: 'We design with sufficient color contrast ratios (minimum 4.5:1 for normal text) to ensure readability for users with visual impairments. We do not rely on color alone to convey information.' },
      { heading: 'Form Accessibility', body: 'All form fields have associated labels, clear error messages, and logical tab order. Required fields are marked with both visual indicators and text.' },
      { heading: 'Ongoing Efforts', body: 'Accessibility is an ongoing process. We regularly audit our site and work to improve the user experience for all visitors. We welcome your feedback.' },
      { heading: 'Need Help?', body: 'If you have difficulty accessing any part of our site, or need assistance completing a purchase, please contact us. We will assist you within 2 business days.' },
    ],
  },
};

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

export default function PolicyClient({ slug }: { slug: string }) {
  const policy = POLICIES[slug];
  const [activeSection, setActiveSection] = useState('');
  const [openSection, setOpenSection] = useState<string | null>(null);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 1024);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  useEffect(() => {
    if (!policy || isMobile) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id);
          }
        });
      },
      { rootMargin: '-80px 0px -70% 0px' }
    );
    policy.content.forEach((section) => {
      const el = document.getElementById(slugify(section.heading));
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [policy, isMobile]);

  if (!policy) {
    return (
      <div className="pt-32 pb-20 text-center min-h-screen">
        <h1 className="font-display text-3xl text-starlight mb-4">Policy Not Found</h1>
        <Link href="/" className="btn-gold">Back Home</Link>
      </div>
    );
  }

  const today = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div className="pt-24 pb-20 min-h-screen">
      <div className="container-custom max-w-5xl">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div>
              <h1 className="font-display text-3xl md:text-4xl font-bold text-starlight mb-2">
                {policy.title}
              </h1>
              <p className="text-silver/40 text-xs">Last updated: {today}</p>
            </div>
            <button
              onClick={() => window.print()}
              className="flex items-center gap-2 text-silver/60 hover:text-gold text-sm transition-colors glass px-4 py-2 rounded-lg"
              aria-label="Print policy"
            >
              <Printer size={16} />
              <span>Print</span>
            </button>
          </div>
        </motion.div>

        {/* TL;DR Summary */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="glass-card rounded-lg p-6 mb-8 border-l-4 border-l-gold/60"
        >
          <p className="text-gold text-xs font-mono uppercase tracking-wider mb-2">Quick Summary</p>
          <p className="text-silver/80 text-sm leading-relaxed">{policy.summary}</p>
        </motion.div>

        <div className="flex gap-12">
          {/* Sidebar TOC — Desktop */}
          {!isMobile && (
            <aside className="hidden lg:block w-56 flex-shrink-0">
              <div className="sticky top-24">
                <p className="text-gold text-xs font-mono uppercase tracking-wider mb-4">Contents</p>
                <nav className="space-y-1">
                  {policy.content.map((section) => {
                    const sectionSlug = slugify(section.heading);
                    const isActive = activeSection === sectionSlug;
                    return (
                      <a
                        key={sectionSlug}
                        href={`#${sectionSlug}`}
                        className={`block text-sm py-1.5 px-3 rounded-md transition-all ${
                          isActive
                            ? 'text-gold bg-gold/5 border-l-2 border-gold'
                            : 'text-silver/50 hover:text-silver/80 border-l-2 border-transparent'
                        }`}
                      >
                        {section.heading}
                      </a>
                    );
                  })}
                </nav>
              </div>
            </aside>
          )}

          {/* Content */}
          <div className="flex-1 min-w-0">
            {/* Desktop: full content */}
            {!isMobile && (
              <div className="space-y-8">
                {policy.content.map((section, i) => {
                  const sectionSlug = slugify(section.heading);
                  return (
                    <motion.div
                      key={sectionSlug}
                      id={sectionSlug}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.04 }}
                      className="scroll-mt-24"
                    >
                      <h2 className="font-display text-xl font-bold text-gold mb-3 flex items-center gap-2">
                        <span className="text-gold/30 text-sm font-mono">
                          {String(i + 1).padStart(2, '0')}
                        </span>
                        {section.heading}
                      </h2>
                      <p className="text-silver/75 leading-relaxed whitespace-pre-line">
                        {section.body}
                      </p>
                    </motion.div>
                  );
                })}
              </div>
            )}

            {/* Mobile: accordion */}
            {isMobile && (
              <div className="space-y-3">
                {policy.content.map((section, i) => {
                  const sectionSlug = slugify(section.heading);
                  const isOpen = openSection === sectionSlug;
                  return (
                    <div
                      key={sectionSlug}
                      id={sectionSlug}
                      className="glass-card rounded-lg overflow-hidden scroll-mt-24"
                    >
                      <button
                        onClick={() => setOpenSection(isOpen ? null : sectionSlug)}
                        className="w-full flex items-center justify-between p-4 text-left"
                      >
                        <span className="font-display text-base font-bold text-gold flex items-center gap-2">
                          <span className="text-gold/30 text-xs font-mono">
                            {String(i + 1).padStart(2, '0')}
                          </span>
                          {section.heading}
                        </span>
                        <ChevronDown
                          size={18}
                          className={`text-silver/50 transition-transform duration-300 flex-shrink-0 ml-2 ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      <div
                        className={`overflow-hidden transition-all duration-300 ${
                          isOpen ? 'max-h-96' : 'max-h-0'
                        }`}
                      >
                        <p className="text-silver/75 leading-relaxed text-sm p-4 pt-0 whitespace-pre-line">
                          {section.body}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Contact Card */}
            <div className="mt-12 pt-8 border-t border-silver/10">
              <div className="glass-card rounded-lg p-6">
                <h3 className="font-display text-lg font-bold text-starlight mb-4">
                  Questions? Contact Us
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <a
                    href="mailto:support@stellarhaven.com"
                    className="flex items-center gap-3 text-silver/70 hover:text-gold transition-colors group"
                  >
                    <div className="w-10 h-10 rounded-full bg-gold/10 flex items-center justify-center flex-shrink-0 group-hover:bg-gold/20 transition-colors">
                      <Mail size={16} className="text-gold" />
                    </div>
                    <div>
                      <p className="text-xs text-silver/40 uppercase tracking-wider">Email</p>
                      <p className="text-sm">support@stellarhaven.com</p>
                    </div>
                  </a>
                  <a
                    href="tel:+17205550142"
                    className="flex items-center gap-3 text-silver/70 hover:text-gold transition-colors group"
                  >
                    <div className="w-10 h-10 rounded-full bg-gold/10 flex items-center justify-center flex-shrink-0 group-hover:bg-gold/20 transition-colors">
                      <Phone size={16} className="text-gold" />
                    </div>
                    <div>
                      <p className="text-xs text-silver/40 uppercase tracking-wider">Phone</p>
                      <p className="text-sm">+1 (720) 555-0142</p>
                    </div>
                  </a>
                  <div className="flex items-center gap-3 text-silver/70">
                    <div className="w-10 h-10 rounded-full bg-gold/10 flex items-center justify-center flex-shrink-0">
                      <MapPin size={16} className="text-gold" />
                    </div>
                    <div>
                      <p className="text-xs text-silver/40 uppercase tracking-wider">Address</p>
                      <p className="text-sm">1801 Broadway St, Suite 200, Denver, CO 80202</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Back link */}
            <div className="mt-8">
              <Link
                href="/"
                className="text-gold hover:text-gold-light text-sm flex items-center gap-1 transition-colors"
              >
                ← Back to Home
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
