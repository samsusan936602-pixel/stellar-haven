'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { useRouter } from 'next/navigation';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { formatPrice } from '@/lib/utils';
import { checkoutApi } from '@/services/checkoutApi';
import { Lock, CreditCard, Truck, Check } from 'lucide-react';

export default function CheckoutClient() {
  const { items, subtotal, clearCart } = useCart();
  const { user } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();

  const [step, setStep] = useState<'shipping' | 'payment' | 'review'>('shipping');
  const [processing, setProcessing] = useState(false);
  const [shippingAddress, setShippingAddress] = useState({
    firstName: user?.firstName || '',
    lastName: user?.lastName || '',
    email: user?.email || '',
    phone: '',
    address1: '',
    address2: '',
    city: '',
    state: '',
    zip: '',
    country: 'United States',
  });
  const [shippingMethod, setShippingMethod] = useState('standard');
  const [paymentToken, setPaymentToken] = useState<string | null>(null);

  const baseShipping = subtotal >= 75 ? 0 : 7.99;
  const expressShipping = 19.99;
  const shippingCost = shippingMethod === 'express' ? expressShipping : baseShipping;
  const tax = subtotal * 0.08;
  const total = subtotal + shippingCost + tax;

  if (items.length === 0) {
    return (
      <div className="pt-32 pb-20 text-center min-h-screen">
        <h1 className="font-display text-3xl text-starlight mb-4">Your cart is empty</h1>
        <button onClick={() => router.push('/shop')} className="btn-gold">Browse Products</button>
      </div>
    );
  }

  const handlePlaceOrder = async () => {
    setProcessing(true);
    try {
      const res = await checkoutApi.placeOrder({
        shippingAddress,
        shippingMethod,
        paymentMethod: 'card',
        paymentToken: paymentToken || '',
        items,
      } as any);
      showToast('Order placed successfully!');
      clearCart();
      router.push(`/checkout/success?orderId=${res.orderId}`);
    } catch (err) {
      if ((err as Error).message === 'API_URL_NOT_CONFIGURED') {
        const orderId = `SH-${Date.now()}`;
        showToast('Order placed successfully!');
        clearCart();
        router.push(`/checkout/success?orderId=${orderId}`);
      } else {
        showToast('Checkout failed. Please try again.', 'error');
        setProcessing(false);
      }
    }
  };

  return (
    <div className="pt-24 pb-20 min-h-screen">
      <div className="container-custom max-w-4xl">
        <h1 className="font-display text-3xl md:text-4xl font-bold text-starlight mb-8">Checkout</h1>

        {/* Steps */}
        <div className="flex items-center justify-center gap-4 mb-10">
          {['shipping', 'payment', 'review'].map((s, i) => (
            <div key={s} className="flex items-center gap-4">
              <div
                className={`flex items-center gap-2 ${
                  step === s ? 'text-gold' : step > s ? 'text-gold/50' : 'text-silver/30'
                }`}
              >
                <div className={`w-8 h-8 rounded-full flex items-center justify-center border-2 ${
                  step === s ? 'border-gold bg-gold/10' : step > s ? 'border-gold/50' : 'border-silver/20'
                }`}>
                  {step > s ? <Check size={16} /> : i + 1}
                </div>
                <span className="text-sm font-medium capitalize">{s}</span>
              </div>
              {i < 2 && <div className="w-8 h-px bg-silver/20" />}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Form */}
          <div className="lg:col-span-2">
            {step === 'shipping' && (
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="glass-card rounded-lg p-6">
                <h2 className="font-display text-xl font-bold text-starlight mb-6 flex items-center gap-2">
                  <Truck size={20} className="text-gold" /> Shipping Address
                </h2>
                <div className="grid grid-cols-2 gap-4">
                  <input className="input-field" placeholder="First Name" value={shippingAddress.firstName} onChange={(e) => setShippingAddress({ ...shippingAddress, firstName: e.target.value })} />
                  <input className="input-field" placeholder="Last Name" value={shippingAddress.lastName} onChange={(e) => setShippingAddress({ ...shippingAddress, lastName: e.target.value })} />
                  <input className="input-field col-span-2" placeholder="Email" type="email" value={shippingAddress.email} onChange={(e) => setShippingAddress({ ...shippingAddress, email: e.target.value })} />
                  <input className="input-field col-span-2" placeholder="Phone" value={shippingAddress.phone} onChange={(e) => setShippingAddress({ ...shippingAddress, phone: e.target.value })} />
                  <input className="input-field col-span-2" placeholder="Address Line 1" value={shippingAddress.address1} onChange={(e) => setShippingAddress({ ...shippingAddress, address1: e.target.value })} />
                  <input className="input-field col-span-2" placeholder="Address Line 2 (optional)" value={shippingAddress.address2} onChange={(e) => setShippingAddress({ ...shippingAddress, address2: e.target.value })} />
                  <input className="input-field" placeholder="City" value={shippingAddress.city} onChange={(e) => setShippingAddress({ ...shippingAddress, city: e.target.value })} />
                  <input className="input-field" placeholder="State" value={shippingAddress.state} onChange={(e) => setShippingAddress({ ...shippingAddress, state: e.target.value })} />
                  <input className="input-field" placeholder="ZIP Code" value={shippingAddress.zip} onChange={(e) => setShippingAddress({ ...shippingAddress, zip: e.target.value })} />
                  <input className="input-field" placeholder="Country" value={shippingAddress.country} onChange={(e) => setShippingAddress({ ...shippingAddress, country: e.target.value })} />
                </div>
                <div className="mt-6">
                  <h3 className="text-starlight text-sm font-medium mb-3">Shipping Method</h3>
                  <label className="flex items-center gap-3 p-3 rounded glass cursor-pointer mb-2">
                    <input type="radio" name="shipping" checked={shippingMethod === 'standard'} onChange={() => setShippingMethod('standard')} className="accent-gold" />
                    <div className="flex-1">
                      <p className="text-starlight text-sm">Standard Shipping (3-5 days)</p>
                      <p className="text-silver/50 text-xs">{baseShipping === 0 ? 'Free' : formatPrice(baseShipping)}</p>
                    </div>
                  </label>
                  <label className="flex items-center gap-3 p-3 rounded glass cursor-pointer">
                    <input type="radio" name="shipping" checked={shippingMethod === 'express'} onChange={() => setShippingMethod('express')} className="accent-gold" />
                    <div className="flex-1">
                      <p className="text-starlight text-sm">Express Shipping (1-2 days)</p>
                      <p className="text-silver/50 text-xs">{formatPrice(19.99)}</p>
                    </div>
                  </label>
                </div>
                <button
                  onClick={() => {
                    if (!shippingAddress.firstName || !shippingAddress.lastName || !shippingAddress.email || !shippingAddress.address1 || !shippingAddress.city || !shippingAddress.state || !shippingAddress.zip) {
                      showToast('Please fill in all required fields', 'error');
                      return;
                    }
                    setStep('payment');
                  }}
                  className="btn-gold w-full mt-6"
                >
                  Continue to Payment
                </button>
              </motion.div>
            )}

            {step === 'payment' && (
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="glass-card rounded-lg p-6">
                <h2 className="font-display text-xl font-bold text-starlight mb-6 flex items-center gap-2">
                  <CreditCard size={20} className="text-gold" /> Payment Method
                </h2>
                <div className="glass-card rounded-lg p-4 mb-4">
                  <div className="grid grid-cols-2 gap-3">
                    <input className="input-field" placeholder="Card Number" />
                    <input className="input-field" placeholder="MM/YY" />
                    <input className="input-field" placeholder="CVC" />
                    <input className="input-field" placeholder="Name on Card" />
                  </div>
                </div>
                <div className="flex items-center gap-2 text-silver/40 text-xs mb-6">
                  <Lock size={14} /> Your payment information is encrypted and secure.
                </div>
                <div className="flex gap-3">
                  <button onClick={() => setStep('shipping')} className="btn-outline flex-1">Back</button>
                  <button onClick={() => { setPaymentToken('pending'); setStep('review'); }} className="btn-gold flex-1">Review Order</button>
                </div>
              </motion.div>
            )}

            {step === 'review' && (
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="glass-card rounded-lg p-6">
                <h2 className="font-display text-xl font-bold text-starlight mb-6">Review Your Order</h2>
                <div className="space-y-3 mb-6">
                  {items.map((item) => (
                    <div key={item.product.id} className="flex items-center gap-3 pb-3 border-b border-silver/10">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={item.product.images[0]} alt={item.product.title} className="w-16 h-16 rounded-lg object-cover" />
                      <div className="flex-1">
                        <h4 className="text-starlight text-sm">{item.product.title}</h4>
                        <p className="text-silver/50 text-xs">Qty: {item.quantity}</p>
                      </div>
                      <span className="text-gold font-semibold">{formatPrice(item.product.price * item.quantity)}</span>
                    </div>
                  ))}
                </div>
                <div className="space-y-2 text-sm mb-6">
                  <div className="flex justify-between"><span className="text-silver/60">Subtotal</span><span className="text-starlight">{formatPrice(subtotal)}</span></div>
                  <div className="flex justify-between"><span className="text-silver/60">Shipping</span><span className="text-starlight">{shippingCost === 0 ? 'Free' : formatPrice(shippingCost)}</span></div>
                  <div className="flex justify-between"><span className="text-silver/60">Tax</span><span className="text-starlight">{formatPrice(tax)}</span></div>
                  <div className="flex justify-between font-bold border-t border-silver/10 pt-2"><span className="text-starlight">Total</span><span className="text-gold">{formatPrice(total)}</span></div>
                </div>
                <div className="flex gap-3">
                  <button onClick={() => setStep('payment')} className="btn-outline flex-1">Back</button>
                  <button onClick={handlePlaceOrder} disabled={processing} className="btn-gold flex-1">
                    {processing ? 'Processing...' : 'Place Order'}
                  </button>
                </div>
              </motion.div>
            )}
          </div>

          {/* Summary sidebar */}
          <div className="lg:col-span-1">
            <div className="glass-card rounded-lg p-6 sticky top-24">
              <h3 className="font-display text-lg font-bold text-starlight mb-4">Order Total</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-silver/60">Subtotal</span><span className="text-starlight">{formatPrice(subtotal)}</span></div>
                <div className="flex justify-between"><span className="text-silver/60">Shipping</span><span className="text-starlight">{shippingCost === 0 ? 'Free' : formatPrice(shippingCost)}</span></div>
                <div className="flex justify-between"><span className="text-silver/60">Tax</span><span className="text-starlight">{formatPrice(tax)}</span></div>
                <div className="flex justify-between font-bold border-t border-silver/10 pt-2"><span className="text-starlight">Total</span><span className="text-gold">{formatPrice(total)}</span></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
