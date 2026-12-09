'use client';

import { PhoneLoginForm } from './phone-login-form';

interface LoginFormProps {
  onSuccess?: () => void;
  onNeedConfirmation?: (email: string) => void;
}

/**
 * @deprecated Phone-only login (D1). Kept as a thin wrapper so existing
 * imports keep working; renders the passwordless phone flow.
 */
export function LoginForm({ onSuccess }: LoginFormProps) {
  return <PhoneLoginForm onSuccess={onSuccess} />;
}
