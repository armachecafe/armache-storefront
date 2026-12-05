'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import { FeaturedProducts } from '@/components/home/featured-products';
import { CatalogSidebar } from '@/components/catalog/sidebar';
import type { ProductSummary, Category } from '@/lib/api';

type SortKey = 'featured' | 'price-asc' | 'price-desc' | 'name';

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'featured', label: 'Destacados' },
  { value: 'price-asc', label: 'Precio menor a mayor' },
  { value: 'price-desc', label: 'Precio mayor a menor' },
  { value: 'name', label: 'Nombre A–Z' },
];

function CatalogoContent() {
  const searchParams = useSearchParams();
  const category = searchParams.get('category') ?? undefined;
  const cursor = searchParams.get('cursor') ?? undefined;

  const [products, setProducts] = useState<ProductSummary[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [featured, setFeatured] = useState<ProductSummary[]>([]);
  const [nextCursor, setNextCursor] = useState<string | undefined>();
  const [categoryName, setCategoryName] = useState('Todos los Productos');
  const [loading, setLoading] = useState(true);
  const [sortKey, setSortKey] = useState<SortKey>('featured');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const [productsData, cats] = await Promise.all([
          api.getProducts({ category, limit: 12, cursor }),
          api.getCategories(),
        ]);
        setProducts(productsData.items);
        setNextCursor(productsData.nextCursor);
        setCategories(cats.level1);

        if (category) {
          const found = cats.level1.find((c) => c.categoryId === category);
          setCategoryName(found?.name ?? 'Catálogo');
        } else {
          setCategoryName('Todos los Productos');
        }

        // Best-effort featured fetch for the DESTACADOS sidebar mini-list;
        // falls back to the loaded items when the endpoint fails or is empty.
        try {
          const featuredItems = await api.getFeaturedProducts(3);
          setFeatured(featuredItems);
        } catch {
          setFeatured([]);
        }
      } catch {
        // API error
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [category, cursor]);

  // The listing API returns items + nextCursor but no grand total, so the
  // "Mostrando X de Y" count is exact on the final page; on earlier pages it
  // reports the items loaded so far.
  const resultCount = nextCursor
    ? `Mostrando ${products.length} productos`
    : `Mostrando ${products.length} de ${products.length} productos`;

  const searchActive = searchQuery.trim().length > 0;

  // Client-side search over the loaded items (filters by product name).
  const searched = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => p.name.toLowerCase().includes(q));
  }, [products, searchQuery]);

  // Client-side sorting applies to the currently loaded items only — it does
  // not reach across cursor pages (no server-side sort param exists).
  const visibleProducts = useMemo(() => {
    const list = [...searched];
    switch (sortKey) {
      case 'price-asc':
        list.sort((a, b) => (a.priceCents ?? 0) - (b.priceCents ?? 0));
        break;
      case 'price-desc':
        list.sort((a, b) => (b.priceCents ?? 0) - (a.priceCents ?? 0));
        break;
      case 'name':
        list.sort((a, b) => a.name.localeCompare(b.name, 'es'));
        break;
      case 'featured':
      default:
        break;
    }
    return list;
  }, [searched, sortKey]);

  const toolbarCount = searchActive
    ? `Mostrando ${visibleProducts.length} de ${products.length} productos`
    : resultCount;

  return (
    <div>
      {/* Title banner: CSS coffee gradient (no external imagery) */}
      <div className="bg-gradient-to-r from-brand-dark via-brand-primary to-brand-secondary">
        <div className="max-w-7xl mx-auto px-4 py-14 md:py-20 text-center">
          <nav className="text-xs uppercase tracking-[0.25em] text-brand-accent mb-4">
            <a href="/" className="hover:text-white transition-colors">
              Inicio
            </a>
            <span className="mx-2 text-white/40">/</span>
            <span className="text-white/80">Catálogo</span>
          </nav>
          <h1 className="font-display text-4xl md:text-5xl text-white">{categoryName}</h1>
          <div className="mx-auto mt-5 h-px w-16 bg-brand-accent" />
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-10">
        {/* Content grid (left) + sidebar (right, stacks below on mobile) */}
        <div className="grid gap-12 lg:grid-cols-4">
          <div className="lg:col-span-3">
            {/* Toolbar: result count left, client-side sort right */}
            {!loading && products.length > 0 && (
              <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <p
                  className="text-sm text-stone-500"
                  data-testid="result-count"
                >
                  {toolbarCount}
                </p>
                <label className="flex items-center gap-3 text-sm text-stone-500">
                  <span className="text-xs uppercase tracking-[0.2em]">Ordenar</span>
                  <select
                    value={sortKey}
                    onChange={(e) => setSortKey(e.target.value as SortKey)}
                    aria-label="Ordenar productos"
                    data-testid="sort-select"
                    className="border border-[#D9CBB8] bg-white px-4 py-2.5 text-sm text-brand-primary focus:border-brand-primary focus:outline-none"
                  >
                    {SORT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}

            {/* Products grid */}
            {loading ? (
              <p className="text-center text-stone-500 py-12">Cargando productos...</p>
            ) : visibleProducts.length > 0 ? (
              <FeaturedProducts products={visibleProducts} />
            ) : searchActive ? (
              <p className="text-center text-stone-500 py-12">
                Sin resultados para &ldquo;{searchQuery.trim()}&rdquo;.
              </p>
            ) : (
              <p className="text-center text-stone-500 py-12">No hay productos en esta categoría.</p>
            )}

            {/* Pagination */}
            {nextCursor && (
              <div className="mt-12 text-center">
                <a
                  href={`/catalogo/?${category ? `category=${category}&` : ''}cursor=${nextCursor}`}
                  className="inline-block bg-brand-primary text-white text-xs uppercase tracking-[0.25em] px-10 py-4 hover:bg-brand-dark transition-colors"
                  data-testid="load-more-button"
                >
                  Ver más productos
                </a>
              </div>
            )}
          </div>

          <aside className="lg:col-span-1">
            <CatalogSidebar
              categories={categories}
              activeCategory={category}
              products={products}
              featured={featured}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
            />
          </aside>
        </div>
      </div>
    </div>
  );
}

export default function CatalogoPage() {
  return (
    <Suspense fallback={<div className="max-w-7xl mx-auto px-4 py-8"><p className="text-center text-stone-500 py-12">Cargando...</p></div>}>
      <CatalogoContent />
    </Suspense>
  );
}
