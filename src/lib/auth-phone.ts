/**
 * Passwordless phone auth — Storefront (Cognito USER_AUTH, SMS_OTP choice-based).
 *
 * The OTP arrives via a WhatsApp template from +51 978 777 081 (NOT SMS),
 * so every user-facing string says WhatsApp explicitly.
 *
 * Flows (aws-amplify/auth, no passwords anywhere):
 * - Existing number: signIn({ username, authFlowType: 'USER_AUTH' })
 *   → auto-select SMS_OTP when Cognito answers SELECT_CHALLENGE
 *   → nextStep CONFIRM_SIGN_IN_WITH_SMS_CODE → confirmSignIn({ challengeResponse: code })
 * - New number (allowlisted): signUp (phone_number + consent attrs, no password)
 *   → confirmSignUp(code) → signIn again (login OTP)
 *
 * Sign-up attributes:
 * - phone_number, custom:consent_version=v2-whatsapp,
 *   custom:consent_at=fresh ISO (backend suppresses OTP when stale),
 *   optional given_name / family_name.
 */

import {
  signIn as amplifySignIn,
  signUp as amplifySignUp,
  confirmSignUp as amplifyConfirmSignUp,
  confirmSignIn as amplifyConfirmSignIn,
  resendSignUpCode,
  signOut as amplifySignOut,
  type SignInOutput,
} from 'aws-amplify/auth';

/** WhatsApp sender shown in every OTP-related copy (D2). */
export const WHATSAPP_SENDER = '+51 978 777 081';

/** Consent version stamped on sign-up (Ley 29733). */
export const CONSENT_VERSION = 'v2-whatsapp';

/** Strict Peruvian mobile E.164: +51 followed by 8 digits starting with 9. */
export const PERU_MOBILE_RE = /^\+519\d{8}$/;

/** Cooldown between OTP resends, in seconds. */
export const RESEND_COOLDOWN_SECONDS = 42;

// --- Error types ---

export type PhoneAuthErrorCode =
  | 'InvalidPhone'
  | 'ConsentRequired'
  | 'CodeMismatch'
  | 'ExpiredCode'
  | 'LimitExceeded'
  | 'NotEnabled'
  | 'NotAuthorized'
  | 'UserNotFound'
  | 'Unknown';

export interface PhoneAuthError {
  code: PhoneAuthErrorCode;
  message: string;
}

const PHONE_AUTH_CODES: ReadonlySet<string> = new Set([
  'InvalidPhone',
  'ConsentRequired',
  'CodeMismatch',
  'ExpiredCode',
  'LimitExceeded',
  'NotEnabled',
  'NotAuthorized',
  'UserNotFound',
  'Unknown',
]);

export function toPhoneAuthError(err: unknown): PhoneAuthError {
  // Idempotente: no re-mapear un error ya normalizado (p. ej. el RESET_PASSWORD
  // que signInPhone convierte antes de lanzar para el fallback a registro).
  if (
    err !== null &&
    typeof err === 'object' &&
    'code' in err &&
    typeof (err as { code: unknown }).code === 'string' &&
    PHONE_AUTH_CODES.has((err as { code: string }).code) &&
    'message' in err &&
    typeof (err as { message: unknown }).message === 'string'
  ) {
    return err as PhoneAuthError;
  }
  const name =
    err && typeof err === 'object' && 'name' in err ? String((err as { name: unknown }).name) : '';
  const rawMessage = err instanceof Error ? err.message : '';
  const message =
    err && typeof err === 'object' && 'message' in err
      ? String((err as { message: unknown }).message)
      : 'Error desconocido';

  // Allowlist gate: backend raises SIGNUP_NOT_ENABLED for non-allowlisted numbers.
  if (message.includes('SIGNUP_NOT_ENABLED')) {
    return {
      code: 'NotEnabled',
      message: 'Este número todavía no está habilitado. Pedí acceso para entrar.',
    };
  }

  switch (name) {
    case 'ConsentRequired':
      return {
        code: 'ConsentRequired',
        message: 'Para crear tu cuenta debes aceptar la Política de Privacidad.',
      };
    case 'CodeMismatchException':
      return { code: 'CodeMismatch', message: 'El código no coincide. Verifica e intenta de nuevo.' };
    case 'ExpiredCodeException':
      return {
        code: 'ExpiredCode',
        message: `El código venció. Te enviamos uno nuevo por WhatsApp del ${WHATSAPP_SENDER}.`,
      };
    case 'LimitExceededException':
      return {
        code: 'LimitExceeded',
        message: 'Demasiados intentos. Espera unos minutos e intenta de nuevo.',
      };
    case 'UserNotFoundException':
      return { code: 'UserNotFound', message: 'No encontramos este número. Regístralo para continuar.' };
    // Quirk verificado contra prod (G3): en este pool passwordless, un número
    // jamás registrado responde PasswordResetRequiredException (no UserNotFound)
    // al iniciar sesión. Como acá nadie tiene contraseña, equivale a "desconocido":
    // el caller sigue al flujo de registro, que es donde corre el gate de allowlist.
    case 'PasswordResetRequiredException':
      return { code: 'UserNotFound', message: 'No encontramos este número. Regístralo para continuar.' };
    case 'UsernameExistsException':
      return { code: 'NotAuthorized', message: 'Este número ya está registrado. Te enviamos el código.' };
    case 'InvalidParameterException':
    case 'InvalidPasswordException':
      return { code: 'InvalidPhone', message: 'Ingresa tu número de 9 dígitos (ej. 999 999 999).' };
    case 'NotAuthorizedException':
      return {
        code: 'NotAuthorized',
        message: 'No pudimos verificar el código. Pide uno nuevo e intenta de nuevo.',
      };
    default:
      return { code: 'Unknown', message: message || 'Ocurrió un error. Intenta de nuevo.' };
  }
}

// --- Phone normalization / validation ---

/**
 * Normalize free-form input to E.164 (+519XXXXXXXX) or return null.
 * Accepts: 999999999, 51 999 999 999, +51999999999, spaces/dashes.
 */
/**
 * Enmascara un E.164 para mostrarlo (+51987654321 → "+51 987 ••• 321").
 * Nunca expone el número completo en pantallas de confirmación.
 */
export function maskPhoneNumber(e164: string): string {
  const digits = e164.replace(/\D/g, '');
  if (digits.length < 9) return e164;
  const local = digits.slice(-9);
  const prefix = digits.length > 9 ? `+${digits.slice(0, -9)} ` : '+';
  return `${prefix}${local.slice(0, 3)} ••• ${local.slice(6)}`;
}

export function normalizePhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  const national = digits.startsWith('51') && digits.length === 11 ? digits.slice(2) : digits;
  if (!/^9\d{8}$/.test(national)) {
    return null;
  }
  const e164 = `+51${national}`;
  return PERU_MOBILE_RE.test(e164) ? e164 : null;
}

export function isValidPhone(raw: string): boolean {
  return normalizePhone(raw) !== null;
}

// --- Low-level wrappers ---

export interface SignUpPhoneParams {
  phone: string;
  givenName?: string;
  familyName?: string;
}

export interface SignUpPhoneResult {
  userConfirmed: boolean;
  userSub: string;
}

export async function signUpPhone(params: SignUpPhoneParams): Promise<SignUpPhoneResult> {
  const { phone, givenName, familyName } = params;
  try {
    const result = await amplifySignUp({
      username: phone,
      options: {
        userAttributes: {
          phone_number: phone,
          'custom:consent_version': CONSENT_VERSION,
          // Fresh ISO at sign-up time: backend suppresses the OTP when stale (>10min).
          'custom:consent_at': new Date().toISOString(),
          ...(givenName ? { given_name: givenName } : {}),
          ...(familyName ? { family_name: familyName } : {}),
        },
      },
    });
    return { userConfirmed: result.isSignUpComplete, userSub: result.userId ?? '' };
  } catch (err) {
    throw toPhoneAuthError(err);
  }
}

export async function confirmPhone(phone: string, code: string): Promise<void> {
  try {
    await amplifyConfirmSignUp({ username: phone, confirmationCode: code });
  } catch (err) {
    throw toPhoneAuthError(err);
  }
}

/**
 * Start a USER_AUTH sign-in for an existing number.
 * Auto-selects SMS_OTP when Cognito answers SELECT_CHALLENGE so callers
 * always land on CONFIRM_SIGN_IN_WITH_SMS_CODE (or DONE).
 */
export async function signInPhone(phone: string): Promise<SignInOutput> {
  try {
    const out = await amplifySignIn({
      username: phone,
      options: { authFlowType: 'USER_AUTH' },
    });
    if (!out.isSignedIn) {
      // Amplify no lanza ante PasswordResetRequiredException: lo convierte en
      // nextStep RESET_PASSWORD. En este pool nadie tiene contraseña (verificado
      // contra prod: un número jamás registrado responde así), así que equivale
      // a número desconocido → el caller sigue al flujo de registro.
      if (out.nextStep.signInStep === 'RESET_PASSWORD') {
        throw toPhoneAuthError({
          name: 'PasswordResetRequiredException',
          message: 'Password reset required for the user.',
        });
      }
      if (out.nextStep.signInStep === 'CONTINUE_SIGN_IN_WITH_FIRST_FACTOR_SELECTION') {
        const challenges = out.nextStep.availableChallenges ?? [];
        if (challenges.includes('SMS_OTP')) {
          return amplifyConfirmSignIn({ challengeResponse: 'SMS_OTP' });
        }
      }
    }
    return out;
  } catch (err) {
    throw toPhoneAuthError(err);
  }
}

/** Answer the SMS_OTP challenge with the code from WhatsApp. */
export async function confirmLoginCode(code: string): Promise<SignInOutput> {
  try {
    return await amplifyConfirmSignIn({ challengeResponse: code });
  } catch (err) {
    throw toPhoneAuthError(err);
  }
}

export async function resendSignupCode(phone: string): Promise<void> {
  try {
    await resendSignUpCode({ username: phone });
  } catch (err) {
    throw toPhoneAuthError(err);
  }
}

export async function signOutPhone(): Promise<void> {
  try {
    await amplifySignOut();
  } catch {
    // Silently handle sign out errors — user is already logged out locally
  }
}
