import { generatedEnv } from './environment.generated';

export const environment = {
  supabaseUrl: generatedEnv.supabaseUrl,
  supabaseAnonKey: generatedEnv.supabaseAnonKey,
  defaultLocale: 'fr',
  locales: ['fr', 'en'],
} as const;
