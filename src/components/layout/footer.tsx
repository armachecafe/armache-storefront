import Link from 'next/link';
import { COMPANY, companyAddressLine } from '@/lib/company';

export function Footer() {
  return (
    <footer className="bg-brand-dark text-stone-300">
      <div className="max-w-7xl mx-auto px-4 pt-14 pb-8 grid grid-cols-1 md:grid-cols-4 gap-10">
        {/* Brand */}
        <div>
          <p className="flex items-baseline gap-1.5 mb-4">
            <span className="font-display text-2xl text-white font-bold">Armache</span>
            <span className="text-[11px] uppercase tracking-[0.3em] text-brand-accent font-semibold">Café</span>
          </p>
          <p className="text-sm leading-relaxed">
            Café de especialidad de San Ignacio, Cajamarca. 100% Arábico, cosecha y proceso artesanal.
          </p>
        </div>

        {/* Links */}
        <div>
          <h4 className="text-xs font-bold uppercase tracking-[0.25em] text-brand-accent mb-4">Navegación</h4>
          <ul className="space-y-2.5 text-sm">
            <li><Link href="/catalogo" className="hover:text-brand-accent transition-colors">Catálogo</Link></li>
            <li><Link href="/catalogo?category=nuestro-cafe" className="hover:text-brand-accent transition-colors">Nuestro Café</Link></li>
            <li><Link href="/catalogo?category=derivados" className="hover:text-brand-accent transition-colors">Derivados</Link></li>
            <li><Link href="/empresas" className="hover:text-brand-accent transition-colors">Empresas</Link></li>
          </ul>
        </div>

        {/* Empresa */}
        <div data-testid="footer-company">
          <h4 className="text-xs font-bold uppercase tracking-[0.25em] text-brand-accent mb-4">Empresa</h4>
          <ul className="space-y-2.5 text-sm">
            <li>{COMPANY.legalName}</li>
            <li>RUC {COMPANY.taxId}</li>
            <li>{COMPANY.address.kind}: {companyAddressLine()}</li>
            <li><Link href="/empresa" className="hover:text-brand-accent transition-colors">Información de la empresa</Link></li>
            <li><Link href="/politica-privacidad" className="hover:text-brand-accent transition-colors">Política de Privacidad</Link></li>
            <li><Link href="/terminos" className="hover:text-brand-accent transition-colors">Términos y Condiciones</Link></li>
          </ul>
        </div>

        {/* Contact */}
        <div>
          <h4 className="text-xs font-bold uppercase tracking-[0.25em] text-brand-accent mb-4">Contacto</h4>
          <ul className="space-y-2.5 text-sm">
            <li>📞 {COMPANY.phones.sales.join(' / ')}</li>
            <li>✉️ {COMPANY.email}</li>
            <li>📷 <a href="https://www.instagram.com/armache_cafeteria" target="_blank" rel="noopener noreferrer" className="hover:text-brand-accent transition-colors">@armache_cafeteria</a></li>
            <li>📘 <a href="https://www.facebook.com/ArmacheCafeteriaArtesanal" target="_blank" rel="noopener noreferrer" className="hover:text-brand-accent transition-colors">Armache Cafetería Artesanal</a></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 py-6 text-center text-xs uppercase tracking-[0.2em] text-stone-500">
          © 2026 Armache Café. Todos los derechos reservados.
        </div>
      </div>
    </footer>
  );
}
