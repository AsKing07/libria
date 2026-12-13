import { describe, expect, it } from 'vitest';
import { signUpFailureOf } from './auth.errors';

describe('erreurs d’inscription', () => {
  it('reconnaît un e-mail déjà utilisé', () => {
    expect(signUpFailureOf({ code: 'user_already_exists', status: 422 })).toBe('email-taken');
    expect(signUpFailureOf({ code: 'email_exists', status: 422 })).toBe('email-taken');
  });

  it('reconnaît un mot de passe refusé et un e-mail invalide', () => {
    expect(signUpFailureOf({ code: 'weak_password' })).toBe('weak-password');
    expect(signUpFailureOf({ code: 'email_address_invalid' })).toBe('invalid-email');
  });

  it('reconnaît une limite de fréquence', () => {
    expect(signUpFailureOf({ code: 'over_email_send_rate_limit' })).toBe('rate-limit');
    expect(signUpFailureOf({ status: 429 })).toBe('rate-limit');
  });

  it('reconnaît une coupure réseau', () => {
    expect(signUpFailureOf({ name: 'AuthRetryableFetchError', status: 0 })).toBe('network');
  });

  it('tombe sur « unknown » sinon', () => {
    expect(signUpFailureOf({ code: 'unexpected_failure', status: 500 })).toBe('unknown');
  });
});
