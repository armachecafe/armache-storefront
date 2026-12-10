import { test, expect } from '@playwright/test';
import { attachConsoleGuard, describeProblems } from '../helpers/console-guard';

/**
 * PROD-SMOKE: validates the REAL phone-login UI against production (D-07).
 * Guest run (no stored session): exercises the form itself without
 * completing OTP (that needs a real allowlisted number + interactive code —
 * verified separately in G3).
 */
test.use({ storageState: { cookies: [], origins: [] } });

test.describe('prod-smoke: phone login UI', () => {
  test('phone form renders, no email UI, no console errors', async ({ page }) => {
    const problems = attachConsoleGuard(page, test.info());
    await page.goto('/cuenta/');

    await expect(page.getByTestId('phone-login-form')).toBeVisible({ timeout: 15000 });
    await expect(page.getByTestId('phone-input')).toBeVisible();
    await expect(page.getByTestId('phone-consent-checkbox')).toBeVisible();
    await expect(page.getByTestId('phone-whatsapp-copy')).toContainText('+51 978 777 081');
    // D1: no email tabs or password fields remain.
    await expect(page.getByTestId('cuenta-tabs')).toHaveCount(0);
    await expect(page.locator('input[type="password"]')).toHaveCount(0);
    expect(problems.serverErrors, describeProblems(problems)).toHaveLength(0);
  });

  test('phone form shows error on invalid phone without network calls', async ({ page }) => {
    const problems = attachConsoleGuard(page, test.info());
    await page.goto('/cuenta/');

    await page.getByTestId('phone-input').fill('123');
    await page.getByTestId('phone-consent-checkbox').check();
    await page.getByTestId('phone-submit-button').click();

    await expect(page.getByTestId('phone-error')).toContainText('9 dígitos');
    expect(problems.serverErrors, describeProblems(problems)).toHaveLength(0);
  });
});
