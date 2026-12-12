/** Raisons d'échec d'inscription, traduites dans l'interface (clé auth.errors.<raison>). */
export type SignUpFailure =
  'email-taken' | 'weak-password' | 'invalid-email' | 'rate-limit' | 'network' | 'unknown';

/** Forme minimale d'une erreur Supabase Auth (AuthError) : seuls ces champs servent ici. */
export interface AuthErrorLike {
  name?: string;
  code?: string;
  status?: number;
}

/** Traduit une erreur Supabase Auth en raison compréhensible par l'utilisateur. */
export function signUpFailureOf(error: AuthErrorLike): SignUpFailure {
  switch (error.code) {
    case 'user_already_exists':
    case 'email_exists':
      return 'email-taken';
    case 'weak_password':
      return 'weak-password';
    case 'email_address_invalid':
      return 'invalid-email';
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'rate-limit';
  }
  if (error.status === 429) return 'rate-limit';
  if (error.name === 'AuthRetryableFetchError' || error.status === 0) return 'network';
  return 'unknown';
}
