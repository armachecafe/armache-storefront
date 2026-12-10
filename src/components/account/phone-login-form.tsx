'use client';

import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/contexts/auth-context';
import {
  maskPhoneNumber,
  normalizePhone,
  RESEND_COOLDOWN_SECONDS,
  WHATSAPP_SENDER,
  type PhoneAuthError,
} from '@/lib/auth-phone';

interface PhoneLoginFormProps {
  onSuccess?: () => void;
}

type Screen = 'phone' | 'code';

function formatCountdown(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/**
 * Passwordless phone login: phone screen → código (6 registro / 8 login).
 * The OTP arrives by WhatsApp (never SMS); copy says so explicitly.
 */
export function PhoneLoginForm({ onSuccess }: PhoneLoginFormProps) {
  const {
    startPhoneAuth,
    confirmPhoneCode,
    resendPhoneCode,
    cancelPhoneAuth,
    pendingPhone,
    pendingMode,
  } = useAuth();
  // Cognito emite 6 dígitos al registrar y 8 al iniciar sesión (verificado
  // contra prod): la cantidad de casillas sigue al modo pendiente.
  const boxCount = pendingMode === 'login' ? 8 : 6;

  const [screen, setScreen] = useState<Screen>('phone');
  const [phone, setPhone] = useState('');
  const [consent, setConsent] = useState(false);
  const [digits, setDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [needsLoginCode, setNeedsLoginCode] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  useEffect(() => {
    setDigits(Array(boxCount).fill(''));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boxCount]);

  useEffect(() => {
    if (screen === 'code') digitRefs.current[0]?.focus();
  }, [screen]);

  function startCooldown() {
    setCooldown(RESEND_COOLDOWN_SECONDS);
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setCooldown((prev) => {
        if (prev <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }

  async function handlePhoneSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!normalizePhone(phone)) {
      setError('Ingresa tu número de 9 dígitos (ej. 999 999 999).');
      return;
    }
    if (!consent) {
      setError('Para crear tu cuenta debes aceptar la Política de Privacidad.');
      return;
    }

    setLoading(true);
    try {
      // Solo validación de OTP: nombre y contacto se completan en el checkout.
      await startPhoneAuth(phone, { consentAccepted: consent });
      setNeedsLoginCode(false);
      setScreen('code');
      startCooldown();
    } catch (err) {
      const phoneErr = err as PhoneAuthError;
      setError(phoneErr.message || 'Ocurrió un error. Intenta de nuevo.');
    } finally {
      setLoading(false);
    }
  }

  const digitRefs = useRef<Array<HTMLInputElement | null>>([]);

  function handleDigitChange(index: number, value: string) {
    const digit = value.replace(/\D/g, '').slice(-1);
    setDigits((prev) => {
      const next = [...prev];
      next[index] = digit;
      return next;
    });
    if (digit && index < boxCount - 1) digitRefs.current[index + 1]?.focus();
  }

  function handleDigitKeyDown(index: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      digitRefs.current[index - 1]?.focus();
    }
  }

  function handleDigitPaste(e: React.ClipboardEvent<HTMLInputElement>) {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, boxCount);
    if (pasted.length === 0) return;
    e.preventDefault();
    setDigits(Array.from({ length: boxCount }, (_, i) => pasted[i] ?? ''));
    digitRefs.current[Math.min(pasted.length, boxCount - 1)]?.focus();
  }

  async function handleCodeSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const code = digits.join('');
    if (code.length !== boxCount || !/^\d+$/.test(code)) {
      setError(`El código tiene ${boxCount} dígitos. Revisa tu WhatsApp e intenta de nuevo.`);
      return;
    }

    setLoading(true);
    try {
      const result = await confirmPhoneCode(code);
      if (result.signedIn) {
        onSuccess?.();
      } else if (result.needsLoginCode) {
        // Register confirmed → fresh login OTP pending (8 dígitos).
        // El modo pasa a 'login' y el efecto re-dimensiona las casillas.
        setNeedsLoginCode(true);
        startCooldown();
      }
    } catch (err) {
      const phoneErr = err as PhoneAuthError;
      setError(phoneErr.message || 'Ocurrió un error. Intenta de nuevo.');
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    if (cooldown > 0) return;
    setError(null);
    try {
      await resendPhoneCode();
      startCooldown();
    } catch (err) {
      const phoneErr = err as PhoneAuthError;
      setError(phoneErr.message || 'No pudimos reenviar el código. Intenta de nuevo.');
    }
  }

  function handleBack() {
    cancelPhoneAuth();
    setScreen('phone');
    setDigits(Array(6).fill(''));
    setError(null);
    setNeedsLoginCode(false);
    if (timerRef.current) clearInterval(timerRef.current);
    setCooldown(0);
  }

  if (screen === 'code') {
    return (
      <form onSubmit={handleCodeSubmit} className="space-y-4" data-testid="phone-code-form">
        <div className="text-center mb-4">
          <div className="w-12 h-12 bg-brand-light rounded-full flex items-center justify-center mx-auto mb-3">
            <span className="text-brand-primary text-xl">💬</span>
          </div>
          <h3 className="font-semibold text-gray-900">Revisa tu WhatsApp</h3>
          <p className="text-sm text-gray-600 mt-1" data-testid="phone-whatsapp-copy">
            Te enviamos un código de {boxCount} dígitos por WhatsApp del {WHATSAPP_SENDER} al{' '}
            <strong>{maskPhoneNumber(pendingPhone ?? normalizePhone(phone) ?? phone)}</strong>.
            {needsLoginCode && ' Ingresa este segundo código para entrar.'}
          </p>
        </div>

        <div>
          <span id="phone-code-label" className="block text-sm font-medium text-gray-700 mb-1">
            Código de {boxCount} dígitos
          </span>
          <div className="flex gap-2 justify-center" role="group" aria-labelledby="phone-code-label">
            {digits.map((digit, index) => (
              <input
                key={index}
                ref={(el) => {
                  digitRefs.current[index] = el;
                }}
                type="text"
                inputMode="numeric"
                autoComplete={index === 0 ? 'one-time-code' : 'off'}
                aria-label={`Dígito ${index + 1}`}
                value={digit}
                onChange={(e) => handleDigitChange(index, e.target.value)}
                onKeyDown={(e) => handleDigitKeyDown(index, e)}
                onPaste={handleDigitPaste}
                className="w-11 h-12 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50 focus:border-brand-primary text-center text-xl font-bold"
                maxLength={1}
                required={index === 0}
                data-testid={`phone-code-digit-${index}`}
              />
            ))}
          </div>
        </div>

        {error && (
          <div
            className="text-sm text-red-600 bg-red-50 p-3 rounded-lg"
            role="alert"
            data-testid="phone-code-error"
          >
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full py-2.5 px-4 bg-brand-primary text-white font-medium rounded-lg hover:bg-brand-secondary transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          data-testid="phone-code-submit"
        >
          {loading ? 'Verificando...' : 'Entrar'}
        </button>

        <p className="text-center text-sm text-gray-500">
          ¿No te llegó?{' '}
          <button
            type="button"
            onClick={handleResend}
            disabled={cooldown > 0}
            className="text-brand-primary hover:underline disabled:text-gray-400 disabled:no-underline disabled:cursor-not-allowed"
            data-testid="phone-resend-button"
          >
            {cooldown > 0 ? `Reenviar en ${formatCountdown(cooldown)}` : 'Reenviar código'}
          </button>
        </p>

        <p className="text-center text-sm">
          <button
            type="button"
            onClick={handleBack}
            className="text-gray-500 hover:underline"
            data-testid="phone-back-button"
          >
            Usar otro número
          </button>
        </p>
      </form>
    );
  }

  return (
    <form onSubmit={handlePhoneSubmit} className="space-y-4" data-testid="phone-login-form">
      <div className="text-center mb-2">
        <p className="text-sm text-gray-600" data-testid="phone-whatsapp-copy">
          Entra con tu celular. Te llega un código por WhatsApp del {WHATSAPP_SENDER}, sin
          contraseñas.
        </p>
      </div>


      <div>
        <label htmlFor="phone-number" className="block text-sm font-medium text-gray-700 mb-1">
          Celular
        </label>
        <div className="flex gap-2">
          <span className="inline-flex items-center px-3 py-2 border border-gray-200 bg-gray-50 rounded-lg text-sm text-gray-600 select-none">
            +51
          </span>
          <input
            id="phone-number"
            type="tel"
            autoComplete="tel"
            inputMode="numeric"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-primary/50 focus:border-brand-primary"
            placeholder="999 999 999"
            required
            data-testid="phone-input"
          />
        </div>
      </div>

      {/* Consent Ley 29733 */}
      <div className="flex items-start gap-3">
        <input
          id="phone-consent"
          type="checkbox"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          className="mt-1 h-4 w-4 rounded border-gray-300 text-brand-primary focus:ring-brand-primary"
          data-testid="phone-consent-checkbox"
        />
        <label htmlFor="phone-consent" className="text-sm text-gray-600">
          Acepto la{' '}
          <a
            href="/politica-privacidad"
            className="text-brand-primary hover:underline"
            target="_blank"
            rel="noopener noreferrer"
          >
            Política de Privacidad
          </a>{' '}
          y autorizo el tratamiento de mis datos personales conforme a la Ley 29733 de Protección
          de Datos Personales.
        </label>
      </div>

      {error && (
        <div
          className="text-sm text-red-600 bg-red-50 p-3 rounded-lg"
          role="alert"
          data-testid="phone-error"
        >
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={loading || !consent}
        className="w-full py-2.5 px-4 bg-brand-primary text-white font-medium rounded-lg hover:bg-brand-secondary transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        data-testid="phone-submit-button"
      >
        {loading ? 'Enviando código...' : 'Enviar código por WhatsApp →'}
      </button>
    </form>
  );
}
