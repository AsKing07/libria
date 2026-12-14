import { InjectionToken } from '@angular/core';
import type { SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../../environments/environment';
import type { Database } from './database.types';

export type LibriaSupabase = SupabaseClient<Database>;

// Sans .env, l'application démarre quand même (les appels Supabase échoueront proprement).
const url = environment.supabaseUrl === '' ? 'http://localhost:54321' : environment.supabaseUrl;
const anonKey = environment.supabaseAnonKey === '' ? 'cle-manquante' : environment.supabaseAnonKey;

/**
 * Client Supabase unique, chargé à la demande : supabase-js (environ 200 kB) n'alourdit pas le premier affichage.
 *   const supabase = await inject(SUPABASE)();
 * Le premier appel télécharge la bibliothèque, les suivants réutilisent le même client.
 * N'importez jamais '@supabase/supabase-js' autrement qu'en `import type` ailleurs dans l'appli.
 */
export const SUPABASE = new InjectionToken<() => Promise<LibriaSupabase>>('SUPABASE', {
  providedIn: 'root',
  factory: () => {
    let client: Promise<LibriaSupabase> | undefined;
    return () =>
      (client ??= import('@supabase/supabase-js').then(({ createClient }) =>
        createClient<Database>(url, anonKey),
      ));
  },
});
