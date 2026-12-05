'use client';

import { useEffect, useState } from 'react';
import { HeroBanner } from '@/components/home/hero-banner';
import { FeaturedProducts } from '@/components/home/featured-products';
import { CategoryGrid } from '@/components/home/category-grid';
import { api } from '@/lib/api';
import type { Theme, ProductSummary, Category } from '@/lib/api';

function SectionHeading({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div className="text-center mb-10">
      <p className="text-[11px] uppercase tracking-[0.35em] text-brand-accent mb-3">{eyebrow}</p>
      <h2 className="font-display text-3xl md:text-4xl text-brand-primary">{title}</h2>
      <div className="mx-auto mt-4 h-px w-16 bg-brand-accent" />
    </div>
  );
}

export default function HomePage() {
  const [theme, setTheme] = useState<Theme | null>(null);
  const [featured, setFeatured] = useState<ProductSummary[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const [t, f, c] = await Promise.all([
          api.getTheme(),
          api.getFeaturedProducts(6),
          api.getCategories(),
        ]);
        setTheme(t);
        setFeatured(f);
        setCategories(c.level1);
      } catch {
        // API unavailable — show empty state
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-stone-500">Cargando...</p>
      </div>
    );
  }

  return (
    <div>
      {theme && <HeroBanner theme={theme} />}
      <section className="max-w-7xl mx-auto px-4 py-16 md:py-20">
        <SectionHeading eyebrow="Selección de la casa" title="Productos Destacados" />
        <FeaturedProducts products={featured} />
      </section>
      {categories.length > 0 && (
        <section className="bg-brand-light border-y border-[#E9DFD2] py-16 md:py-20">
          <div className="max-w-7xl mx-auto px-4">
            <SectionHeading eyebrow="Explora" title="Nuestras Categorías" />
            <CategoryGrid categories={categories} />
          </div>
        </section>
      )}
    </div>
  );
}
