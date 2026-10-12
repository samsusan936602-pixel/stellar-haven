'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CreditCard, MapPin, Check, ArrowLeft } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { formatPrice } from '@/lib/utils';
import { PaymentRow } from '@/components/icons/PaymentIcons';

const initialDetails = { email: '', firstName: '', lastName: '', address: '', apartment: '', city: '', region: '', postalCode: '', country: 'United States', phone: '' };

export default function CheckoutClient() {
  const { items, subtotal } = useCart();
  const [step, setStep] = useState<'details' | 'payment'>('details');
  const [details, setDetails] = useState(initialDetails);
  const update = (name: keyof typeof initialDetails, value: string) => setDetails(current => ({ ...current, [name]: value }));

  if (!items.length) return <div className="pt-32 pb-20 min-h-screen container-custom text-center"><h1 className="font-display text-4xl text-starlight mb-6">Your cart is empty</h1><Link href="/shop" className="btn-gold inline-block">Browse Products</Link></div>;

  return (
    <div className="pt-28 pb-20 min-h-screen">
      <div className="container-custom max-w-6xl">
        <Link href="/cart" className="text-gold text-sm inline-flex items-center gap-2 mb-6"><ArrowLeft size={16} /> Back to cart</Link>
        <h1 className="font-display text-4xl text-starlight mb-6">Checkout</h1>
        <ol aria-label="Checkout progress" className="flex flex-wrap gap-x-6 gap-y-3 text-sm mb-10">
          {['Contact & shipping', 'Payment', 'Confirmation'].map((label, index) => <li key={label} aria-current={(step === 'details' ? 0 : 1) === index ? 'step' : undefined} className={`flex items-center gap-2 ${index === 2 ? 'text-silver/50' : 'text-starlight'}`}><span className={`w-7 h-7 rounded-full flex items-center justify-center ${index === (step === 'details' ? 0 : 1) ? 'bg-gold text-cosmic' : 'border border-silver/30'}`}>{index === 0 && step === 'payment' ? <Check size={14} /> : index + 1}</span>{label}</li>)}
        </ol>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
          <section className="lg:col-span-2 glass-card rounded-lg p-6 sm:p-8">
            {step === 'details' ? (
              <form onSubmit={event => { event.preventDefault(); setStep('payment'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
                <h2 className="font-display text-2xl text-starlight mb-5">Contact information</h2>
                <label className="block text-silver text-sm mb-6">Email address<input className="input-field w-full mt-2" name="email" type="email" autoComplete="email" required maxLength={254} value={details.email} onChange={event => update('email', event.target.value)} /></label>
                <h2 className="font-display text-2xl text-starlight mb-5 flex gap-2 items-center"><MapPin size={21} /> Shipping address</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {([
                    ['firstName', 'First name', 'given-name'], ['lastName', 'Last name', 'family-name'],
                    ['address', 'Street address', 'address-line1'], ['apartment', 'Apartment, suite, etc. (optional)', 'address-line2'],
                    ['city', 'City', 'address-level2'], ['region', 'State / province', 'address-level1'],
                    ['postalCode', 'ZIP / postal code', 'postal-code'], ['country', 'Country', 'country-name'],
                    ['phone', 'Phone (optional)', 'tel'],
                  ] as const).map(([name, label, autoComplete]) => <label key={name} className={`block text-silver text-sm ${name === 'address' || name === 'apartment' ? 'sm:col-span-2' : ''}`}>{label}<input className="input-field w-full mt-2" name={name} type={name === 'phone' ? 'tel' : 'text'} autoComplete={autoComplete} required={name !== 'apartment' && name !== 'phone'} maxLength={name === 'address' || name === 'apartment' ? 200 : 100} pattern={name !== 'apartment' && name !== 'phone' ? '.*\\S.*' : undefined} value={details[name]} onChange={event => update(name, event.target.value)} /></label>)}
                </div>
                <p className="text-silver/70 text-sm mt-6">Card payments are not available yet. You can review the checkout steps, but no payment or order will be submitted.</p>
                <button type="submit" className="btn-gold w-full mt-6">Continue to payment</button>
              </form>
            ) : (
              <div>
                <h2 tabIndex={-1} className="font-display text-2xl text-starlight mb-6 flex items-center gap-2"><CreditCard size={22} /> Payment</h2>
                <div className="border-b border-silver/20 pb-6 mb-6 text-silver text-sm space-y-2 break-words"><p>{details.email}</p><p>{details.firstName} {details.lastName}</p><p>{details.address}{details.apartment ? `, ${details.apartment}` : ''}</p><p>{details.city}, {details.region} {details.postalCode}, {details.country}</p><button type="button" onClick={() => setStep('details')} className="text-gold underline underline-offset-4">Edit contact & shipping</button></div>
                <p role="status" id="payment-status" className="text-silver mb-6">Card payments are not available yet. No card information is collected, and no order will be placed.</p>
                <div className="mb-6"><PaymentRow /></div>
                <fieldset disabled aria-describedby="payment-status" className="grid grid-cols-2 gap-4">
                  <legend className="text-starlight font-medium mb-4">Credit or debit card</legend>
                  <label className="col-span-2 text-sm text-silver/70">Name on card<input className="input-field w-full mt-2 cursor-not-allowed" placeholder="Name on card" autoComplete="off" /></label>
                  <label className="col-span-2 text-sm text-silver/70">Card number<input className="input-field w-full mt-2 cursor-not-allowed" placeholder="Card number" autoComplete="off" /></label>
                  <label className="text-sm text-silver/70">Expiration date<input className="input-field w-full mt-2 cursor-not-allowed" placeholder="MM / YY" autoComplete="off" /></label>
                  <label className="text-sm text-silver/70">Security code<input className="input-field w-full mt-2 cursor-not-allowed" placeholder="CVC" autoComplete="off" /></label>
                </fieldset>
                <button type="button" disabled className="btn-gold w-full mt-6 disabled:opacity-50 disabled:cursor-not-allowed">Pay now — unavailable</button>
              </div>
            )}
          </section>
          <aside className="glass-card rounded-lg p-6 lg:sticky lg:top-24">
            <h2 className="font-display text-xl text-starlight mb-6">Order summary</h2>
            <div className="mb-6"><PaymentRow /></div>
            <ul className="space-y-5">{items.map((item, index) => <li key={`${item.product.id}-${index}`} className="flex items-start gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.product.images[0]} alt={item.product.title} width={56} height={56} className="w-14 h-14 object-cover rounded shrink-0" />
              <div className="min-w-0 flex-1"><p className="text-starlight text-sm">{item.product.title}</p><p className="text-silver/70 text-xs mt-1">Quantity: {item.quantity}</p>{item.selectedVariant && <p className="text-silver/70 text-xs mt-1">{Object.values(item.selectedVariant).join(' / ')}</p>}<p className="text-gold mt-1 text-sm">{formatPrice(item.product.price * item.quantity)}</p></div>
            </li>)}</ul>
            <dl className="text-sm space-y-3 border-t border-silver/20 pt-5 mt-6"><div className="flex justify-between gap-4"><dt className="text-silver">Subtotal</dt><dd className="text-starlight">{formatPrice(subtotal)}</dd></div><div className="flex justify-between gap-4"><dt className="text-silver">Shipping & taxes</dt><dd className="text-silver/70">Not yet calculated</dd></div></dl>
            <p className="text-silver/70 text-xs mt-5">Final shipping, taxes, and the payable total will be shown when online payment becomes available.</p>
          </aside>
        </div>
      </div>
    </div>
  );
}
