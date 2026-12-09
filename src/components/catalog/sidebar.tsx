'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useState } from 'react';
import type { Category, ProductSummary } from '@/lib/api';

interface CatalogSidebarProps {
  categories: Category[];
  activeCategory?: string;
  /** Products currently loaded in the listing (used for search context + fallback). */
  products: ProductSummary[];
  /** Best-effort featured products; falls back to the first loaded items. */
  featured: ProductSummary[];
  searchQuery: string;
  onSearchChange: (value: string) => void;
}

export function CatalogSidebar({
  categories,
  activeCategory,
  products,
  featured,
  searchQuery,
  onSearchChange,
}: CatalogSidebarProps) {
  // Prefer the featured endpoint results; fall back to the first loaded items
  // so DESTACADOS never renders empty on a listing without featured flags.
  const highlights = (featured.length > 0 ? featured : products).slice(0, 3);
  const [thumbError, setThumbError] = useState<Record<string, boolean>>({});

  return (
    <div className="space-y-10">
      {/* Search filters the currently loaded items by name (parent state). */}
      <section>
        <h2 className="font-display text-lg uppercase tracking-[0.2em] text-brand-primary mb-4">
          Buscar
        </h2>
        <div className="relative">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Buscar productos..."
            aria-label="Buscar productos"
            data-testid="catalog-search"
            className="w-full border border-[#D9CBB8] bg-white px-4 py-3 text-sm text-brand-primary placeholder:text-stone-400 focus:border-brand-primary focus:outline-none"
          />
          <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-stone-400">
            ⌕
          </span>
        </div>
      </section>

      {/* Categories: plain text links (backend exposes no counts, so none shown). */}
      <section>
        <h2 className="font-display text-lg uppercase tracking-[0.2em] text-brand-primary mb-4">
          Categorías
        </h2>
        <nav data-testid="category-filters" aria-label="Categorías" className="flex flex-col gap-1">
          <Link
            href="/catalogo/"
            className={`block py-1.5 text-sm transition-colors ${
              !activeCategory
                ? 'font-semibold text-brand-primary'
                : 'text-stone-500 hover:text-brand-primary'
            }`}
          >
            Todos
          </Link>
          {categories.map((cat) => (
            <Link
              key={cat.categoryId}
              href={`/catalogo/?category=${cat.categoryId}`}
              className={`block py-1.5 text-sm transition-colors ${
                activeCategory === cat.categoryId
                  ? 'font-semibold text-brand-primary'
                  : 'text-stone-500 hover:text-brand-primary'
              }`}
            >
              {cat.name}
            </Link>
          ))}
        </nav>
      </section>

      {/* NOTE: no ETIQUETAS section — ProductSummary exposes no tags/attributes
          facet, so there is no real data to list (do not invent tags). */}

      {/* Top-rated / featured mini-list linking to product detail. */}
      {highlights.length > 0 && (
        <section>
          <h2 className="font-display text-lg uppercase tracking-[0.2em] text-brand-primary mb-4">
            Destacados
          </h2>
          <ul className="flex flex-col gap-5">
            {highlights.map((item) => {
              const price = ((item.priceCents ?? 0) / 100).toFixed(2);
              const showThumb = Boolean(item.thumbnailUrl) && !thumbError[item.productId];
              return (
                <li key={item.productId}>
                  <Link
                    href={`/catalogo/producto/?slug=${item.slug}`}
                    className="group flex items-center gap-4"
                  >
                    <span className="relative block h-16 w-16 shrink-0 overflow-hidden bg-white">
                      {showThumb ? (
                        <Image
                          src={item.thumbnailUrl as string}
                          alt=""
                          fill
                          className="object-cover"
                          sizes="64px"
                          onError={() =>
                            setThumbError((prev) => ({ ...prev, [item.productId]: true }))
                          }
                        />
                      ) : (
                        <span className="flex h-full w-full items-center justify-center text-2xl text-[#C9BBA6]">
                          ☕
                        </span>
                      )}
                    </span>
                    <span>
                      <span className="block text-sm text-stone-600 group-hover:text-brand-primary transition-colors">
                        {item.name}
                      </span>
                      <span className="mt-1 block text-sm text-stone-500">S/ {price}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
