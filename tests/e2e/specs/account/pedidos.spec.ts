import { test, expect } from '../../fixtures';
import {
  mockPublicApis,
  mockEmptyCart,
  mockCognitoSuccess,
  mockAuthenticatedApis,
  mockOrderDetail,
} from '../../helpers/api-mocks';
import {
  MOCK_ORDER_DETAIL,
  MOCK_ORDER_DETAIL_LEGACY,
  MOCK_ORDER_DETAIL_REVIEW,
  MOCK_ORDER_DETAIL_REJECTED,
} from '../../helpers/test-data';
import { injectAuthSession } from '../../helpers/amplify-auth-mock';

const API = 'https://api.armachecafe.com';

function jsonBody(data: unknown) {
  return {
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(data),
  };
}

/**
 * Vista Estado del pedido (/cuenta/pedidos/detalle) y lista (/cuenta/pedidos):
 * el cliente ve la etiqueta (`displayStatus`), nunca la máquina (`status`).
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

  test('detalle pagado muestra badge e historial por displayStatus', async ({ page }) => {
    await page.goto('/cuenta/pedidos/detalle/?id=order-pend-001');
    await page.waitForLoadState('networkidle');

    await expect(page.getByTestId('order-detail')).toBeVisible({ timeout: 15000 });
    await expect(page.getByText('Pedido ARM-2026-026')).toBeVisible();

    const badge = page.getByTestId('order-status-badge-PAID');
    await expect(badge).toBeVisible();
    await expect(badge).toHaveText('Pago confirmado');

    const items = page.getByTestId('order-timeline-item');
    await expect(items).toHaveCount(3);
    await expect(items.nth(0)).toContainText('Pago confirmado');
    await expect(items.nth(1)).toContainText('Pendiente de pago');
    await expect(items.nth(2)).toContainText('Pedido recibido');
  });

  test('sin enums crudos visibles para el cliente', async ({ page }) => {
    await page.goto('/cuenta/pedidos/detalle/?id=order-pend-001');
    await page.waitForLoadState('networkidle');

    await expect(page.getByTestId('order-detail')).toBeVisible({ timeout: 15000 });

    await expect(page.getByText('PENDING_PAYMENT')).toHaveCount(0);
    await expect(page.getByText('CONFIRMED')).toHaveCount(0);
    await expect(page.getByText('PAID')).toHaveCount(0);
    await expect(page.getByText('CREATED')).toHaveCount(0);
  });

  test('pago en revisión muestra badge e historial por displayStatus', async ({ page }) => {
    await page.route(`${API}/me/orders/*`, (route) => route.fulfill(jsonBody(MOCK_ORDER_DETAIL_REVIEW)));

    await page.goto('/cuenta/pedidos/detalle/?id=order-pend-001');
    await page.waitForLoadState('networkidle');

    await expect(page.getByTestId('order-detail')).toBeVisible({ timeout: 15000 });

    const badge = page.getByTestId('order-status-badge-PAYMENT_REVIEW');
    await expect(badge).toBeVisible();
    await expect(badge).toHaveText('Pago en revisión');

    const items = page.getByTestId('order-timeline-item');
    await expect(items.nth(0)).toContainText('Pago en revisión');
  });

  test('prueba rechazada muestra badge real e historial con rechazo', async ({ page }) => {
    await page.route(`${API}/me/orders/*`, (route) => route.fulfill(jsonBody(MOCK_ORDER_DETAIL_REJECTED)));

    await page.goto('/cuenta/pedidos/detalle/?id=order-pend-001');
    await page.waitForLoadState('networkidle');

    await expect(page.getByTestId('order-detail')).toBeVisible({ timeout: 15000 });

    const badge = page.getByTestId('order-status-badge-PENDING_PAYMENT');
    await expect(badge).toBeVisible();
    await expect(badge).toHaveText('Pendiente de pago');

    const items = page.getByTestId('order-timeline-item');
    await expect(items).toHaveCount(3);
    await expect(items.nth(0)).toContainText('Pago rechazado');
    await expect(page.getByText('PAYMENT_REJECTED')).toHaveCount(0);
  });

  test('backend viejo sin displayStatus deriva la etiqueta del status', async ({ page }) => {
    await page.route(`${API}/me/orders/*`, (route) => route.fulfill(jsonBody(MOCK_ORDER_DETAIL_LEGACY)));

    await page.goto('/cuenta/pedidos/detalle/?id=order-pend-001');
    await page.waitForLoadState('networkidle');

    await expect(page.getByTestId('order-detail')).toBeVisible({ timeout: 15000 });

    const badge = page.getByTestId('order-status-badge-PENDING_PAYMENT');
    await expect(badge).toBeVisible();
    await expect(badge).toHaveText('Pendiente de pago');

    const items = page.getByTestId('order-timeline-item');
    await expect(items.nth(0)).toContainText('Pendiente de pago');
    await expect(items.nth(1)).toContainText('Pedido recibido');
  });

  test('pedido pendiente muestra botón de WhatsApp con el código', async ({ page }) => {
    await page.route(`${API}/me/orders/*`, (route) => route.fulfill(jsonBody(MOCK_ORDER_DETAIL_LEGACY)));

    await page.goto('/cuenta/pedidos/detalle/?id=order-pend-001');
    await page.waitForLoadState('networkidle');

    await expect(page.getByTestId('order-detail')).toBeVisible({ timeout: 15000 });
    const waButton = page.getByTestId('order-whatsapp-button');
    await expect(waButton).toBeVisible();
    expect(await waButton.getAttribute('href')).toContain('wa.me/51978777081');
    expect(await waButton.getAttribute('href')).toContain('ARM-2026-026');
  });

  test('pedido pendiente muestra vencimiento de pago', async ({ page }) => {
    await page.route(`${API}/me/orders/*`, (route) =>
      route.fulfill(
        jsonBody({
          order: {
            ...MOCK_ORDER_DETAIL_LEGACY.order,
            paymentDueAt: '2026-12-11T17:00:00.000Z',
          },
        }),
      ),
    );

    await page.goto('/cuenta/pedidos/detalle/?id=order-pend-001');
    await page.waitForLoadState('networkidle');

    await expect(page.getByTestId('order-detail')).toBeVisible({ timeout: 15000 });
    await expect(page.getByTestId('order-due-date')).toBeVisible();
  });

  test('pedido en preparación muestra fecha de entrega', async ({ page }) => {
    await page.route(`${API}/me/orders/*`, (route) =>
      route.fulfill(
        jsonBody({
          order: {
            ...MOCK_ORDER_DETAIL.order,
            deliveryDate: '15 de diciembre',
          },
        }),
      ),
    );

    await page.goto('/cuenta/pedidos/detalle/?id=order-pend-001');
    await page.waitForLoadState('networkidle');

    await expect(page.getByTestId('order-detail')).toBeVisible({ timeout: 15000 });
    await expect(page.getByTestId('order-delivery-date')).toContainText('15 de diciembre');
  });

  test('historial muestra lo más nuevo primero', async ({ page }) => {
    await page.goto('/cuenta/pedidos/detalle/?id=order-pend-001');
    await page.waitForLoadState('networkidle');

    await expect(page.getByTestId('order-detail')).toBeVisible({ timeout: 15000 });

    const items = page.getByTestId('order-timeline-item');
    await expect(items).toHaveCount(3);
    await expect(items.nth(0)).toContainText('Pago confirmado');
    await expect(items.nth(2)).toContainText('Pedido recibido');
  });

  test('lista de pedidos muestra la etiqueta del cliente', async ({ page }) => {
    await page.goto('/cuenta/pedidos/');
    await page.waitForLoadState('networkidle');

    const card = page.getByTestId('order-card-order-001');
    await expect(card).toBeVisible({ timeout: 15000 });
    await expect(card).toContainText('Pago confirmado');
  });
});
