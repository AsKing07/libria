import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { CurrentUserStore } from '../access/current-user.store';
import { SUPABASE } from '../supabase/supabase.client';
import { AuthService } from './auth.service';

const profile = { id: 'u1', username: 'lina', role: 'user', plan: 'free', locale: 'fr' };

/** Faux client Supabase : signUp renvoie la réponse donnée, le profil est toujours trouvé. */
function fakeSupabase(signUpResponse: unknown) {
  return {
    auth: { signUp: () => Promise.resolve(signUpResponse) },
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: profile }) }) }),
    }),
  };
}

function setup(signUpResponse: unknown): AuthService {
  TestBed.configureTestingModule({
    providers: [{ provide: SUPABASE, useValue: fakeSupabase(signUpResponse) }],
  });
  return TestBed.inject(AuthService);
}

describe('inscription', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('connecte l’utilisateur et charge son profil quand Supabase renvoie une session', async () => {
    const auth = setup({
      data: { user: { id: 'u1', identities: [{}] }, session: { user: { id: 'u1' } } },
      error: null,
    });
    expect(await auth.signUp('lina@exemple.fr', 'motdepasse1', 'fr')).toEqual({
      status: 'signed-in',
    });
    expect(TestBed.inject(CurrentUserStore).profile()?.username).toBe('lina');
  });

  it('demande de confirmer l’e-mail quand Supabase ne renvoie pas de session', async () => {
    const auth = setup({
      data: { user: { id: 'u1', identities: [{}] }, session: null },
      error: null,
    });
    expect(await auth.signUp('lina@exemple.fr', 'motdepasse1', 'fr')).toEqual({
      status: 'confirm-email',
    });
  });

  it('signale un e-mail déjà utilisé (utilisateur sans identité)', async () => {
    const auth = setup({
      data: { user: { id: 'u1', identities: [] }, session: null },
      error: null,
    });
    expect(await auth.signUp('lina@exemple.fr', 'motdepasse1', 'fr')).toEqual({
      status: 'error',
      reason: 'email-taken',
    });
  });

  it('signale un e-mail déjà utilisé (erreur Supabase)', async () => {
    const auth = setup({
      data: { user: null, session: null },
      error: { code: 'user_already_exists', status: 422 },
    });
    expect(await auth.signUp('lina@exemple.fr', 'motdepasse1', 'fr')).toEqual({
      status: 'error',
      reason: 'email-taken',
    });
    expect(TestBed.inject(CurrentUserStore).isLoggedIn()).toBe(false);
  });
});
