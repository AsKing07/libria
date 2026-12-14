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

/** Raisons d'échec de connexion (clé auth.errors.<raison>). */
export type SignInFailure =
  'invalid-credentials' | 'email-not-confirmed' | 'rate-limit' | 'network' | 'unknown';

/** Traduit une erreur Supabase Auth de connexion. Ne dit jamais si c'est l'e-mail ou le mot de passe qui est faux. */
export function signInFailureOf(error: AuthErrorLike): SignInFailure {
  switch (error.code) {
    case 'invalid_credentials':
      return 'invalid-credentials';
    case 'email_not_confirmed':
      return 'email-not-confirmed';
    case 'over_request_rate_limit':
      return 'rate-limit';
  }
  if (error.status === 429) return 'rate-limit';
  if (error.name === 'AuthRetryableFetchError' || error.status === 0) return 'network';
  if (error.status === 400) return 'invalid-credentials';
  return 'unknown';
}

/**
 * Adresse de retour après connexion (?retour=…), acceptée seulement si elle reste dans Libria :
 * un chemin interne, jamais « //autre-site », « /\autre-site » ni une URL complète.
 */
export function safeReturnUrl(value: string | null | undefined): string {
  return value && value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\')
    ? value
    : '/';
}
