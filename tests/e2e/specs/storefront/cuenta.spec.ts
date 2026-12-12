import { test, expect } from '../../fixtures';
import type { Page } from '@playwright/test';
import { mockPublicApis, mockEmptyCart, mockAuthenticatedApis } from '../../helpers/api-mocks';

/**
 * Passwordless phone login (/cuenta) — Cognito USER_AUTH mocked at the
 * network seam (cognito-idp JSON-RPC), Amplify module NOT mocked.
 *
 * Conventions: EXISTING_PHONE logs in, NEW_PHONE registers (allowlisted),
 * BLOCKED_PHONE is rejected with SIGNUP_NOT_ENABLED. The OTP is always
 * '123456'; anything else yields CodeMismatchException.
 */

const EXISTING_PHONE = '987654321'; // → +51987654321
const EXISTING_E164 = '+51987654321';
const NEW_PHONE = '911222333'; // → +51911222333
const NEW_E164 = '+51911222333';
const BLOCKED_PHONE = '900000000'; // → +51900000000
const BLOCKED_E164 = '+51900000000';
const REGISTER_CODE = '123456';
const LOGIN_CODE = '12345678';

/** Orden de llamadas Cognito por test (para afirmar signup-primero). Se vacía en mockCognitoPhoneAuth. */
const cognitoCallOrder: string[] = [];

async function fillCode(page: Page, code: string) {
  for (let i = 0; i < code.length; i++) {
    await page.getByTestId(`phone-code-digit-${i}`).fill(code[i] ?? '');
  }
}

const NEW_POOL_ID = 'us-east-1_lDZxt4o0Z';
const NEW_CLIENT_ID = '6dmfb33732hso00uis2skuhm0b';

function buildJwt(payload: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', kid: 'mock-key' })).toString(
    'base64url',
  );
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = Buffer.from('mock-signature').toString('base64url');
  return `${header}.${body}.${sig}`;
}

function cognitoError(code: string, message: string) {
  return {
    status: 400,
    contentType: 'application/x-amz-json-1.1',
    body: JSON.stringify({ __type: code, message }),
  };
}

function cognitoOk(data: unknown) {
  return {
    status: 200,
    contentType: 'application/x-amz-json-1.1',
    body: JSON.stringify(data),
  };
}

/**
 * Mock the Cognito USER_AUTH (SMS_OTP choice) wire protocol:
 * InitiateAuth(USER_AUTH) → SELECT_CHALLENGE → RespondToAuthChallenge →
 * SMS_OTP → RespondToAuthChallenge(code) → AuthenticationResult (JWTs).
 */
async function mockCognitoPhoneAuth(page: Page) {
  cognitoCallOrder.length = 0;
  // Numbers that completed ConfirmSignUp now exist: InitiateAuth must challenge.
  const confirmed = new Set<string>();
  await page.route('**/cognito-idp.*.amazonaws.com/**', (route) => {
    const target = route.request().headers()['x-amz-target'] ?? '';
    cognitoCallOrder.push(target);
    const body = route.request().postDataJSON() as Record<string, unknown> | null;

    if (target.includes('InitiateAuth')) {
      const username = (body?.['AuthParameters'] as Record<string, string> | undefined)?.[
        'USERNAME'
      ];
      if ((username === NEW_E164 || username === BLOCKED_E164) && !confirmed.has(username)) {
        // Comportamiento real del pool passwordless (verificado contra prod):
        // un número jamás registrado responde PasswordResetRequiredException,
        // no UserNotFoundException.
        return route.fulfill(
          cognitoError('PasswordResetRequiredException', 'Password reset required for the user.'),
        );
      }
      return route.fulfill(
        cognitoOk({
          ChallengeName: 'SELECT_CHALLENGE',
          Session: 'mock-session-1',
          ChallengeParameters: {},
          AvailableChallenges: ['SMS_OTP'],
        }),
      );
    }

    if (target.includes('RespondToAuthChallenge')) {
      const challengeName = body?.['ChallengeName'];
      if (challengeName === 'SELECT_CHALLENGE') {
        return route.fulfill(
          cognitoOk({
            ChallengeName: 'SMS_OTP',
            Session: 'mock-session-2',
            ChallengeParameters: {
              CODE_DELIVERY_DELIVERY_MEDIUM: 'SMS',
              CODE_DELIVERY_DESTINATION: '+51*******21',
            },
          }),
        );
      }
      // SMS_OTP / SMS_MFA answer: code is one of the ChallengeResponses values.
      const responses = (body?.['ChallengeResponses'] as Record<string, string> | undefined) ?? {};
      const code = responses['SMS_OTP_CODE'] ?? responses['SMS_MFA_CODE'] ?? responses['ANSWER'];
      if (code !== LOGIN_CODE) {
        return route.fulfill(cognitoError('CodeMismatchException', 'Invalid code.'));
      }
      const now = Math.floor(Date.now() / 1000);
      return route.fulfill(
        cognitoOk({
          AuthenticationResult: {
            IdToken: buildJwt({
              sub: 'phone-user-sub',
              'cognito:username': EXISTING_E164,
              phone_number: EXISTING_E164,
              phone_number_verified: 'true',
              given_name: 'Rosa',
              family_name: 'Quispe',
              token_use: 'id',
              aud: NEW_CLIENT_ID,
              iss: `https://cognito-idp.us-east-1.amazonaws.com/${NEW_POOL_ID}`,
              auth_time: now,
              exp: now + 3600,
              iat: now,
            }),
            AccessToken: buildJwt({
              sub: 'phone-user-sub',
              client_id: NEW_CLIENT_ID,
              token_use: 'access',
              scope: 'aws.cognito.signin.user.admin',
              username: EXISTING_E164,
              iss: `https://cognito-idp.us-east-1.amazonaws.com/${NEW_POOL_ID}`,
              auth_time: now,
              exp: now + 3600,
              iat: now,
            }),
            RefreshToken: 'mock-refresh-token',
            ExpiresIn: 3600,
            TokenType: 'Bearer',
          },
        }),
      );
    }

    if (target.includes('ConfirmSignUp')) {
      const confirmationCode = body?.['ConfirmationCode'];
      if (confirmationCode !== REGISTER_CODE) {
        return route.fulfill(cognitoError('CodeMismatchException', 'Invalid code.'));
      }
      if (typeof body?.['Username'] === 'string') confirmed.add(body['Username']);
      return route.fulfill(cognitoOk({}));
    }

    if (target.includes('SignUp')) {
      const username = body?.['Username'];
      if (username === BLOCKED_E164) {
        return route.fulfill(
          cognitoError(
            'NotAuthorizedException',
            'SIGNUP_NOT_ENABLED: number is not allowlisted for this pool.',
          ),
        );
      }
      // Comportamiento real verificado contra prod: SignUp con número ya
      // registrado responde UsernameExistsException (sin enviar código).
      if (username === EXISTING_E164) {
        return route.fulfill(
          cognitoError('UsernameExistsException', 'User already exists.'),
        );
      }
      return route.fulfill(cognitoOk({ UserConfirmed: false, UserSub: 'new-user-sub' }));
    }

    if (target.includes('ResendConfirmationCode')) {
      return route.fulfill(
        cognitoOk({
          CodeDeliveryDetails: { Destination: '+51*******33', DeliveryMedium: 'SMS' },
        }),
      );
    }

    if (target.includes('GetUser')) {
      return route.fulfill(
        cognitoOk({
          Username: EXISTING_E164,
          UserAttributes: [
            { Name: 'sub', Value: 'phone-user-sub' },
            { Name: 'phone_number', Value: EXISTING_E164 },
            { Name: 'phone_number_verified', Value: 'true' },
            { Name: 'given_name', Value: 'Rosa' },
            { Name: 'family_name', Value: 'Quispe' },
          ],
        }),
      );
    }

    // RevokeToken / GlobalSignOut & friends.
    return route.fulfill(cognitoOk({}));
  });
}

test.describe('/cuenta passwordless (teléfono + OTP por WhatsApp)', () => {
  test.beforeEach(async ({ page }) => {
    await mockPublicApis(page);
    await mockEmptyCart(page);
    await mockAuthenticatedApis(page);
    await mockCognitoPhoneAuth(page);
  });

  test('renders phone-only login, no email UI', async ({ page }) => {
    await page.goto('/cuenta/');
    await expect(page.getByTestId('phone-login-form')).toBeVisible();
    await expect(page.getByTestId('phone-input')).toBeVisible();
    await expect(page.getByTestId('phone-consent-checkbox')).toBeVisible();
    await expect(page.getByTestId('phone-whatsapp-copy')).toContainText('+51 978 777 081');
    // D1: no email tabs or password fields remain.
    await expect(page.getByTestId('cuenta-tabs')).toHaveCount(0);
    await expect(page.locator('input[type="password"]')).toHaveCount(0);
  });

  test('happy path: existing number → code → redirect to /cuenta/perfil', async ({ page }) => {
    await page.goto('/cuenta/');
    await page.getByTestId('phone-input').fill(EXISTING_PHONE);
    await page.getByTestId('phone-consent-checkbox').check();
    await page.getByTestId('phone-submit-button').click();

    await expect(page.getByTestId('phone-code-form')).toBeVisible();
    await expect(page.getByTestId('phone-whatsapp-copy')).toContainText('WhatsApp');
    await expect(page.getByTestId('phone-whatsapp-copy')).toContainText('+51 978 777 081');
    await expect(page.getByTestId('phone-whatsapp-copy')).toContainText('+51 987 ••• 321');
    await expect(page.getByTestId('phone-whatsapp-copy')).not.toContainText(EXISTING_E164);
    // Login emite 8 dígitos (verificado contra prod): 8 casillas.
    await expect(page.getByTestId('phone-code-digit-7')).toBeVisible();

    await fillCode(page, LOGIN_CODE);
    await page.getByTestId('phone-code-submit').click();

    await expect(page).toHaveURL(/\/cuenta\/perfil/);
    await expect(page.getByTestId('profile-page')).toBeVisible();
  });

  test('existing number tries sign-up first (pool no revela inexistentes) y cae a login', async ({ page }) => {
    await page.goto('/cuenta/');
    await page.getByTestId('phone-input').fill(EXISTING_PHONE);
    await page.getByTestId('phone-consent-checkbox').check();
    await page.getByTestId('phone-submit-button').click();

    await expect(page.getByTestId('phone-code-form')).toBeVisible();
    const signUpIdx = cognitoCallOrder.findIndex((t) => /(^|\.)SignUp$/.test(t));
    const initiateIdx = cognitoCallOrder.findIndex((t) => /(^|\.)InitiateAuth$/.test(t));
    expect(signUpIdx).toBeGreaterThanOrEqual(0);
    expect(initiateIdx).toBeGreaterThan(signUpIdx);

    await fillCode(page, LOGIN_CODE);
    await page.getByTestId('phone-code-submit').click();

    await expect(page).toHaveURL(/\/cuenta\/perfil/);
    await expect(page.getByTestId('profile-page')).toBeVisible();
  });

  test('new allowlisted number registers with consent attrs then logs in', async ({ page }) => {
    await page.goto('/cuenta/');
    await page.getByTestId('phone-input').fill(NEW_PHONE);
    await page.getByTestId('phone-consent-checkbox').check();
    await page.getByTestId('phone-submit-button').click();

    await expect(page.getByTestId('phone-code-form')).toBeVisible();
    // Registro emite 6 dígitos: sin octava casilla.
    await expect(page.getByTestId('phone-code-digit-7')).toHaveCount(0);
    await fillCode(page, REGISTER_CODE);
    await page.getByTestId('phone-code-submit').click();

    // Register confirm → fresh login OTP: still on the code screen with guidance.
    await expect(page.getByTestId('phone-code-form')).toBeVisible();
    await expect(page.getByTestId('phone-whatsapp-copy')).toContainText('segundo código');
    await expect(page.getByTestId('phone-code-digit-7')).toBeVisible();

    await fillCode(page, LOGIN_CODE);
    await page.getByTestId('phone-code-submit').click();

    await expect(page).toHaveURL(/\/cuenta\/perfil/);
    await expect(page.getByTestId('profile-page')).toBeVisible();
  });

  test('wrong code shows criollo error and stays on code screen', async ({ page }) => {
    await page.goto('/cuenta/');
    await page.getByTestId('phone-input').fill(EXISTING_PHONE);
    await page.getByTestId('phone-consent-checkbox').check();
    await page.getByTestId('phone-submit-button').click();

    await expect(page.getByTestId('phone-code-form')).toBeVisible();
    await fillCode(page, '00000000');
    await page.getByTestId('phone-code-submit').click();

    await expect(page.getByTestId('phone-code-error')).toContainText('no coincide');
    await expect(page.getByTestId('phone-code-form')).toBeVisible();
    await expect(page).toHaveURL(/\/cuenta\/?$/);
  });

  test('resend has a cooldown before it can be pressed again', async ({ page }) => {
    await page.goto('/cuenta/');
    await page.getByTestId('phone-input').fill(EXISTING_PHONE);
    await page.getByTestId('phone-consent-checkbox').check();
    await page.getByTestId('phone-submit-button').click();

    await expect(page.getByTestId('phone-code-form')).toBeVisible();
    const resend = page.getByTestId('phone-resend-button');
    await expect(resend).toBeDisabled();
    await expect(resend).toHaveText(/Reenviar en 0:4\d/);
  });

  test('consent checkbox is required: CTA deshabilitado sin aceptar', async ({ page }) => {
    let cognitoCalls = 0;
    await page.route('**/cognito-idp.*.amazonaws.com/**', (route) => {
      cognitoCalls += 1;
      return route.continue();
    });
    await page.goto('/cuenta/');
    await page.getByTestId('phone-input').fill(EXISTING_PHONE);
    // Consent deliberately left unchecked: el CTA nace deshabilitado.
    await expect(page.getByTestId('phone-submit-button')).toBeDisabled();
    await expect(page.getByTestId('phone-submit-button')).toContainText('WhatsApp');
    await expect(page.getByTestId('phone-code-form')).toHaveCount(0);
    expect(cognitoCalls).toBe(0);
  });

  test('invalid phone shows criollo error without network calls', async ({ page }) => {
    let cognitoCalls = 0;
    await page.route('**/cognito-idp.*.amazonaws.com/**', (route) => {
      cognitoCalls += 1;
      return route.continue();
    });
    await page.goto('/cuenta/');
    await page.getByTestId('phone-input').fill('123');
    await page.getByTestId('phone-consent-checkbox').check();
    await page.getByTestId('phone-submit-button').click();

    await expect(page.getByTestId('phone-error')).toContainText('9 dígitos');
    expect(cognitoCalls).toBe(0);
  });

  test('?next= redirige al checkout tras verificar (tácito, sin pantalla intermedia)', async ({ page }) => {
    await page.goto('/cuenta/?next=/checkout');
    await page.getByTestId('phone-input').fill(EXISTING_PHONE);
    await page.getByTestId('phone-consent-checkbox').check();
    await page.getByTestId('phone-submit-button').click();

    await expect(page.getByTestId('phone-code-form')).toBeVisible();
    await fillCode(page, LOGIN_CODE);
    await page.getByTestId('phone-code-submit').click();

    await expect(page).toHaveURL(/\/checkout/);
  });

  test('blocked number shows not-enabled message', async ({ page }) => {
    await page.goto('/cuenta/');
    await page.getByTestId('phone-input').fill(BLOCKED_PHONE);
    await page.getByTestId('phone-consent-checkbox').check();
    await page.getByTestId('phone-submit-button').click();

    await expect(page.getByTestId('phone-error')).toContainText('todavía no está habilitado');
  });
});
