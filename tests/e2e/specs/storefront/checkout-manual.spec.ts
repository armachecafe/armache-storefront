import { test, expect } from '../../fixtures';
import type { Page } from '@playwright/test';
import type { CheckoutPage } from '../../pages/checkout-page';
import { mockPublicApis, mockCartWithItems } from '../../helpers/api-mocks';
import { injectAuthSession } from '../../helpers/amplify-auth-mock';

/**
 * Checkout manual por billetera (issue #15, S1/S2/S3/S5).
 * El front cotiza contra POST /checkout/quote (sin escritura) en vez de
 * POST /checkout/prepare, el total visible es el recalculado por el servidor,
 * y el email es opcional (canal WhatsApp por defecto).
 */

const API_BASE = 'https://api.armachecafe.com';

const MOCK_MANUAL_QUOTE = {
  items: [
    { sku: 'CAFE-250G', productName: 'Café en grano 250g', quantity: 2, unitPrice: 25, lineTotal: 50 },
  ],
  subtotal: 50,
  shippingCost: 10,
  total: 60,
  currency: 'PEN',
  zoneId: 'lima',
  zoneName: 'Lima',
  zoneRecalculatedByPin: false,
};

test.describe('Checkout manual', () => {
  async function fillManualShipping(checkoutPage: CheckoutPage, page: Page) {
    await checkoutPage.fillGuestShipping({
      name: 'Juan Perez',
      email: '',
      street: 'Calle 7 418',
      department: 'Lima',
      province: 'Lima',
      city: 'Los Olivos',
    });
    await page.getByTestId('shipping-method-DELIVERY').check();
    await page.getByTestId('shipping-pin-lat').fill('-12.09');
    await page.getByTestId('shipping-pin-lng').fill('-77.02');
  }

  test.beforeEach(async ({ page }) => {
    await mockPublicApis(page);
    await mockCartWithItems(page);
    await injectAuthSession(page);
    await page.route(`${API_BASE}/cart/shipping`, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          quotes: [
            { type: 'DELIVERY', zoneName: 'Lima', cost: 1000, estimatedDays: '2' },
          ],
        }),
      }),
    );
    await page.route(`${API_BASE}/checkout/quote`, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_MANUAL_QUOTE),
      }),
    );
  });

  test('cotiza contra /checkout/quote al continuar desde envío', async ({ page, checkoutPage }) => {
    await checkoutPage.goto();
    await expect(checkoutPage.shippingForm).toBeVisible({ timeout: 15000 });
    await fillManualShipping(checkoutPage, page);

    const quoteRequest = page.waitForRequest(
      (req) => req.url() === `${API_BASE}/checkout/quote` && req.method() === 'POST',
      { timeout: 8000 },
    );
    await checkoutPage.continueButton.click();
    const req = await quoteRequest;
    const body = req.postDataJSON() as Record<string, unknown>;
    // Solo sku+cantidad viajan; el monto lo calcula el servidor.
    expect(body['items']).toEqual([{ sku: 'CAF-SI-250-G', quantity: 2 }]);
    expect(body['expectedTotal']).toBeUndefined();
  });

  test('muestra el total del servidor y avisa si la zona la definió el pin', async ({ page, checkoutPage }) => {
    await page.route(`${API_BASE}/checkout/quote`, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          ...MOCK_MANUAL_QUOTE,
          zoneName: 'Miraflores',
          zoneRecalculatedByPin: true,
        }),
      }),
    );
    await checkoutPage.goto();
    await expect(checkoutPage.shippingForm).toBeVisible({ timeout: 15000 });
    await fillManualShipping(checkoutPage, page);
    await checkoutPage.continueButton.click();
    // Total del servidor (60 soles) y aviso de zona por pin.
    await expect(page.getByTestId('quote-total')).toContainText('60', { timeout: 8000 });
    await expect(page.getByTestId('quote-zone-note')).toBeVisible();
  });

  test('crea la orden y muestra confirmación con botón de WhatsApp', async ({ page, checkoutPage }) => {
    await page.route(`${API_BASE}/checkout/orders`, (route) =>
      route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          order: {
            orderId: 'order-001',
            orderCode: 'ARM-2026-001',
            status: 'PENDING_PAYMENT',
            total: 60,
            paymentDueAt: '2026-12-12T17:00:00.000Z',
          },
        }),
      }),
    );
    await checkoutPage.goto();
    await expect(checkoutPage.shippingForm).toBeVisible({ timeout: 15000 });
    await fillManualShipping(checkoutPage, page);
    await checkoutPage.continueButton.click();
    await expect(page.getByTestId('quote-total')).toBeVisible({ timeout: 8000 });
    await page.getByTestId('create-order-button').click();
    await expect(page.getByTestId('order-confirm-code')).toContainText('ARM-2026-001');
    const waLink = page.getByTestId('whatsapp-pay-link');
    await expect(waLink).toBeVisible();
    expect(await waLink.getAttribute('href')).toContain('wa.me/51978777081');
    expect(await waLink.getAttribute('href')).toContain('ARM-2026-001');
  });

  test('ante 409 muestra el total nuevo y permite reintentar', async ({ page, checkoutPage }) => {
    await page.route(`${API_BASE}/checkout/orders`, (route) =>
      route.fulfill({
        status: 409,
        contentType: 'application/json',
        body: JSON.stringify({
          code: 'TOTAL_MISMATCH',
          message: 'El total cambió',
          currentTotal: 65,
        }),
      }),
    );
    await checkoutPage.goto();
    await expect(checkoutPage.shippingForm).toBeVisible({ timeout: 15000 });
    await fillManualShipping(checkoutPage, page);
    await checkoutPage.continueButton.click();
    await expect(page.getByTestId('quote-total')).toBeVisible({ timeout: 8000 });
    await page.getByTestId('create-order-button').click();
    await expect(page.getByTestId('order-error')).toContainText('65');
  });
});
