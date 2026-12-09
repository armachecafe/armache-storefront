'use client';

import { PhoneLoginForm } from './phone-login-form';

interface RegisterFormProps {
  onSuccess?: () => void;
}

/**
 * @deprecated Phone-only registration (D1). Kept as a thin wrapper so
 * existing imports keep working; renders the passwordless phone flow.
 */
export function RegisterForm({ onSuccess }: RegisterFormProps) {
  return <PhoneLoginForm onSuccess={onSuccess} />;
}
