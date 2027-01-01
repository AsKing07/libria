import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';
import type { BookDetail } from '../../catalogue/book-detail/book-detail.model';
import { BookDetailService } from '../../catalogue/book-detail/book-detail.service';
import { shardName, titleKey } from './gutenberg-key';
import { chooseTexts, rowsOf, type GutenbergText } from './gutenberg-texts';

export type ReadableBook = Pick<
  BookDetail,
  'sourceId' | 'title' | 'authors' | 'authorAliases' | 'gutenbergIds'
>;

export interface ReadableTexts {
  /** Langue des textes trouvés : celle de l'interface, sinon une autre langue de l'application. */
  locale: string;
  texts: readonly GutenbergText[];
}

/**
 * Trouve le texte intégral d'un livre dans le catalogue Project Gutenberg. L'index est un fichier
 * statique de l'application (npm run index:gutenberg) : aucun appel à Gutenberg avant l'ouverture.
 */
@Injectable({ providedIn: 'root' })
export class GutenbergService {
  private readonly http = inject(HttpClient);
  private readonly books = inject(BookDetailService);
  private readonly shards = new Map<string, Promise<unknown>>();

  /** null : pas de texte libre de droits connu, ou index inaccessible. */
  async find(book: ReadableBook, locale: string): Promise<ReadableTexts | null> {
    const others = environment.locales.filter((other) => other !== locale);
    for (const lang of [locale, ...others]) {
      const texts = await this.findIn(book, lang);
      if (texts.length) return { locale: lang, texts };
    }
    return null;
  }

  private async findIn(book: ReadableBook, lang: string): Promise<readonly GutenbergText[]> {
    const texts = await this.search(book, book.title, lang);
    if (texts.length) return texts;
    // Le titre de l'œuvre est souvent dans une autre langue que celui de l'édition.
    const edition = await this.books.localizedEdition(book.sourceId, lang);
    return edition?.title ? this.search(book, edition.title, lang) : [];
  }

  private async search(
    book: ReadableBook,
    title: string,
    lang: string,
  ): Promise<readonly GutenbergText[]> {
    const key = titleKey(title);
    if (!key) return [];
    const rows = rowsOf(await this.shard(shardName(key)), key);
    return chooseTexts(
      rows,
      {
        authors: [...book.authors, ...book.authorAliases],
        gutenbergIds: book.gutenbergIds,
      },
      lang,
    );
  }

  private shard(name: string): Promise<unknown> {
    const cached = this.shards.get(name);
    if (cached) return cached;
    const request = firstValueFrom(this.http.get<unknown>(`/gutenberg/index/${name}.json`)).catch(
      () => {
        // Hors connexion ou fichier absent : on réessaiera à la prochaine fiche.
        this.shards.delete(name);
        return null;
      },
    );
    this.shards.set(name, request);
    return request;
  }
}
