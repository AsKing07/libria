import { Injectable, computed, effect, inject, linkedSignal, untracked } from '@angular/core';
import { CurrentUserStore } from '../../core/access/current-user.store';
import { OnlineService } from '../../core/network/online.service';
import { SUPABASE, type LibriaSupabase } from '../../core/supabase/supabase.client';
import type { Tables } from '../../core/supabase/database.types';
import { normalizeOpenLibraryId } from '../catalogue/book-detail/book-detail.service';

export interface FavoriteBook {
  source: string;
  sourceId: string;
  title: string;
  authors: readonly string[];
  coverUrl: string | null;
  publishedYear?: number | null;
  year?: number | null;
  description?: string | null;
  subjects?: readonly string[];
}

export interface SavedBook extends FavoriteBook {
  id: string;
}

function fromRow(row: Tables<'books'>): SavedBook {
  return {
    id: row.id,
    source: row.source,
    sourceId: row.source_id,
    title: row.title,
    authors: row.authors,
    coverUrl: row.cover_url,
    year: row.published_year,
    description: row.description,
    subjects: row.subjects,
  };
}

export function workId(book: Pick<FavoriteBook, 'source' | 'sourceId'>): string | null {
  return book.source === 'openlibrary' ? normalizeOpenLibraryId(book.sourceId) : null;
}

@Injectable({
  providedIn: 'root',
})
export class FavoritesService {
  private readonly user = inject(CurrentUserStore);
  private readonly client = inject(SUPABASE);
  readonly network = inject(OnlineService);
  readonly restored = this.user.restored;
  readonly loggedIn = this.user.isLoggedIn;

  private getCurrentUserId(): string | null {
    return this.user.profile()?.id ?? null;
  }

  // Changer de compte invalide aussi les requêtes encore en vol.
  private readonly session = computed(() => ({
    id: this.restored() ? this.getCurrentUserId() : null,
  }));
  private readonly state = linkedSignal(() => ({
    books: [] as SavedBook[],
    loading: !!this.session().id,
    failed: false,
    pending: null as string | null,
  }));
  readonly books = computed(() => this.state().books as readonly SavedBook[]);
  readonly loading = computed(() => this.state().loading);
  readonly failed = computed(() => this.state().failed);
  readonly pending = computed(() => this.state().pending);

  constructor() {
    effect(() => {
      const session = this.session();
      if (session.id && this.network.online()) untracked(() => void this.reload());
    });
  }

  isFavorite(book: FavoriteBook): boolean {
    return this.find(book) !== undefined;
  }

  private find(book: FavoriteBook): SavedBook | undefined {
    const id = workId(book);
    return this.books().find((item) => item.source === book.source && item.sourceId === id);
  }

  async reload(): Promise<void> {
    const session = this.session();
    if (!session.id || !this.network.online() || this.pending()) return;
    this.state.update((s) => ({ ...s, loading: true, failed: false }));
    const current = this.state();
    try {
      const db = await this.client();
      const books: SavedBook[] = [];
      const size = 200;
      for (let offset = 0; ; offset += size) {
        if (current !== this.state()) return;
        const { data, error } = await db
          .from('favorites')
          .select('books(*)')
          .eq('user_id', session.id)
          .order('created_at', { ascending: false })
          .order('book_id')
          .range(offset, offset + size - 1);
        if (error) throw error;
        for (const row of data) books.push(fromRow(row.books));
        if (data.length < size) break;
      }
      if (current === this.state()) this.state.set({ ...current, books, loading: false });
    } catch {
      if (current === this.state()) this.state.set({ ...current, loading: false, failed: true });
    }
  }

  private async resolveBook(db: LibriaSupabase, book: FavoriteBook, sourceId: string) {
    const lookup = () =>
      db
        .from('books')
        .select('*')
        .eq('source', book.source)
        .eq('source_id', sourceId)
        .maybeSingle();
    const existing = await lookup();
    if (existing.error) throw existing.error;
    if (existing.data) return fromRow(existing.data);
    const inserted = await db
      .from('books')
      .insert({
        source: book.source,
        source_id: sourceId,
        title: book.title,
        authors: [...book.authors],
        cover_url: book.coverUrl,
        published_year: book.publishedYear ?? book.year ?? null,
        description: book.description ?? null,
        subjects: [...(book.subjects ?? [])],
      })
      .select('*')
      .single();
    // Un autre lecteur a pu enregistrer le même livre entre lecture et insertion.
    if (inserted.error?.code === '23505') {
      const retry = await lookup();
      if (retry.data) return fromRow(retry.data);
    }
    if (inserted.error) throw inserted.error;
    return fromRow(inserted.data);
  }

  async toggle(book: FavoriteBook): Promise<boolean> {
    const session = this.session();
    const sourceId = workId(book);
    if (
      !session.id ||
      !sourceId ||
      !this.network.online() ||
      this.pending() ||
      this.failed() ||
      this.loading()
    )
      return false;
    const saved = this.find(book);
    this.state.update((s) => ({ ...s, pending: sourceId }));
    try {
      const db = await this.client();
      if (session !== this.session()) return false;
      const target = saved ?? (await this.resolveBook(db, book, sourceId));
      if (session !== this.session()) return false;
      if (saved) {
        const { error } = await db
          .from('favorites')
          .delete()
          .eq('user_id', session.id)
          .eq('book_id', saved.id);
        if (error) throw error;
      } else {
        const { error } = await db
          .from('favorites')
          .insert({ user_id: session.id, book_id: target.id });
        if (error && error.code !== '23505') throw error;
      }
      if (session !== this.session()) return false;
      this.state.update((s) => ({
        ...s,
        books: saved ? s.books.filter((item) => item.id !== saved.id) : [target, ...s.books],
      }));
      return true;
    } catch {
      return false;
    } finally {
      if (session === this.session()) this.state.update((s) => ({ ...s, pending: null }));
    }
  }
}
