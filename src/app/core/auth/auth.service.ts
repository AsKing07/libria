import { Injectable, inject } from '@angular/core';
import { CurrentUserStore } from '../access/current-user.store';
import type { Locale } from '../i18n/language.service';
import { SUPABASE } from '../supabase/supabase.client';
import { signUpFailureOf, type SignUpFailure } from './auth.errors';

export type SignUpResult =
  | { status: 'signed-in' }
  /** Le projet Supabase exige une confirmation par e-mail : le compte est créé, pas encore connecté. */
  | { status: 'confirm-email' }
  | { status: 'error'; reason: SignUpFailure };

/**
 * Authentification Supabase. Seul endroit qui parle à supabase.auth.
 * Tient CurrentUserStore à jour : session restaurée au démarrage, connexion, déconnexion.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly supabase = inject(SUPABASE);
  private readonly store = inject(CurrentUserStore);

  /** Appelé une fois au démarrage (app.config.ts) : restaure la session et suit ses changements. */
  async init(): Promise<void> {
    this.supabase.auth.onAuthStateChange((_event, session) => {
      // Ne jamais attendre un appel Supabase dans ce callback (blocage du client) : on le décale.
      setTimeout(() => void this.loadProfile(session?.user.id ?? null), 0);
    });
    try {
      const { data } = await this.supabase.auth.getSession();
      await this.loadProfile(data.session?.user.id ?? null);
    } catch {
      // Sans réseau ni configuration, l'appli démarre en visiteur.
      this.store.set(null);
    }
  }

  async signUp(email: string, password: string, locale: Locale): Promise<SignUpResult> {
    try {
      const { data, error } = await this.supabase.auth.signUp({
        email,
        password,
        options: { data: { locale }, emailRedirectTo: window.location.origin },
      });
      if (error) return { status: 'error', reason: signUpFailureOf(error) };
      // Avec la confirmation par e-mail, Supabase ne renvoie pas d'erreur pour un e-mail déjà pris,
      // mais un utilisateur sans identité : c'est le signe d'un compte existant.
      if (data.user && data.user.identities?.length === 0)
        return { status: 'error', reason: 'email-taken' };
      if (!data.session) return { status: 'confirm-email' };
      await this.loadProfile(data.session.user.id);
      return { status: 'signed-in' };
    } catch {
      return { status: 'error', reason: 'network' };
    }
  }

  /** Charge le profil (créé automatiquement en base à l'inscription, rôle « user »). */
  private async loadProfile(userId: string | null): Promise<void> {
    if (userId === null) {
      this.store.set(null);
      return;
    }
    if (this.store.profile()?.id === userId) return;
    const { data } = await this.supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();
    if (data) this.store.set(data);
  }
}
