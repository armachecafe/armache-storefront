import { test, expect } from '../../fixtures';
import {
  mockPublicApis,
  mockEmptyCart,
  mockCognitoSuccess,
  mockAuthenticatedApis,
  mockOrderDetail,
} from '../../helpers/api-mocks';
import { injectAuthSession } from '../../helpers/amplify-auth-mock';

/**
 * Vista Estado del pedido (/cuenta/pedidos/detalle):
 * - el estado y el historial se muestran en español (nunca el enum crudo),
 * - la estructura del flujo se conserva: Creado + Pendiente de pago
 *   (dos eventos de creación con distinto toStatus).
 */
test.describe('Detalle del pedido', () => {
  test.beforeEach(async ({ page }) => {
    // Inject auth tokens BEFORE any navigation so AuthContext resolves as authenticated
    await injectAuthSession(page);
    await mockPublicApis(page);
    await mockEmptyCart(page);
    // Sin esto, AuthContext.getCurrentUser() pega a Cognito live y el test
    // redirige a /cuenta en vez de renderizar el detalle.
    await mockCognitoSuccess(page);
    await mockAuthenticatedApis(page);
    await mockOrderDetail(page);
  });

  test('muestra estado e historial en español, sin enums crudos', async ({ page }) => {
    await page.goto('/cuenta/pedidos/detalle/?id=order-pend-001');
    await page.waitForLoadState('networkidle');

    await expect(page.getByTestId('order-detail')).toBeVisible({ timeout: 15000 });
    await expect(page.getByText('Pedido ARM-2026-026')).toBeVisible();

    // Badge del estado actual en español
    const badge = page.getByTestId('order-status-badge-PENDING_PAYMENT');
    await expect(badge).toBeVisible();
    await expect(badge).toHaveText('Pendiente de pago');

    // Historial: Creado + Pendiente de pago (badge aparte)
    await expect(page.getByText('Creado')).toHaveCount(1);
    await expect(page.getByText('Pendiente de pago')).toHaveCount(2);

    // Ningún enum crudo visible para el cliente
    await expect(page.getByText('PENDING_PAYMENT')).toHaveCount(0);
    await expect(page.getByText('CREATED')).toHaveCount(0);
  });
});
