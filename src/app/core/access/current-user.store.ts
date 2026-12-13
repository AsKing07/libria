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
  private readonly _restored = signal(false);
  /** false tant que la session n'a pas été restaurée au démarrage (évite d'afficher « Se connecter » à tort). */
  readonly restored = this._restored.asReadonly();

  markRestored(): void {
    this._restored.set(true);
  }

  set(profile: Profile | null): void {
    this._profile.set(profile);
  }
}
