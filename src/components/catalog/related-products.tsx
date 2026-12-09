'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { api, type ProductSummary } from '@/lib/api';

interface RelatedProductsProps {
  /** Category id of the current product; same-category items are preferred. */
  categoryId?: string;
  /** Slug of the current product (excluded from the results). */
  currentSlug: string;
  /** Id of the current product (excluded from the results). */
  currentProductId?: string;
}

/**
 * Related products section for the PDP (Corretto visual language, recreated).
 * Sources same-category products first, falls back to featured, capped at 4.
 * Renders nothing while loading or when there is nothing to show.
 */
export function RelatedProducts({ categoryId, currentSlug, currentProductId }: RelatedProductsProps) {
  const [items, setItems] = useState<ProductSummary[] | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        let pool: ProductSummary[] = [];
        if (categoryId) {
          const res = await api.getProducts({ category: categoryId, limit: 5 });
          pool = res.items ?? [];
        }
        pool = pool.filter((p) => p.slug !== currentSlug && p.productId !== currentProductId);
        if (pool.length === 0) {
          const featured = await api.getFeaturedProducts(5);
          pool = (featured ?? []).filter((p) => p.slug !== currentSlug && p.productId !== currentProductId);
        }
        if (!cancelled) setItems(pool.slice(0, 4));
      } catch {
        if (!cancelled) setItems([]);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [categoryId, currentSlug, currentProductId]);

  if (!items || items.length === 0) return null;

  return (
    <section aria-labelledby="related-products-heading" className="mt-16 md:mt-20">
      <h2
        id="related-products-heading"
        className="font-display text-2xl md:text-3xl uppercase tracking-[0.2em] text-brand-primary"
      >
        Productos relacionados
      </h2>
      <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
        {items.map((product) => (
          <RelatedCard key={product.productId} product={product} />
        ))}
      </div>
    </section>
  );
}

/**
 * Borderless card following the home ProductCard pattern (recreated here
 * because that component is not exported): image floating on the page
 * background, centered serif uppercase title, gray price, link to detail.
 */
function RelatedCard({ product }: { product: ProductSummary }) {
  const [imgError, setImgError] = useState(false);
  const price = ((product.priceCents ?? 0) / 100).toFixed(2);
  const comparePrice =
    product.compareAtPriceCents && product.compareAtPriceCents > (product.priceCents ?? 0)
      ? (product.compareAtPriceCents / 100).toFixed(2)
      : null;
  const showImage = Boolean(product.thumbnailUrl) && !imgError;
  const detailHref = `/catalogo/producto/?slug=${product.slug}`;

  return (
    <article className="group bg-transparent">
      <div className="aspect-square relative overflow-hidden bg-transparent">
        <Link href={detailHref} className="absolute inset-0" aria-label={product.name}>
          {showImage ? (
            <Image
              src={product.thumbnailUrl as string}
              alt={product.name}
              fill
              className="object-cover group-hover:scale-105 transition-transform duration-500"
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
              onError={() => setImgError(true)}
            />
          ) : (
            <span className="w-full h-full flex items-center justify-center text-[#C9BBA6] text-5xl">☕</span>
          )}
        </Link>
      </div>
      <div className="pt-6 pb-2 text-center">
        <h3 className="font-display text-base uppercase tracking-[0.2em] leading-snug text-brand-primary line-clamp-2">
          <Link href={detailHref} className="group-hover:text-brand-secondary transition-colors">
            {product.name}
          </Link>
        </h3>
        <div className="mt-2 flex items-center justify-center gap-2">
          <span className="text-base tracking-wide text-stone-500">S/ {price}</span>
          {comparePrice && <span className="text-sm text-stone-400 line-through">S/ {comparePrice}</span>}
        </div>
      </div>
    </article>
  );
}
