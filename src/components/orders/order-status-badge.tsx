'use client';

/**
 * Etiqueta de estado para el cliente (modelo Magento state/status).
 * El backend deriva `displayStatus` desde status + paymentStatus; si no viene
 * (backend viejo) se deriva de `status`. Nunca se muestra el enum crudo.
 * Ver odd/tasks/order-display-status.md S5.
 */
const DISPLAY_CONFIG: Record<string, { label: string; className: string }> = {
  RECEIVED: { label: 'Pedido recibido', className: 'bg-gray-100 text-gray-800' },
  PENDING_PAYMENT: { label: 'Pendiente de pago', className: 'bg-amber-100 text-amber-800' },
  PAYMENT_REVIEW: { label: 'Pago en revisión', className: 'bg-amber-100 text-amber-800' },
  PAYMENT_REJECTED: { label: 'Pago rechazado', className: 'bg-red-100 text-red-800' },
  PAID: { label: 'Pago confirmado', className: 'bg-blue-100 text-blue-800' },
  PROCESSING: { label: 'En proceso', className: 'bg-blue-100 text-blue-800' },
  PREPARING: { label: 'En preparación', className: 'bg-yellow-100 text-yellow-800' },
  IN_TRANSIT: { label: 'En camino', className: 'bg-orange-100 text-orange-800' },
  DELIVERED: { label: 'Entregado', className: 'bg-green-100 text-green-800' },
  CANCELLED: { label: 'Cancelado', className: 'bg-red-100 text-red-800' },
  REFUNDED: { label: 'Reembolsado', className: 'bg-gray-100 text-gray-800' },
};

const STATUS_TO_DISPLAY: Record<string, string> = {
  CREATED: 'RECEIVED',
  PENDING_PAYMENT: 'PENDING_PAYMENT',
  CONFIRMED: 'PAID',
  PREPARING: 'PREPARING',
  DISPATCHED: 'IN_TRANSIT',
  DELIVERED: 'DELIVERED',
  CANCELLED: 'CANCELLED',
};

/** Deriva la clave visible: usa `displayStatus` si viene, si no el `status`. */
export function resolveDisplayStatus(displayStatus?: string | null, status?: string | null): string {
  return displayStatus ?? STATUS_TO_DISPLAY[status ?? ''] ?? 'PROCESSING';
}

/** Etiqueta en español para cara al cliente (es-PE neutro). Nunca devuelve el enum crudo. */
export function getDisplayLabel(key: string): string {
  return DISPLAY_CONFIG[key]?.label ?? 'En proceso';
}

interface OrderStatusBadgeProps {
  status: string;
  displayStatus?: string | null;
}

export function OrderStatusBadge({ status, displayStatus }: OrderStatusBadgeProps) {
  const key = resolveDisplayStatus(displayStatus, status);
  const config = DISPLAY_CONFIG[key] ?? DISPLAY_CONFIG['PROCESSING'];

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${config.className}`}
      data-testid={`order-status-badge-${key}`}
    >
      {config.label}
    </span>
  );
}
