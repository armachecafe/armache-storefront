'use client';

import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Image from 'next/image';
import { api } from '@/lib/api';
import type { ProductDetail } from '@/lib/api';
import { useCart } from '@/contexts/cart-context';
import { RelatedProducts } from '@/components/catalog/related-products';

type PdpTabId = 'descripcion' | 'informacion';

function formatPrice(priceCents: number): string {
  return (priceCents / 100).toFixed(2);
}

export default function ProductPageClient() {
  const searchParams = useSearchParams();
  // slug comes from the query string (?slug=...), read at runtime — reliable in static export.
  const slug = searchParams.get('slug') ?? '';
  const { addItem } = useCart();
  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [variants, setVariants] = useState<ProductDetail['variants']>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [addedMessage, setAddedMessage] = useState('');
  // Gallery state.
  const [imgError, setImgError] = useState(false);
  const [activeImage, setActiveImage] = useState(0);
  // Purchase state: the SELECTED variant drives price, SKU meta and cart SKU.
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [categoryName, setCategoryName] = useState<string | null>(null);
  // Tab navigation (anchored sections, both visible — see note below).
  const [activeTab, setActiveTab] = useState<PdpTabId>('descripcion');
  const descRef = useRef<HTMLElement | null>(null);
  const infoRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!slug) {
      setLoading(false);
      return;
    }

    // Reset per-product UI state on navigation.
    setSelectedVariantId(null);
    setActiveImage(0);
    setImgError(false);
    setQty(1);
    setAddedMessage('');
    setCategoryName(null);
    setActiveTab('descripcion');

    async function load() {
      setLoading(true);
      try {
        const data = await api.getProductBySlug(slug);
        setProduct(data.product);
        setVariants(data.variants);
      } catch {
        // product not found
        setProduct(null);
        setVariants([]);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [slug]);

  // Resolve the category name for the meta line (best effort, real backend data).
  const categoryId = product?.categoryId;
  useEffect(() => {
    if (!categoryId) return;
    let cancelled = false;
    api
      .getCategories()
      .then(({ level1, children }) => {
        const all = [...(level1 ?? []), ...Object.values(children ?? {}).flat()];
        const match = all.find((c) => c.categoryId === categoryId);
        if (!cancelled) setCategoryName(match?.name ?? null);
      })
      .catch(() => {
        // category name stays unresolved; the raw categoryId is shown instead.
      });
    return () => {
      cancelled = true;
    };
  }, [categoryId]);

  // Scroll-spy: keep the tab nav's active state in sync with the visible section.
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          if (entry.target === descRef.current) setActiveTab('descripcion');
          if (entry.target === infoRef.current) setActiveTab('informacion');
        }
      },
      { rootMargin: '-30% 0px -60% 0px' },
    );
    if (descRef.current) observer.observe(descRef.current);
    if (infoRef.current) observer.observe(infoRef.current);
    return () => observer.disconnect();
  }, [product, loading]);

  const images = product?.images ?? [];
  const selectedVariant =
    variants.find((v) => v.variantId === selectedVariantId) ??
    variants.find((v) => v.isDefault) ??
    variants[0];
  const selectedPrice = selectedVariant ? formatPrice(selectedVariant.priceCents) : '0.00';
  const selectedCompare =
    selectedVariant?.compareAtPriceCents && selectedVariant.compareAtPriceCents > selectedVariant.priceCents
      ? formatPrice(selectedVariant.compareAtPriceCents)
      : null;
  const selectedSku = selectedVariant ? (selectedVariant.sku ?? selectedVariant.variantId) : '';
  const mainImage = images.length > 0 ? (images[activeImage] ?? images[0]) : undefined;

  // Single corner ribbon wins: Oferta (any variant compareAt > price) else
  // Agotado (explicitly out of stock) else none. Reuses .corretto-ribbon.
  const hasOffer = variants.some((v) => (v.compareAtPriceCents ?? 0) > v.priceCents);
  const outOfStock = product?.inStock === false;
  const ribbon: { text: string; tone: string } | null = hasOffer
    ? { text: 'Oferta', tone: '' }
    : outOfStock
      ? { text: 'Agotado', tone: ' corretto-ribbon-dark' }
      : null;

  const coffeeAttributes = product?.coffeeAttributes;
  const hasInfoTab = Boolean(coffeeAttributes || product?.registroSanitario);
  const categoryLabel = categoryName ?? categoryId ?? null;

  function scrollToTab(tab: PdpTabId) {
    setActiveTab(tab);
    const target = tab === 'descripcion' ? descRef.current : infoRef.current;
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function handleAddToCart() {
    if (!product || !selectedVariant) return;
    const sku = selectedVariant.sku ?? selectedVariant.variantId;
    setAdding(true);
    setAddedMessage('');
    try {
      await addItem(sku, qty, {
        sku,
        name: product.name,
        variantName: selectedVariant.name,
        thumbnailUrl: images[0]?.url,
        priceCents: selectedVariant.priceCents,
      });
      setAddedMessage('¡Agregado al carrito!');
      setTimeout(() => setAddedMessage(''), 2500);
    } catch {
      // error handled by cart context
    } finally {
      setAdding(false);
    }
  }

  return (
    <div>
      {/* Title banner: CSS coffee gradient like /catalogo (no external imagery).
          The product loads client-side, so render the fallback title first. */}
      <div className="bg-gradient-to-r from-brand-dark via-brand-primary to-brand-secondary">
        <div className="max-w-7xl mx-auto px-4 py-14 md:py-20 text-center">
          <nav
            aria-label="Miga de pan"
            className="text-xs uppercase tracking-[0.25em] text-brand-accent mb-4"
          >
            <a href="/" className="hover:text-white transition-colors">
              Inicio
            </a>
            <span className="mx-2 text-white/40">/</span>
            <a href="/catalogo/" className="hover:text-white transition-colors">
              Catálogo
            </a>
            <span className="mx-2 text-white/40">/</span>
            <span className="text-white/80">{product?.name ?? 'Detalle'}</span>
          </nav>
          <h1 className="font-display text-4xl md:text-5xl text-white">
            {product?.name ?? 'Detalle de Producto'}
          </h1>
          <div className="mx-auto mt-5 h-px w-16 bg-brand-accent" />
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-10">
        {loading ? (
          <p className="py-16 text-center text-gray-500">Cargando producto...</p>
        ) : !product ? (
          <div className="py-16 text-center">
            <h2 className="text-xl font-display font-bold text-gray-900 mb-2">Producto no encontrado</h2>
            <p className="text-gray-500 text-sm">El producto que buscas no existe o fue retirado.</p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
              {/* Gallery: main image borderless on the page background + thumbnails */}
              <div>
                <div className="aspect-square relative bg-transparent">
                  {mainImage && !imgError ? (
                    <Image
                      src={mainImage.url}
                      alt={mainImage.altText || product.name}
                      fill
                      className="object-cover"
                      priority
                      data-testid="product-main-image"
                      onError={() => setImgError(true)}
                    />
                  ) : (
                    <div
                      className="w-full h-full flex items-center justify-center text-7xl text-[#C9BBA6]"
                      data-testid="product-image-fallback"
                    >
                      ☕
                    </div>
                  )}
                  {ribbon && (
                    <div className="absolute top-0 right-0 h-20 w-20 pointer-events-none" aria-hidden="true">
                      <span className={`corretto-ribbon${ribbon.tone}`} />
                      <span className="corretto-ribbon-label">{ribbon.text}</span>
                    </div>
                  )}
                </div>
                {images.length > 1 && (
                  <div className="mt-4 grid grid-cols-3 gap-4">
                    {images.map((img, index) => (
                      <button
                        key={img.imageId}
                        type="button"
                        onClick={() => {
                          setActiveImage(index);
                          setImgError(false);
                        }}
                        aria-label={`Ver imagen ${index + 1} de ${product.name}`}
                        aria-pressed={index === activeImage}
                        data-testid={`product-thumbnail-${index}`}
                        className={`aspect-square relative overflow-hidden bg-transparent outline-none transition-opacity ${
                          index === activeImage
                            ? 'ring-2 ring-brand-accent ring-offset-2 ring-offset-[#FAF7F1]'
                            : 'opacity-70 hover:opacity-100'
                        }`}
                      >
                        <Image
                          src={img.thumbnailUrl || img.url}
                          alt={img.altText || `${product.name} ${index + 1}`}
                          fill
                          className="object-cover"
                          sizes="(max-width: 768px) 33vw, 20vw"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Info: serif uppercase title, gray price, pills, stepper, gold CTA, meta */}
              <div>
                <h2
                  className="font-display text-3xl md:text-4xl uppercase tracking-[0.15em] leading-tight text-brand-primary"
                  data-testid="product-title"
                >
                  {product.name}
                </h2>

                <div className="mt-3 flex items-baseline gap-3">
                  <span className="text-2xl tracking-wide text-stone-500" data-testid="product-price">
                    S/ {selectedPrice}
                  </span>
                  {selectedCompare && (
                    <span className="text-lg text-stone-400 line-through">S/ {selectedCompare}</span>
                  )}
                </div>

                {variants.length > 1 && (
                  <div className="mt-6" data-testid="product-variants">
                    <p className="text-xs uppercase tracking-[0.2em] text-stone-500 mb-3">Presentación</p>
                    <div className="flex flex-wrap gap-2">
                      {variants.map((v) => {
                        const isActive = v.variantId === selectedVariant?.variantId;
                        return (
                          <button
                            key={v.variantId}
                            type="button"
                            onClick={() => setSelectedVariantId(v.variantId)}
                            aria-pressed={isActive}
                            data-testid={`product-variant-${v.variantId}`}
                            className={`px-4 py-2.5 border text-sm transition-colors ${
                              isActive
                                ? 'border-brand-primary bg-brand-light text-brand-primary font-medium'
                                : 'border-[#D9CBB8] bg-white text-stone-600 hover:border-brand-primary'
                            }`}
                          >
                            {v.name} — S/ {formatPrice(v.priceCents)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="mt-6 flex items-stretch gap-3">
                  <div className="flex items-center border border-[#D9CBB8] bg-white">
                    <button
                      type="button"
                      aria-label="Disminuir cantidad"
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      disabled={qty <= 1}
                      className="px-4 py-3 text-lg text-brand-primary hover:text-brand-secondary disabled:opacity-30 transition-colors"
                    >
                      −
                    </button>
                    <span aria-live="polite" aria-label="Cantidad" className="w-10 text-center text-brand-primary font-medium">
                      {qty}
                    </span>
                    <button
                      type="button"
                      aria-label="Aumentar cantidad"
                      onClick={() => setQty((q) => Math.min(99, q + 1))}
                      className="px-4 py-3 text-lg text-brand-primary hover:text-brand-secondary transition-colors"
                    >
                      +
                    </button>
                  </div>
                  <button
                    onClick={handleAddToCart}
                    disabled={adding || !selectedVariant || outOfStock}
                    className="flex-1 bg-brand-accent text-white px-6 py-3 text-sm uppercase tracking-[0.2em] hover:bg-brand-secondary transition-colors disabled:opacity-50"
                    data-testid="add-to-cart-button"
                  >
                    {adding
                      ? 'Agregando...'
                      : outOfStock
                        ? 'Agotado'
                        : addedMessage || `Añadir al carrito · ${qty}`}
                  </button>
                </div>

                <dl className="mt-6 space-y-1.5">
                  {selectedSku && (
                    <div className="flex items-baseline gap-2">
                      <dt className="text-xs uppercase tracking-[0.15em] text-brand-primary">SKU:</dt>
                      <dd className="text-xs tracking-wide text-stone-500">{selectedSku}</dd>
                    </div>
                  )}
                  {categoryLabel && (
                    <div className="flex items-baseline gap-2">
                      <dt className="text-xs uppercase tracking-[0.15em] text-brand-primary">Categoría:</dt>
                      <dd className="text-xs tracking-wide text-stone-500">{categoryLabel}</dd>
                    </div>
                  )}
                </dl>
              </div>
            </div>

            {/* Tabs (anchored sections): the e2e contracts require both the
                description and the coffee attributes to be visible on load,
                so the panels stack instead of hiding each other. The tab nav
                highlights the section in view (scroll-spy) and scrolls to it. */}
            <div className="mt-14">
              <div
                role="tablist"
                aria-label="Información del producto"
                className="flex flex-wrap border-b border-[#E5DCCB]"
              >
                <button
                  type="button"
                  role="tab"
                  id="tab-descripcion"
                  aria-selected={activeTab === 'descripcion'}
                  aria-controls="panel-descripcion"
                  onClick={() => scrollToTab('descripcion')}
                  className={`px-6 py-3.5 font-display text-sm uppercase tracking-[0.2em] transition-colors ${
                    activeTab === 'descripcion'
                      ? 'bg-brand-accent text-white'
                      : 'bg-stone-100 text-stone-500 hover:text-brand-primary'
                  }`}
                >
                  Descripción
                </button>
                {hasInfoTab && (
                  <button
                    type="button"
                    role="tab"
                    id="tab-informacion"
                    aria-selected={activeTab === 'informacion'}
                    aria-controls="panel-informacion"
                    onClick={() => scrollToTab('informacion')}
                    className={`px-6 py-3.5 font-display text-sm uppercase tracking-[0.2em] transition-colors ${
                      activeTab === 'informacion'
                        ? 'bg-brand-accent text-white'
                        : 'bg-stone-100 text-stone-500 hover:text-brand-primary'
                    }`}
                  >
                    Información adicional
                  </button>
                )}
              </div>

              <section
                ref={descRef}
                id="panel-descripcion"
                role="tabpanel"
                aria-labelledby="tab-descripcion"
                className="py-8 scroll-mt-24"
              >
                <div data-testid="product-description" className="max-w-3xl text-[15px] leading-relaxed text-stone-500">
                  {product.description}
                </div>
              </section>

              {hasInfoTab && (
                <section
                  ref={infoRef}
                  id="panel-informacion"
                  role="tabpanel"
                  aria-labelledby="tab-informacion"
                  className="pb-8 scroll-mt-24"
                >
                  {coffeeAttributes && (
                    <div data-testid="coffee-attributes" className="max-w-3xl overflow-x-auto">
                      <table className="w-full text-sm">
                        <tbody className="divide-y divide-[#EFE7D8]">
                          {coffeeAttributes.origin && (
                            <tr>
                              <th scope="row" className="py-2.5 pr-6 text-left font-normal text-stone-400 w-40">
                                Origen:
                              </th>
                              <td className="py-2.5 text-brand-primary font-medium">{coffeeAttributes.origin}</td>
                            </tr>
                          )}
                          {coffeeAttributes.altitude != null && (
                            <tr>
                              <th scope="row" className="py-2.5 pr-6 text-left font-normal text-stone-400 w-40">
                                Altitud:
                              </th>
                              <td className="py-2.5 text-brand-primary font-medium">
                                {coffeeAttributes.altitude} m.s.n.m.
                              </td>
                            </tr>
                          )}
                          {coffeeAttributes.process && (
                            <tr>
                              <th scope="row" className="py-2.5 pr-6 text-left font-normal text-stone-400 w-40">
                                Proceso:
                              </th>
                              <td className="py-2.5 text-brand-primary font-medium">{coffeeAttributes.process}</td>
                            </tr>
                          )}
                          {coffeeAttributes.variety && (
                            <tr>
                              <th scope="row" className="py-2.5 pr-6 text-left font-normal text-stone-400 w-40">
                                Variedad:
                              </th>
                              <td className="py-2.5 text-brand-primary font-medium">{coffeeAttributes.variety}</td>
                            </tr>
                          )}
                          {coffeeAttributes.roastLevel && (
                            <tr>
                              <th scope="row" className="py-2.5 pr-6 text-left font-normal text-stone-400 w-40">
                                Tostado:
                              </th>
                              <td className="py-2.5 text-brand-primary font-medium">{coffeeAttributes.roastLevel}</td>
                            </tr>
                          )}
                          {coffeeAttributes.species && (
                            <tr>
                              <th scope="row" className="py-2.5 pr-6 text-left font-normal text-stone-400 w-40">
                                Especie:
                              </th>
                              <td className="py-2.5 text-brand-primary font-medium">{coffeeAttributes.species}</td>
                            </tr>
                          )}
                          {coffeeAttributes.flavorNotes && coffeeAttributes.flavorNotes.length > 0 && (
                            <tr>
                              <th scope="row" className="py-2.5 pr-6 text-left font-normal text-stone-400 w-40">
                                Notas de sabor:
                              </th>
                              <td className="py-2.5 text-brand-primary font-medium">
                                {coffeeAttributes.flavorNotes.join(', ')}
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {product.registroSanitario && (
                    <p className="mt-4 text-xs tracking-wide text-stone-400">
                      Registro sanitario: {product.registroSanitario}
                    </p>
                  )}
                </section>
              )}
            </div>

            <RelatedProducts
              categoryId={product.categoryId}
              currentSlug={product.slug}
              currentProductId={product.productId}
            />
          </>
        )}
      </div>
    </div>
  );
}
