import { Injectable, computed, signal } from '@angular/core';
import type { Tables } from '../supabase/database.types';

export type Profile = Tables<'profiles'>;

/**
 * Utilisateur connecté. Rempli par le service d'authentification (LIB-14 / LIB-15).
 * null = visiteur non connecté.
 */
@Injectable({ providedIn: 'root' })
export class CurrentUserStore {
  private readonly _profile = signal<Profile | null>(null);
  readonly profile = this._profile.asReadonly();
  readonly isLoggedIn = computed(() => this._profile() !== null);

  set(profile: Profile | null): void {
    this._profile.set(profile);
  }
}
