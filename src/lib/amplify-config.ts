'use client';

import { Amplify } from 'aws-amplify';

const USER_POOL_ID = process.env['NEXT_PUBLIC_COGNITO_USER_POOL_ID'] ?? 'us-east-1_lDZxt4o0Z';
const CLIENT_ID = process.env['NEXT_PUBLIC_COGNITO_CLIENT_ID'] ?? '6dmfb33732hso00uis2skuhm0b';

Amplify.configure({
  Auth: {
    Cognito: {
      userPoolId: USER_POOL_ID,
      userPoolClientId: CLIENT_ID,
      signUpVerificationMethod: 'code',
      loginWith: {
        phone: true,
      },
    },
  },
});

export default function configureAmplify() {
  // This function is a no-op. Importing this module is enough to configure Amplify.
  // It exists to make the side-effect explicit.
}
