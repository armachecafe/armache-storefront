import Link from 'next/link';
import type { Category } from '@/lib/api';

interface CategoryGridProps {
  categories: Category[];
}

export function CategoryGrid({ categories }: CategoryGridProps) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
      {categories.map((cat) => (
        <Link
          key={cat.categoryId}
          href={`/catalogo?category=${cat.categoryId}`}
          className="group block bg-[#FDFAF5] rounded-sm p-8 text-center border border-[#E3D5C2] hover:border-brand-accent hover:shadow-lg transition-all"
          data-testid={`category-card-${cat.slug}`}
        >
          <div className="text-4xl mb-4 transition-transform duration-300 group-hover:scale-110">
            {getCategoryEmoji(cat.categoryId)}
          </div>
          <h3 className="font-display text-lg text-brand-primary group-hover:text-brand-secondary transition-colors">
            {cat.name}
          </h3>
          <span className="inline-block mt-3 text-[11px] uppercase tracking-[0.25em] text-brand-accent">
            Explorar
          </span>
        </Link>
      ))}
    </div>
  );
}

function getCategoryEmoji(categoryId: string): string {
  const map: Record<string, string> = {
    'nuestro-cafe': '☕',
    'derivados': '🍫',
    'otros-productos': '🫖',
    'empresas': '🏢',
  };
  return map[categoryId] ?? '📦';
}
