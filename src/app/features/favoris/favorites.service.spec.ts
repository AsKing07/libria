import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CurrentUserStore } from '../../core/access/current-user.store';
import { OnlineService } from '../../core/network/online.service';
import { SUPABASE } from '../../core/supabase/supabase.client';
import { FavoritesService, workId } from './favorites.service';

const book = {
  source: 'openlibrary',
  sourceId: 'OL1W',
  title: 'Emma',
  authors: ['Jane Austen'],
  coverUrl: null,
};
const row = {
  id: 'b1',
  source: 'openlibrary',
  source_id: 'OL1W',
  title: 'Emma',
  authors: ['Jane Austen'],
  cover_url: null,
  subjects: [],
  description: null,
  published_year: 1815,
};
const profile = {
  id: 'u1',
  username: 'lina',
  display_name: null,
  avatar_url: null,
  bio: null,
  created_at: '',
  locale: 'fr',
  plan: 'free',
  role: 'user',
};

function setup(saved = false, guest = false) {
  const online = signal(true);
  const filters = vi.fn();
  const result = () => ({ data: saved ? [{ books: row }] : [], error: null });
  const read = vi.fn((): Promise<unknown> => Promise.resolve(result()));
  const lookup = vi.fn((): Promise<unknown> => Promise.resolve({ data: row, error: null }));
  const insertBook = vi.fn(() => ({
    select: () => ({ single: (): Promise<unknown> => Promise.resolve({ data: row, error: null }) }),
  }));
  const insert = vi.fn((): Promise<unknown> => Promise.resolve({ error: null }));
  const remove = vi.fn(() => ({
    eq: (column: string, value: string) => {
      filters(column, value);
      return {
        eq: (key: string, id: string) => {
          filters(key, id);
          return Promise.resolve({ error: null });
        },
      };
    },
  }));
  const query = {
    eq(column: string, value: string) {
      filters(column, value);
      return this;
    },
    order() {
      return this;
    },
    range: read,
    maybeSingle: lookup,
  };
  const from = vi.fn((table: string) =>
    table === 'books'
      ? { select: () => query, insert: insertBook }
      : { select: () => query, insert, delete: remove },
  );
  TestBed.configureTestingModule({
    providers: [
      { provide: SUPABASE, useValue: () => Promise.resolve({ from }) },
      { provide: OnlineService, useValue: { online } },
    ],
  });
  const user = TestBed.inject(CurrentUserStore);
  if (!guest) user.set(profile);
  user.markRestored();
  const service = TestBed.inject(FavoritesService);
  TestBed.tick();
  return { service, user, online, from, read, lookup, insertBook, insert, remove, filters };
}

describe('Favoris (LIB-27)', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('refuse une édition et un identifiant provisoire du catalogue', () => {
    expect(workId({ ...book, sourceId: 'OL1M' })).toBeNull();
    expect(workId({ ...book, sourceId: 'fallback-1' })).toBeNull();
    expect(workId({ ...book, sourceId: '/works/OL1W' })).toBe('OL1W');
  });
  it('ne lit et ne modifie aucun favori pour un visiteur', async () => {
    const { service, from } = setup(false, true);
    expect(await service.toggle(book)).toBe(false);
    expect(from).not.toHaveBeenCalled();
  });
  it('charge uniquement la liste du lecteur et accepte une liste vide', async () => {
    const { service, filters } = setup();
    await service.reload();
    expect(filters).toHaveBeenCalledWith('user_id', 'u1');
    expect(service.books()).toEqual([]);
    expect(service.failed()).toBe(false);
  });
  it('réutilise le livre et associe son UUID au lecteur', async () => {
    const { service, insertBook, insert, filters } = setup();
    await service.reload();
    expect(await service.toggle(book)).toBe(true);
    expect(filters).toHaveBeenCalledWith('source_id', 'OL1W');
    expect(insertBook).not.toHaveBeenCalled();
    expect(insert).toHaveBeenCalledWith({ user_id: 'u1', book_id: 'b1' });
    expect(service.isFavorite(book)).toBe(true);
  });
  it('enregistre un livre absent au premier ajout', async () => {
    const { service, insertBook, lookup } = setup();
    await service.reload();
    lookup.mockResolvedValueOnce({ data: null, error: null });
    expect(await service.toggle(book)).toBe(true);
    expect(insertBook).toHaveBeenCalledWith(
      expect.objectContaining({ source_id: 'OL1W', title: 'Emma' }),
    );
  });
  it('retire uniquement le lien du lecteur avec ce livre', async () => {
    const { service, filters, remove, from } = setup(true);
    await service.reload();
    expect(service.isFavorite(book)).toBe(true);
    filters.mockClear();
    expect(await service.toggle(book)).toBe(true);
    expect(from).not.toHaveBeenCalledWith('books');
    expect(remove).toHaveBeenCalledOnce();
    expect(filters.mock.calls).toEqual([
      ['user_id', 'u1'],
      ['book_id', 'b1'],
    ]);
    expect(service.books()).toEqual([]);
  });
  it('ignore le deuxième clic et accepte un favori déjà créé ailleurs', async () => {
    const { service, insert } = setup();
    await service.reload();
    insert.mockResolvedValueOnce({ error: { code: '23505' } });
    const first = service.toggle(book);
    expect(await service.toggle(book)).toBe(false);
    expect(await first).toBe(true);
    expect(insert).toHaveBeenCalledOnce();
    expect(service.books()).toHaveLength(1);
  });
  it('ne confirme pas un ajout refusé par Supabase', async () => {
    const { service, insert } = setup();
    await service.reload();
    insert.mockResolvedValueOnce({ error: { code: '42501' } });
    expect(await service.toggle(book)).toBe(false);
    expect(service.isFavorite(book)).toBe(false);
    expect(service.pending()).toBeNull();
  });
  it('distingue une erreur de chargement d’une liste vide et permet de réessayer', async () => {
    const { service, read } = setup();
    await service.reload();
    read.mockRejectedValueOnce(new Error('network'));
    await service.reload();
    expect(service.failed()).toBe(true);
    await service.reload();
    expect(service.failed()).toBe(false);
  });
  it('ne modifie rien hors ligne', async () => {
    const { service, online, insert } = setup();
    await service.reload();
    online.set(false);
    expect(await service.toggle(book)).toBe(false);
    expect(insert).not.toHaveBeenCalled();
  });
  it('efface immédiatement les données à la déconnexion', async () => {
    const { service, user } = setup(true);
    await service.reload();
    expect(service.books()).toHaveLength(1);
    user.set(null);
    expect(service.books()).toEqual([]);
  });
  it('annule une opération lancée avant un changement de compte', async () => {
    const { service, user, insert } = setup();
    await service.reload();
    const saving = service.toggle(book);
    user.set({ ...profile, id: 'u2' });
    expect(await saving).toBe(false);
    expect(insert).not.toHaveBeenCalled();
    expect(service.books()).toEqual([]);
  });

  it('associe le même livre aux deux lecteurs sans réutiliser le premier profil', async () => {
    const { user, service, insert } = setup();
    await service.reload();
    expect(await service.toggle(book)).toBe(true);
    user.set({ ...profile, id: 'u2' });
    TestBed.tick();
    await service.reload();
    expect(service.isFavorite(book)).toBe(false);
    expect(await service.toggle(book)).toBe(true);
    expect(insert.mock.calls).toEqual([
      [{ user_id: 'u1', book_id: 'b1' }],
      [{ user_id: 'u2', book_id: 'b1' }],
    ]);
  });
  it('retrouve le livre créé entre-temps par un autre lecteur', async () => {
    const { service, lookup, insertBook, insert } = setup();
    await service.reload();
    lookup.mockResolvedValueOnce({ data: null, error: null });
    insertBook.mockReturnValueOnce({
      select: () => ({ single: () => Promise.resolve({ data: null, error: { code: '23505' } }) }),
    });
    expect(await service.toggle(book)).toBe(true);
    expect(lookup).toHaveBeenCalledTimes(2);
    expect(insert).toHaveBeenCalledWith({ user_id: 'u1', book_id: 'b1' });
  });
});
