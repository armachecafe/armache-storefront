'use client';

import { useState, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCart } from '@/contexts/cart-context';
import {
  api,
  ManualCheckoutError,
  type ManualQuote,
  type ManualOrder,
} from '@/lib/api';
import { CheckoutSteps } from '@/components/checkout/checkout-steps';
import { ShippingForm, type ShippingData } from '@/components/checkout/shipping-form';
import { OrderSummarySidebar } from '@/components/checkout/order-summary-sidebar';

const YAPE_PLIN_NUMBER = '+51 947 258 244';
const WHATSAPP_BOT_NUMBER = '51978777081';

function formatSoles(cents: number): string {
  return `S/ ${(cents / 100).toFixed(2)}`;
}

function quoteErrorMessage(err: unknown): string {
  if (err instanceof ManualCheckoutError) {
    if (err.status === 503) {
      return 'No pudimos cotizar tu pedido porque el catálogo no está disponible. Intentá de nuevo en unos minutos.';
    }
    if (err.status === 401) {
      return 'Tu sesión expiró. Volvé a ingresar con tu celular para continuar.';
    }
  }
  return err instanceof Error ? err.message : 'Error al cotizar el pedido';
}

function orderErrorMessage(err: unknown): string {
  if (err instanceof ManualCheckoutError) {
    if (typeof err.currentTotal === 'number') {
      return `El total cambió. Nuevo total: ${formatSoles(Math.round(err.currentTotal * 100))}. Revisalo y volvé a intentar.`;
    }
    if (err.code === 'INSUFFICIENT_STOCK' || err.generateNewKey) {
      return 'Nos quedamos sin stock de algún producto. Revisá tu carrito y volvé a intentar.';
    }
    if (err.status === 401) {
      return 'Tu sesión expiró. Volvé a ingresar con tu celular para continuar.';
    }
  }
  return err instanceof Error ? err.message : 'Error al crear el pedido';
}

export default function CheckoutPage() {
  const router = useRouter();
  const { cart, isLoading: cartLoading, clearCart } = useCart();

  const [step, setStep] = useState(1);
  const [shippingData, setShippingData] = useState<ShippingData | null>(null);
  const [quote, setQuote] = useState<ManualQuote | null>(null);
  const [order, setOrder] = useState<ManualOrder | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);

  // NOTE: All hooks (including useCallback) MUST be declared before any early
  // return to satisfy the Rules of Hooks.
  const handleShippingComplete = useCallback(
    async (data: ShippingData) => {
      if (!cart) return;
      setProcessing(true);
      setError(null);
      try {
        const isPickup =
          data.shippingMethod === 'PICKUP' || data.shippingMethod === 'pickup';
        const manualQuote = await api.quoteManualCheckout({
          items: cart.items.map((it) => ({ sku: it.sku, quantity: it.quantity })),
          shippingMethod: isPickup
            ? { type: 'PICKUP', pickupLocationId: data.pickupLocationId ?? '' }
            : { type: 'DELIVERY' },
          ...(!isPickup
            ? {
                shippingAddress: {
                  department: data.address.department,
                  province: data.address.province,
                  district: data.address.district,
                  addressLine: data.address.street,
                },
                ...(data.pin
                  ? {
                      deliveryAddress: {
                        address: data.address.street,
                        district: data.address.district,
                        lat: data.pin.lat,
                        lng: data.pin.lng,
                      },
                    }
                  : {}),
              }
            : {}),
          ...(data.contact.email ? { contactEmail: data.contact.email } : {}),
          receiptChannel: 'WHATSAPP',
        });
        setQuote(manualQuote);
        setShippingData(data);
        setStep(2);
      } catch (err) {
        setError(quoteErrorMessage(err));
      } finally {
        setProcessing(false);
      }
    },
    [cart],
  );

  const handleCreateOrder = useCallback(async () => {
    if (!cart || !shippingData || !quote) return;
    setProcessing(true);
    setError(null);
    try {
      const isPickup =
        shippingData.shippingMethod === 'PICKUP' || shippingData.shippingMethod === 'pickup';
      const created = await api.createManualOrder(
        {
          items: cart.items.map((it) => ({ sku: it.sku, quantity: it.quantity })),
          shippingMethod: isPickup
            ? { type: 'PICKUP', pickupLocationId: shippingData.pickupLocationId ?? '' }
            : { type: 'DELIVERY' },
          ...(!isPickup
            ? {
                shippingAddress: {
                  department: shippingData.address.department,
                  province: shippingData.address.province,
                  district: shippingData.address.district,
                  addressLine: shippingData.address.street,
                },
                ...(shippingData.pin
                  ? {
                      deliveryAddress: {
                        address: shippingData.address.street,
                        district: shippingData.address.district,
                        lat: shippingData.pin.lat,
                        lng: shippingData.pin.lng,
                      },
                    }
                  : {}),
              }
            : {}),
          contactName: shippingData.contact.name || shippingData.address.recipientName,
          ...(shippingData.contact.email ? { contactEmail: shippingData.contact.email } : {}),
          expectedTotal: quote.totalCents / 100,
          receiptChannel: 'WHATSAPP',
        },
        crypto.randomUUID(),
      );
      clearCart();
      setOrder(created);
      setStep(3);
    } catch (err) {
      setError(orderErrorMessage(err));
    } finally {
      setProcessing(false);
    }
  }, [cart, shippingData, quote, clearCart]);

  // Wait for cart to load before deciding whether to redirect
  if (cartLoading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-16 text-center">
        <p className="text-gray-500 animate-pulse">Cargando checkout...</p>
      </div>
    );
  }

  // Redirect if cart is empty
  if (!cart || cart.items.length === 0) {
    if (typeof window !== 'undefined' && !order) {
      router.replace('/carrito');
    }
    if (!order) return null;
  }

  const dueDate = order?.paymentDueAt ? new Date(order.paymentDueAt) : null;
  const whatsappHref = order
    ? `https://wa.me/${WHATSAPP_BOT_NUMBER}?text=${encodeURIComponent(order.orderCode)}`
    : '#';

  return (
    <div className="max-w-6xl mx-auto px-4 py-8" data-testid="checkout-page">
      {/* Steps indicator */}
      <div className="mb-8">
        <CheckoutSteps currentStep={step} />
      </div>

      {/* Error display */}
      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-sm text-red-700" data-testid="order-error">
            {error}
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main content */}
        <div className="lg:col-span-2">
          {step === 1 && (
            <ShippingForm onComplete={handleShippingComplete} isLoading={processing} />
          )}

          {step === 2 && quote && (
            <div className="space-y-6">
              <div className="p-6 bg-white border border-gray-200 rounded-xl">
                <h2 className="text-lg font-semibold text-gray-900">Revisá tu pedido</h2>
                <p className="text-sm text-gray-500 mt-1">
                  Total calculado por la tienda, sin precios viejos.
                </p>
                <p className="text-3xl font-bold text-gray-900 mt-4" data-testid="quote-total">
                  {formatSoles(quote.totalCents)}
                </p>
                <p className="text-sm text-gray-500 mt-1">
                  Productos {formatSoles(quote.subtotalCents)} + envío{' '}
                  {formatSoles(quote.shippingCents)} · {quote.zoneName}
                </p>
                {quote.zoneRecalculatedByPin && (
                  <p
                    className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-3 mt-3"
                    data-testid="quote-zone-note"
                  >
                    Tu pin cae en otro distrito: manda el pin y la zona de envío es{' '}
                    {quote.zoneName}.
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={handleCreateOrder}
                disabled={processing}
                className="w-full py-3 px-4 bg-brand-primary text-white font-medium rounded-lg hover:bg-brand-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                data-testid="create-order-button"
              >
                {processing ? 'Creando pedido...' : 'Crear pedido y pagar por WhatsApp'}
              </button>

              <button
                type="button"
                onClick={() => setStep(1)}
                className="text-sm text-gray-500 hover:text-gray-700 underline"
                data-testid="checkout-back-to-shipping"
              >
                ← Volver a envío
              </button>
            </div>
          )}

          {step === 3 && order && (
            <div className="space-y-6">
              <div className="p-6 bg-green-50 border border-green-200 rounded-xl text-center">
                <p className="text-sm text-green-700 font-medium">Pedido creado</p>
                <p
                  className="text-2xl font-bold text-gray-900 mt-1"
                  data-testid="order-confirm-code"
                >
                  {order.orderCode}
                </p>
                <p className="text-3xl font-bold text-gray-900 mt-3">
                  {formatSoles(order.totalCents)}
                </p>
                <p className="text-sm text-gray-600 mt-2">
                  Pagalo por Yape o Plin al {YAPE_PLIN_NUMBER}.
                </p>
                {dueDate && (
                  <p className="text-sm text-gray-600 mt-1" data-testid="order-due-date">
                    Tenés tiempo hasta el{' '}
                    {dueDate.toLocaleString('es-PE', {
                      day: 'numeric',
                      month: 'long',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                    .
                  </p>
                )}
                {!dueDate && (
                  <p className="text-sm text-gray-600 mt-1">
                    Tenés 24 horas para pagarlo.
                  </p>
                )}
              </div>

              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="block w-full text-center py-3 px-4 bg-green-600 text-white font-medium rounded-lg hover:bg-green-700"
                data-testid="whatsapp-pay-link"
              >
                Enviar comprobante por WhatsApp
              </a>
              <p className="text-xs text-gray-500 text-center">
                Se abre el chat con tu código de pedido. Elegí tu pedido en
                estado pendiente y mandá la foto de la captura (vale desde otro
                número, queda marcada).
              </p>

              <Link
                href="/cuenta/pedidos"
                className="block text-center text-sm text-brand-primary hover:underline"
              >
                Ver mis pedidos
              </Link>
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="order-first lg:order-last">
          <div className="sticky top-24">
            <OrderSummarySidebar
              items={cart?.items ?? []}
              subtotalCents={quote?.subtotalCents ?? cart?.subtotalCents ?? 0}
              shippingCents={quote?.shippingCents ?? shippingData?.shippingCostCents}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
