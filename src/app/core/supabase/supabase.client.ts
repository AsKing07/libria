import { InjectionToken } from '@angular/core';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../../environments/environment';
import type { Database } from './database.types';

export type LibriaSupabase = SupabaseClient<Database>;

// Sans .env, l'application démarre quand même (les appels Supabase échoueront proprement).
const url = environment.supabaseUrl === '' ? 'http://localhost:54321' : environment.supabaseUrl;
const anonKey = environment.supabaseAnonKey === '' ? 'cle-manquante' : environment.supabaseAnonKey;

/** Client Supabase unique de l'application : inject(SUPABASE). */
export const SUPABASE = new InjectionToken<LibriaSupabase>('SUPABASE', {
  providedIn: 'root',
  factory: () => createClient<Database>(url, anonKey),
});
