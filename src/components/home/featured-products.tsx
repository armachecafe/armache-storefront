'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { api, type ProductSummary } from '@/lib/api';
import { useCart } from '@/contexts/cart-context';

interface FeaturedProductsProps {
  products: ProductSummary[];
}

export function FeaturedProducts({ products }: FeaturedProductsProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
      {products.map((product) => (
        <ProductCard key={product.productId} product={product} />
      ))}
    </div>
  );
}

type QuickAddState = 'idle' | 'adding' | 'added' | 'error';

function ProductCard({ product }: { product: ProductSummary }) {
  const { addItem } = useCart();
  const price = ((product.priceCents ?? 0) / 100).toFixed(2);
  const comparePrice = product.compareAtPriceCents ? (product.compareAtPriceCents / 100).toFixed(2) : null;
  const onSale = Boolean(comparePrice && (product.compareAtPriceCents as number) > (product.priceCents ?? 0));
  // Si el CDN responde 403/404 (objetos legacy ausentes), degradamos al placeholder
  // en vez de dejar el icono de imagen rota.
  const [imgError, setImgError] = useState(false);
  const [quickAdd, setQuickAdd] = useState<QuickAddState>('idle');
  const showImage = Boolean(product.thumbnailUrl) && !imgError;
  const detailHref = `/catalogo/producto/?slug=${product.slug}`;

  // ProductSummary carries no SKU, so quick-add resolves the default variant
  // through the product detail endpoint and then uses the cart context API.
  async function handleQuickAdd(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!product.inStock || quickAdd === 'adding') return;
    setQuickAdd('adding');
    try {
      const detail = await api.getProductBySlug(product.slug);
      const variant = detail.variants.find((v) => v.isDefault) ?? detail.variants[0];
      if (!variant?.sku) {
        setQuickAdd('error');
        return;
      }
      await addItem(variant.sku, 1, {
        sku: variant.sku,
        name: product.name,
        variantName: variant.name,
        thumbnailUrl: product.thumbnailUrl,
        priceCents: variant.priceCents,
      });
      setQuickAdd('added');
      setTimeout(() => setQuickAdd('idle'), 2000);
    } catch {
      setQuickAdd('error');
      setTimeout(() => setQuickAdd('idle'), 2000);
    }
  }

  const quickAddLabel =
    quickAdd === 'adding'
      ? 'Agregando...'
      : quickAdd === 'added'
        ? '¡Añadido!'
        : quickAdd === 'error'
          ? 'No disponible'
          : 'Añadir al carrito';

  // Corner ribbon: a single badge wins (Agotado > Oferta > Nuevo), matching the
  // reference's one triangular ribbon per product image.
  const ribbon: { text: string; tone: string } | null = !product.inStock
    ? { text: 'Agotado', tone: 'corretto-ribbon-dark' }
    : onSale
      ? { text: 'Oferta', tone: '' }
      : product.featured
        ? { text: 'Nuevo', tone: '' }
        : null;

  return (
    // Static route + query param (?slug=): reliable in static export. A dynamic [slug]
    // route can't be reconciled by the client router for non-prerendered slugs (falls back
    // to '/' → HOME renders under the product URL). Link (soft-nav) is fine to a static route.
    // NOTE: data-testid="product-card-<slug>" lives on the image anchor (not the whole
    // card) so the hover quick-add <button> stays a sibling — valid HTML. Clicking that
    // anchor still lands on the product detail page, as prod-smoke expects.
    <article className="group bg-transparent">
      {/* Image floats on the page background (no card border/background/shadow) */}
      <div className="aspect-square relative overflow-hidden bg-transparent">
        <Link
          href={detailHref}
          className="absolute inset-0"
          data-testid={`product-card-${product.slug}`}
          aria-label={product.name}
        >
          {showImage ? (
            <Image
              src={product.thumbnailUrl as string}
              alt={product.name}
              fill
              className="object-cover group-hover:scale-105 transition-transform duration-500"
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
              data-testid={`product-card-image-${product.slug}`}
              onError={() => setImgError(true)}
            />
          ) : (
            <span
              className="w-full h-full flex items-center justify-center text-[#C9BBA6] text-5xl"
              data-testid={`product-card-image-fallback-${product.slug}`}
            >
              ☕
            </span>
          )}
        </Link>
        {/* Corner ribbon badge (gold/caramel right-triangle, top-right) */}
        {ribbon && (
          <div className="absolute top-0 right-0 h-20 w-20 pointer-events-none" aria-hidden="true">
            <span className={`corretto-ribbon ${ribbon.tone}`} />
            <span className="corretto-ribbon-label">{ribbon.text}</span>
          </div>
        )}
        {/* Hover overlay quick-add, anchored to the image well */}
        {product.inStock ? (
          <button
            type="button"
            onClick={handleQuickAdd}
            disabled={quickAdd === 'adding'}
            data-testid={`quick-add-${product.slug}`}
            className="absolute inset-x-0 bottom-0 bg-brand-primary/95 text-white text-xs uppercase tracking-[0.2em] px-6 py-3.5 opacity-100 md:opacity-0 md:translate-y-3 md:group-hover:opacity-100 md:group-hover:translate-y-0 focus-visible:opacity-100 transition-all duration-300 hover:bg-brand-dark disabled:opacity-70"
          >
            {quickAddLabel}
          </button>
        ) : (
          <span className="absolute inset-x-0 bottom-0 bg-stone-500/95 text-white text-center text-xs uppercase tracking-[0.2em] px-6 py-3.5">
            Agotado
          </span>
        )}
      </div>

      {/* Info: centered serif uppercase title + gray price (Corretto language) */}
      <div className="pt-6 pb-2 text-center">
        <h3 className="font-display text-lg uppercase tracking-[0.2em] leading-snug text-brand-primary line-clamp-2">
          <Link href={detailHref} className="group-hover:text-brand-secondary transition-colors">
            {product.name}
          </Link>
        </h3>
        {product.coffeeAttributes && (
          <p className="text-[11px] uppercase tracking-[0.2em] text-stone-500 mt-2">
            {product.coffeeAttributes.origin} · {product.coffeeAttributes.process} · {product.coffeeAttributes.roastLevel}
          </p>
        )}
        <div className="mt-2 flex items-center justify-center gap-2">
          <span className="text-base tracking-wide text-stone-500">S/ {price}</span>
          {comparePrice && (
            <span className="text-sm text-stone-400 line-through">S/ {comparePrice}</span>
          )}
        </div>
      </div>
    </article>
  );
}
