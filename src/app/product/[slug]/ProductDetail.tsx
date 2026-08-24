'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { getProductBySlug, getRelatedProducts } from '@/lib/products';
import { formatPrice } from '@/lib/utils';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/context/ToastContext';
import { ShoppingBag, Minus, Plus, Star, Truck, Shield, RotateCcw } from 'lucide-react';

export default function ProductDetail({ slug }: { slug: string }) {
  const product = getProductBySlug(slug);
  const related = getRelatedProducts(slug, 4);
  const { addItem } = useCart();
  const { showToast } = useToast();

  const [selectedImage, setSelectedImage] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>(() => {
    if (!product) return {};
    const defaults: Record<string, string> = {};
    product.variants.forEach((v) => { defaults[v.name] = v.options[0]; });
    return defaults;
  });

  if (!product) {
    return (
      <div className="pt-32 pb-20 text-center min-h-screen">
        <h1 className="font-display text-3xl text-starlight mb-4">Product not found</h1>
        <Link href="/shop" className="btn-gold">Back to Shop</Link>
      </div>
    );
  }

  const handleAddToCart = () => {
    addItem(product, quantity, selectedVariants);
    showToast(`${product.title} added to cart!`);
  };

  return (
    <div className="pt-24 pb-20 min-h-screen">
      <div className="container-custom">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-sm text-silver/50 mb-8">
          <Link href="/" className="hover:text-gold">Home</Link>
          <span>/</span>
          <Link href="/shop" className="hover:text-gold">Shop</Link>
          <span>/</span>
          <Link href={`/shop/${product.category}`} className="hover:text-gold capitalize">
            {product.category.replace(/-/g, ' ')}
          </Link>
          <span>/</span>
          <span className="text-silver">{product.title}</span>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
          {/* Image Gallery */}
          <div>
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5 }}
              className="relative aspect-square rounded-lg overflow-hidden glass-card"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={product.images[selectedImage]}
                alt={product.title}
                className="w-full h-full object-cover"
              />
            </motion.div>
            {product.images.length > 1 && (
              <div className="flex gap-3 mt-4">
                {product.images.map((img, i) => (
                  <button
                    key={i}
                    onClick={() => setSelectedImage(i)}
                    className={`w-20 h-20 rounded-lg overflow-hidden border-2 transition-all ${
                      selectedImage === i ? 'border-gold' : 'border-transparent opacity-60 hover:opacity-100'
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={img} alt={`${product.title} ${i + 1}`} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Product Info */}
          <motion.div
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
          >
            {product.badge && (
              <span className="inline-block bg-gold text-cosmic text-xs font-bold px-3 py-1 rounded mb-4">
                {product.badge}
              </span>
            )}
            <h1 className="font-display text-3xl md:text-4xl font-bold text-starlight mb-4">{product.title}</h1>

            {/* Rating */}
            {product.rating && (
              <div className="flex items-center gap-2 mb-4">
                <div className="flex">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      size={16}
                      className={s <= Math.round(product.rating!) ? 'text-gold fill-gold' : 'text-silver/20'}
                    />
                  ))}
                </div>
                <span className="text-silver/60 text-sm">{product.rating} ({product.reviewCount} reviews)</span>
              </div>
            )}

            {/* Price */}
            <div className="flex items-center gap-3 mb-6">
              <span className="text-3xl font-bold text-gold">{formatPrice(product.price)}</span>
              {product.compareAtPrice && (
                <span className="text-silver/40 text-lg line-through">{formatPrice(product.compareAtPrice)}</span>
              )}
              {product.compareAtPrice && (
                <span className="bg-gold/20 text-gold text-xs font-semibold px-2 py-1 rounded">
                  Save {Math.round((1 - product.price / product.compareAtPrice) * 100)}%
                </span>
              )}
            </div>

            <p className="text-silver/70 leading-relaxed mb-6">{product.description}</p>

            {/* Variants */}
            {product.variants.map((variant) => (
              <div key={variant.name} className="mb-6">
                <label className="block text-starlight text-sm font-medium mb-3">
                  {variant.name}: <span className="text-gold">{selectedVariants[variant.name] || variant.options[0]}</span>
                </label>
                <div className="flex flex-wrap gap-2">
                  {variant.options.map((opt) => (
                    <button
                      key={opt}
                      onClick={() => setSelectedVariants((prev) => ({ ...prev, [variant.name]: opt }))}
                      className={`px-4 py-2 rounded text-sm font-medium transition-all border ${
                        (selectedVariants[variant.name] || variant.options[0]) === opt
                          ? 'border-gold bg-gold/10 text-gold'
                          : 'border-silver/20 glass text-silver hover:border-gold/50'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            ))}

            {/* Quantity */}
            <div className="mb-6">
              <label className="block text-starlight text-sm font-medium mb-3">Quantity</label>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  className="w-10 h-10 rounded glass flex items-center justify-center text-silver hover:text-gold"
                >
                  <Minus size={16} />
                </button>
                <span className="text-starlight text-lg font-semibold w-12 text-center">{quantity}</span>
                <button
                  onClick={() => setQuantity(quantity + 1)}
                  className="w-10 h-10 rounded glass flex items-center justify-center text-silver hover:text-gold"
                >
                  <Plus size={16} />
                </button>
              </div>
            </div>

            {/* CTA */}
            <div className="flex gap-4 mb-8">
              <button onClick={handleAddToCart} className="btn-gold flex-1">
                <ShoppingBag size={18} /> Add to Cart
              </button>
            </div>

            {/* Trust badges */}
            <div className="grid grid-cols-3 gap-4 mb-8">
              <div className="glass-card rounded-lg p-4 text-center">
                <Truck size={20} className="text-gold mx-auto mb-2" />
                <p className="text-silver/60 text-xs">Free shipping over $75</p>
              </div>
              <div className="glass-card rounded-lg p-4 text-center">
                <RotateCcw size={20} className="text-gold mx-auto mb-2" />
                <p className="text-silver/60 text-xs">7-day returns</p>
              </div>
              <div className="glass-card rounded-lg p-4 text-center">
                <Shield size={20} className="text-gold mx-auto mb-2" />
                <p className="text-silver/60 text-xs">Secure checkout</p>
              </div>
            </div>

            {/* Specifications */}
            {Object.keys(product.specifications).length > 0 && (
              <div className="glass-card rounded-lg p-6">
                <h3 className="text-gold text-sm font-semibold uppercase tracking-wider mb-4">Specifications</h3>
                <dl className="space-y-2">
                  {Object.entries(product.specifications).map(([key, val]) => (
                    <div key={key} className="flex justify-between text-sm border-b border-silver/5 pb-2">
                      <dt className="text-silver/50">{key}</dt>
                      <dd className="text-starlight text-right">{val}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            {/* SKU */}
            <p className="text-silver/40 text-xs mt-4">SKU: {product.sku}</p>
          </motion.div>
        </div>

        {/* Related Products */}
        {related.length > 0 && (
          <div className="mt-20">
            <h2 className="font-display text-2xl md:text-3xl font-bold text-starlight mb-8 text-center">You May Also Like</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6 items-stretch">
              {related.map((rp) => (
                <div key={rp.id} className="h-full">
                  <Link href={`/product/${rp.slug}`} className="product-card block group">
                    <div className="relative aspect-square overflow-hidden bg-midnight">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={rp.images[0]} alt={rp.title} className="w-full h-full object-cover" />
                    </div>
                    <div className="product-card-body">
                      <p className="text-silver/50 text-xs uppercase tracking-wider mb-1">
                        {rp.subcategory.replace(/-/g, ' ')}
                      </p>
                      <h3 className="product-card-title text-starlight text-sm font-medium group-hover:text-gold transition-colors">
                        {rp.title}
                      </h3>
                      <div className="product-card-price">
                        <span className="text-gold font-semibold text-sm">{formatPrice(rp.price)}</span>
                        {rp.compareAtPrice && (
                          <span className="text-silver/40 text-xs line-through">{formatPrice(rp.compareAtPrice)}</span>
                        )}
                      </div>
                    </div>
                  </Link>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
