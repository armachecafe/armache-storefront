/**
 * Cognito Authentication Library — Storefront (passwordless pool).
 *
 * Phone-only auth (D1): el login/registro con email+password y el recupero
 * de contraseña se eliminaron. Este módulo conserva únicamente lectura de
 * sesión/token y atributos del usuario autenticado; el flujo de OTP vive
 * en `lib/auth-phone.ts` (USER_AUTH).
 *
 * Uses AWS Amplify Auth v6 (modular imports for tree-shaking).
 *
 * Provides:
 * - Get current session / id token
 * - Get current authenticated user attributes
 */

import {
  fetchAuthSession,
  fetchUserAttributes,
  getCurrentUser as amplifyGetCurrentUser,
} from 'aws-amplify/auth';

// --- Error Types ---

export type AuthErrorCode =
  | 'UserNotFoundException'
  | 'NotAuthorizedException'
  | 'CodeMismatchException'
  | 'ExpiredCodeException'
  | 'LimitExceededException'
  | 'InvalidParameterException'
  | 'Unknown';

export interface AuthError {
  code: AuthErrorCode;
  message: string;
}

// --- Session / Token ---

export async function getSession(): Promise<{ idToken: string; accessToken: string } | null> {
  try {
    const session = await fetchAuthSession();
    const idToken = session.tokens?.idToken?.toString();
    const accessToken = session.tokens?.accessToken?.toString();
    if (!idToken || !accessToken) return null;
    return { idToken, accessToken };
  } catch {
    return null;
  }
}

export async function getIdToken(): Promise<string | null> {
  const session = await getSession();
  return session?.idToken ?? null;
}

// --- Current User ---

export interface CognitoUserAttributes {
  sub: string;
  email: string;
  givenName?: string;
  familyName?: string;
  phoneNumber?: string;
}

export async function getCurrentUser(): Promise<CognitoUserAttributes | null> {
  try {
    // First check if there's an authenticated user
    await amplifyGetCurrentUser();

    // Fetch user attributes
    const attributes = await fetchUserAttributes();

    return {
      sub: attributes.sub ?? '',
      email: attributes.email ?? '',
      givenName: attributes.given_name,
      familyName: attributes.family_name,
      phoneNumber: attributes.phone_number,
    };
  } catch {
    return null;
  }
}
