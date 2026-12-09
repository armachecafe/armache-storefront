'use client';

/**
 * Authentication Context — passwordless phone + OTP (WhatsApp).
 *
 * Wraps the Amplify v6 USER_AUTH phone flow (src/lib/auth-phone.ts):
 * - pendingPhone / pendingMode track the in-flight OTP challenge
 * - startPhoneAuth normalizes the number, tries sign-in, falls back to
 *   allowlisted sign-up (consent checkbox required)
 * - confirmPhoneCode answers the challenge (register confirm → auto sign-in)
 * - resendPhoneCode issues a fresh OTP for the pending challenge
 * - logout / refreshUser / getToken / change* keep the legacy session surface
 *   used by perfil, carrito and checkout.
 */

import '@/lib/amplify-config'; // Configure Amplify before any auth call

import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react';
import {
  normalizePhone,
  signUpPhone,
  confirmPhone,
  signInPhone,
  confirmLoginCode,
  resendSignupCode,
  signOutPhone,
  toPhoneAuthError,
  type PhoneAuthError,
} from '@/lib/auth-phone';
import {
  getCurrentUser,
  getIdToken,
  changePassword as authChangePassword,
  changeEmail as authChangeEmail,
  confirmEmailChange as authConfirmEmailChange,
  type CognitoUserAttributes,
  type AuthError,
} from '@/lib/auth';

interface AuthState {
  user: CognitoUserAttributes | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

export type PendingMode = 'login' | 'register';

export interface StartPhoneAuthOptions {
  consentAccepted: boolean;
  givenName?: string;
  familyName?: string;
}

export interface StartPhoneAuthResult {
  mode: PendingMode;
}

export interface ConfirmPhoneCodeResult {
  signedIn: boolean;
  /** Register confirm succeeded; a fresh login OTP is now pending. */
  needsLoginCode: boolean;
}

interface AuthContextValue extends AuthState {
  pendingPhone: string | null;
  pendingMode: PendingMode | null;
  startPhoneAuth: (phone: string, opts: StartPhoneAuthOptions) => Promise<StartPhoneAuthResult>;
  confirmPhoneCode: (code: string) => Promise<ConfirmPhoneCodeResult>;
  resendPhoneCode: () => Promise<void>;
  cancelPhoneAuth: () => void;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  getToken: () => Promise<string | null>;
  changePassword: (oldPassword: string, newPassword: string) => Promise<void>;
  changeEmail: (newEmail: string) => Promise<void>;
  confirmEmailChange: (code: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    user: null,
    isAuthenticated: false,
    isLoading: true,
  });
  const [pendingPhone, setPendingPhone] = useState<string | null>(null);
  const [pendingMode, setPendingMode] = useState<PendingMode | null>(null);

  const refreshUser = useCallback(async () => {
    try {
      const user = await getCurrentUser();
      setState({
        user,
        isAuthenticated: user !== null,
        isLoading: false,
      });
    } catch {
      setState({ user: null, isAuthenticated: false, isLoading: false });
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const cancelPhoneAuth = useCallback(() => {
    setPendingPhone(null);
    setPendingMode(null);
  }, []);

  const startPhoneAuth = useCallback(
    async (phone: string, opts: StartPhoneAuthOptions): Promise<StartPhoneAuthResult> => {
      const e164 = normalizePhone(phone);
      if (!e164) {
        throw toPhoneAuthError({
          name: 'InvalidParameterException',
          message: 'invalid phone',
        });
      }

      // 1) Try sign-in (existing number).
      try {
        const out = await signInPhone(e164);
        if (out.isSignedIn) {
          cancelPhoneAuth();
          await refreshUser();
        } else {
          setPendingPhone(e164);
          setPendingMode('login');
        }
        return { mode: 'login' };
      } catch (err) {
        const phoneErr = err as PhoneAuthError;
        if (phoneErr.code !== 'UserNotFound') throw phoneErr;

        // 2) Unknown number → allowlisted sign-up (consent required).
        if (!opts.consentAccepted) {
          throw toPhoneAuthError({ name: 'ConsentRequired', message: 'consent required' });
        }
        try {
          await signUpPhone({
            phone: e164,
            givenName: opts.givenName || undefined,
            familyName: opts.familyName || undefined,
          });
        } catch (signUpErr) {
          const signUpPhoneErr = signUpErr as PhoneAuthError;
          // Race: number confirmed between the failed sign-in and sign-up.
          if (signUpPhoneErr.code === 'NotAuthorized') {
            const retry = await signInPhone(e164);
            if (retry.isSignedIn) {
              cancelPhoneAuth();
              await refreshUser();
            } else {
              setPendingPhone(e164);
              setPendingMode('login');
            }
            return { mode: 'login' };
          }
          throw signUpPhoneErr;
        }
        setPendingPhone(e164);
        setPendingMode('register');
        return { mode: 'register' };
      }
    },
    [cancelPhoneAuth, refreshUser],
  );

  const confirmPhoneCode = useCallback(
    async (code: string): Promise<ConfirmPhoneCodeResult> => {
      if (!pendingPhone || !pendingMode) {
        throw toPhoneAuthError({ name: 'Unknown', message: 'La sesión venció. Vuelve a ingresar tu número.' });
      }
      const trimmed = code.trim();
      if (!/^\d{6}$/.test(trimmed)) {
        throw toPhoneAuthError({ name: 'CodeMismatchException', message: 'code mismatch' });
      }

      if (pendingMode === 'register') {
        await confirmPhone(pendingPhone, trimmed);
        // Registration confirmed → start the login OTP automatically.
        const out = await signInPhone(pendingPhone);
        if (out.isSignedIn) {
          cancelPhoneAuth();
          await refreshUser();
          return { signedIn: true, needsLoginCode: false };
        }
        setPendingMode('login');
        return { signedIn: false, needsLoginCode: true };
      }

      const out = await confirmLoginCode(trimmed);
      if (out.isSignedIn) {
        cancelPhoneAuth();
        await refreshUser();
        return { signedIn: true, needsLoginCode: false };
      }
      return { signedIn: false, needsLoginCode: false };
    },
    [pendingPhone, pendingMode, cancelPhoneAuth, refreshUser],
  );

  const resendPhoneCode = useCallback(async () => {
    if (!pendingPhone || !pendingMode) {
      throw toPhoneAuthError({ name: 'Unknown', message: 'La sesión venció. Vuelve a ingresar tu número.' });
    }
    if (pendingMode === 'register') {
      await resendSignupCode(pendingPhone);
      return;
    }
    const out = await signInPhone(pendingPhone);
    if (out.isSignedIn) {
      cancelPhoneAuth();
      await refreshUser();
    }
  }, [pendingPhone, pendingMode, cancelPhoneAuth, refreshUser]);

  const logout = useCallback(async () => {
    await signOutPhone();
    setState({ user: null, isAuthenticated: false, isLoading: false });
  }, []);

  const getToken = useCallback(async () => {
    return getIdToken();
  }, []);

  const handleChangePassword = useCallback(async (oldPassword: string, newPassword: string) => {
    await authChangePassword(oldPassword, newPassword);
  }, []);

  const handleChangeEmail = useCallback(async (newEmail: string) => {
    await authChangeEmail(newEmail);
  }, []);

  const handleConfirmEmailChange = useCallback(
    async (code: string) => {
      await authConfirmEmailChange(code);
      await refreshUser();
    },
    [refreshUser],
  );

  return (
    <AuthContext.Provider
      value={{
        ...state,
        pendingPhone,
        pendingMode,
        startPhoneAuth,
        confirmPhoneCode,
        resendPhoneCode,
        cancelPhoneAuth,
        logout,
        refreshUser,
        getToken,
        changePassword: handleChangePassword,
        changeEmail: handleChangeEmail,
        confirmEmailChange: handleConfirmEmailChange,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export type { AuthError, PhoneAuthError };
