import Link from 'next/link';
import type { Theme } from '@/lib/api';

interface HeroBannerProps {
  theme: Theme;
}

export function HeroBanner({ theme }: HeroBannerProps) {
  const hasImage = Boolean(theme.heroBannerUrl);
  const ctaHref = theme.heroBannerLink || '/catalogo';

  return (
    <section
      className="relative min-h-[560px] h-[82vh] flex items-center justify-center text-white overflow-hidden"
      style={
        hasImage
          ? {
              backgroundImage: `url(${theme.heroBannerUrl})`,
              backgroundColor: theme.primaryColor,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }
          : {
              // Pure CSS coffee gradient fallback (no external imagery).
              backgroundImage:
                'radial-gradient(ellipse 80% 60% at 50% 110%, rgba(198,161,91,0.35), transparent), linear-gradient(160deg, #211510 0%, #3C2415 55%, #6F4E37 100%)',
            }
      }
      data-testid="hero-banner"
    >
      <div className="absolute inset-0 bg-black/45" />
      <div className="relative z-10 text-center px-4 max-w-3xl">
        <p className="flex items-center justify-center gap-4 text-[11px] md:text-xs uppercase tracking-[0.35em] text-brand-accent mb-6">
          <span className="hidden sm:inline-block h-px w-12 bg-brand-accent/70" />
          Café de especialidad
          <span className="hidden sm:inline-block h-px w-12 bg-brand-accent/70" />
        </p>
        <h1 className="font-display text-5xl md:text-7xl leading-tight mb-5">
          {theme.heroBannerTitle || theme.storeTitle}
        </h1>
        <p className="text-base md:text-xl mb-10 text-stone-200 font-light tracking-wide">
          {theme.heroBannerSubtitle || theme.storeSubtitle}
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          {theme.heroBannerCta && (
            <Link
              href={ctaHref}
              className="inline-block bg-brand-accent text-brand-dark px-10 py-4 text-xs font-bold uppercase tracking-[0.25em] hover:bg-white transition-colors"
              data-testid="hero-cta-button"
            >
              {theme.heroBannerCta}
            </Link>
          )}
          <Link
            href="/catalogo"
            className="inline-block border border-white/70 text-white px-10 py-4 text-xs font-bold uppercase tracking-[0.25em] hover:bg-white hover:text-brand-dark transition-colors"
          >
            Ver catálogo
          </Link>
        </div>
      </div>
    </section>
  );
}
