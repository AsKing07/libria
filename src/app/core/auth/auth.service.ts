import { Injectable, inject } from '@angular/core';
import { CurrentUserStore } from '../access/current-user.store';
import type { Locale } from '../i18n/language.service';
import { SUPABASE } from '../supabase/supabase.client';
import {
  signInFailureOf,
  signUpFailureOf,
  type SignInFailure,
  type SignUpFailure,
} from './auth.errors';

export type SignUpResult =
  | { status: 'signed-in' }
  /** Le projet Supabase exige une confirmation par e-mail : le compte est créé, pas encore connecté. */
  | { status: 'confirm-email' }
  | { status: 'error'; reason: SignUpFailure };

export type SignInResult = { status: 'signed-in' } | { status: 'error'; reason: SignInFailure };

/**
 * Authentification Supabase. Seul endroit qui parle à supabase.auth.
 * Tient CurrentUserStore à jour : session restaurée au démarrage, connexion, déconnexion.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly client = inject(SUPABASE);
  private readonly store = inject(CurrentUserStore);
  private markRestored: () => void = () => undefined;

  /** Résolue quand la session a été restaurée au démarrage : les gardes de route l'attendent. */
  readonly restored = new Promise<void>((resolve) => (this.markRestored = resolve));

  /**
   * Appelé une fois au démarrage (app.config.ts), sans bloquer l'affichage :
   * charge Supabase, restaure la session et suit ses changements.
   */
  async init(): Promise<void> {
    try {
      const supabase = await this.client();
      supabase.auth.onAuthStateChange((_event, session) => {
        // Ne jamais attendre un appel Supabase dans ce callback (blocage du client) : on le décale.
        setTimeout(() => void this.loadProfile(session?.user.id ?? null), 0);
      });
      const { data } = await supabase.auth.getSession();
      await this.loadProfile(data.session?.user.id ?? null);
    } catch {
      // Sans réseau ni configuration, l'appli démarre en visiteur.
      this.store.set(null);
    } finally {
      this.store.markRestored();
      this.markRestored();
    }
  }

  async signUp(email: string, password: string, locale: Locale): Promise<SignUpResult> {
    try {
      const supabase = await this.client();
      const { data, error } = await supabase.auth.signUp({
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

  async signIn(email: string, password: string): Promise<SignInResult> {
    try {
      const supabase = await this.client();
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) return { status: 'error', reason: signInFailureOf(error) };
      await this.loadProfile(data.user.id);
      return { status: 'signed-in' };
    } catch {
      return { status: 'error', reason: 'network' };
    }
  }

  /** Vide la session, même hors connexion (la session locale est toujours effacée). */
  async signOut(): Promise<void> {
    try {
      const supabase = await this.client();
      try {
        await supabase.auth.signOut();
      } catch {
        await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
      }
    } finally {
      this.store.set(null);
    }
  }

  /** Charge le profil (créé automatiquement en base à l'inscription, rôle « user »). */
  private async loadProfile(userId: string | null): Promise<void> {
    if (userId === null) {
      this.store.set(null);
      return;
    }
    if (this.store.profile()?.id === userId) return;
    const supabase = await this.client();
    const { data } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
    if (data) this.store.set(data);
  }
}
