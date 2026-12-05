'use client';

import Link from 'next/link';
import { User, Menu, LogOut, ChevronDown } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { useRouter } from 'next/navigation';
import { MiniCart } from '@/components/cart/mini-cart';

const NAV_LINKS = [
  { href: '/catalogo', label: 'Catálogo' },
  { href: '/catalogo?category=nuestro-cafe', label: 'Nuestro Café' },
  { href: '/catalogo?category=derivados', label: 'Derivados' },
  { href: '/empresas', label: 'Empresas' },
];

export function Header() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const { isAuthenticated, user, logout } = useAuth();
  const router = useRouter();
  const accountMenuRef = useRef<HTMLDivElement>(null);

  // Close account dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (accountMenuRef.current && !accountMenuRef.current.contains(event.target as Node)) {
        setAccountMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  function handleLogout() {
    logout();
    setAccountMenuOpen(false);
    router.push('/');
  }

  const userInitials = user
    ? `${(user.givenName?.[0] ?? '').toUpperCase()}${(user.familyName?.[0] ?? '').toUpperCase()}`
    : '';

  return (
    <header className="sticky top-0 z-50 shadow-sm">
      {/* Top bar */}
      <div className="bg-brand-dark text-brand-accent">
        <p className="max-w-7xl mx-auto px-4 py-1.5 text-center text-[11px] uppercase tracking-[0.25em]">
          Café de especialidad · San Ignacio, Cajamarca
        </p>
      </div>

      <div className="bg-[#FDFAF5]/95 backdrop-blur border-b border-[#E9DFD2]">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          {/* Logo */}
          <Link href="/" className="flex items-baseline gap-1.5" data-testid="header-logo">
            <span className="font-display text-2xl text-brand-primary font-bold">Armache</span>
            <span className="text-[11px] uppercase tracking-[0.3em] text-brand-accent font-semibold">Café</span>
          </Link>

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-8" data-testid="header-nav">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-primary hover:text-brand-accent transition-colors"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          {/* Actions */}
          <div className="flex items-center gap-4">
            {/* Account */}
            {isAuthenticated ? (
              <div className="relative" ref={accountMenuRef}>
                <button
                  onClick={() => setAccountMenuOpen(!accountMenuOpen)}
                  className="flex items-center gap-1.5 text-brand-primary hover:text-brand-accent transition-colors"
                  data-testid="header-account-menu-trigger"
                  aria-label="Menú de cuenta"
                >
                  <span className="w-7 h-7 rounded-full bg-brand-primary text-white text-xs font-medium flex items-center justify-center">
                    {userInitials || <User className="w-3.5 h-3.5" />}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 hidden sm:block" />
                </button>

                {accountMenuOpen && (
                  <div className="absolute right-0 top-full mt-2 w-48 bg-white border border-[#E9DFD2] rounded-sm shadow-lg py-1 z-50" data-testid="header-account-dropdown">
                    <div className="px-4 py-2 border-b border-[#EFE6D8]">
                      <p className="text-sm font-medium text-brand-primary truncate">{user?.givenName} {user?.familyName}</p>
                      <p className="text-xs text-stone-500 truncate">{user?.email}</p>
                    </div>
                    <Link
                      href="/cuenta/perfil"
                      className="block px-4 py-2 text-sm text-stone-700 hover:bg-brand-light"
                      onClick={() => setAccountMenuOpen(false)}
                      data-testid="header-dropdown-profile"
                    >
                      Mi Perfil
                    </Link>
                    <Link
                      href="/cuenta/direcciones"
                      className="block px-4 py-2 text-sm text-stone-700 hover:bg-brand-light"
                      onClick={() => setAccountMenuOpen(false)}
                      data-testid="header-dropdown-addresses"
                    >
                      Direcciones
                    </Link>
                    <Link
                      href="/cuenta/pedidos"
                      className="block px-4 py-2 text-sm text-stone-700 hover:bg-brand-light"
                      onClick={() => setAccountMenuOpen(false)}
                      data-testid="header-dropdown-orders"
                    >
                      Mis Pedidos
                    </Link>
                    <button
                      onClick={handleLogout}
                      className="w-full text-left px-4 py-2 text-sm text-red-700 hover:bg-red-50 flex items-center gap-2"
                      data-testid="header-dropdown-logout"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Cerrar Sesión
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link href="/cuenta" className="text-brand-primary hover:text-brand-accent transition-colors" data-testid="header-account-link" aria-label="Mi cuenta">
                <User className="w-5 h-5" />
              </Link>
            )}

            <MiniCart />
            <button
              className="md:hidden text-brand-primary"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              data-testid="header-mobile-menu"
              aria-label="Abrir menú"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <nav className="md:hidden border-t border-[#E9DFD2] bg-[#FDFAF5] px-4 py-4 space-y-3">
            <Link href="/catalogo" className="block text-xs font-semibold uppercase tracking-[0.2em] text-brand-primary" onClick={() => setMobileMenuOpen(false)}>Catálogo</Link>
            <Link href="/catalogo?category=nuestro-cafe" className="block text-xs font-semibold uppercase tracking-[0.2em] text-brand-primary" onClick={() => setMobileMenuOpen(false)}>Nuestro Café</Link>
            <Link href="/catalogo?category=derivados" className="block text-xs font-semibold uppercase tracking-[0.2em] text-brand-primary" onClick={() => setMobileMenuOpen(false)}>Derivados</Link>
            <Link href="/carrito" className="block text-xs font-semibold uppercase tracking-[0.2em] text-brand-primary" onClick={() => setMobileMenuOpen(false)}>Carrito</Link>
            {isAuthenticated && (
              <>
                <hr className="border-[#E9DFD2]" />
                <Link href="/cuenta/perfil" className="block text-sm text-stone-700" onClick={() => setMobileMenuOpen(false)}>Mi Perfil</Link>
                <Link href="/cuenta/pedidos" className="block text-sm text-stone-700" onClick={() => setMobileMenuOpen(false)}>Mis Pedidos</Link>
                <Link href="/cuenta/direcciones" className="block text-sm text-stone-700" onClick={() => setMobileMenuOpen(false)}>Direcciones</Link>
                <button onClick={handleLogout} className="block text-red-700 text-left text-sm">Cerrar Sesión</button>
              </>
            )}
          </nav>
        )}
      </div>
    </header>
  );
}
