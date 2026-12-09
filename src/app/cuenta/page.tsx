'use client';

import { Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { PhoneLoginForm } from '@/components/account/phone-login-form';

/**
 * /cuenta — phone-only passwordless entry (D1).
 * Sin email: una pantalla de teléfono → código OTP → redirect.
 * `?next=` optativo (el checkout lo usa para volver a la compra);
 * por defecto va al perfil. Redirección tácita (wireframe 00-login).
 */
function CuentaInner() {
  const { isAuthenticated, isLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  // Solo rutas internas (evita open redirect a sitios externos).
  const rawNext = searchParams.get('next');
  const next =
    rawNext !== null && /^\/(?!\/)/.test(rawNext) ? rawNext : '/cuenta/perfil';

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      router.replace(next);
    }
  }, [isAuthenticated, isLoading, router, next]);

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="animate-pulse text-gray-400">Cargando...</div>
      </div>
    );
  }

  if (isAuthenticated) {
    return null; // Will redirect
  }

  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="font-display text-3xl text-gray-900 mb-2">Mi Cuenta</h1>
          <p className="text-gray-600">Ingresa con tu celular para comprar</p>
        </div>

        {/* Phone-only form */}
        <div
          className="bg-white rounded-xl border border-gray-100 shadow-sm p-6"
          data-testid="cuenta-form-container"
        >
          <PhoneLoginForm onSuccess={() => router.push(next)} />
        </div>
      </div>
    </div>
  );
}

export default function CuentaPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[60vh] flex items-center justify-center">
          <div className="animate-pulse text-gray-400">Cargando...</div>
        </div>
      }
    >
      <CuentaInner />
    </Suspense>
  );
}
