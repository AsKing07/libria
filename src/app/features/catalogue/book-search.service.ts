import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, forkJoin, map, of, type Observable } from 'rxjs';
import {
  mapOpenLibraryResponse,
  withDescriptions,
  OPEN_LIBRARY_PAGE_SIZE,
  OPEN_LIBRARY_LANGUAGES,
  type BookSearchPage,
} from './book-search.model';

const OPEN_LIBRARY_SEARCH_URL = 'https://openlibrary.org/search.json';
const SEARCH_FIELDS = [
  'key,title,author_name,first_publish_year,cover_i,ebook_access,subject',
  'editions,editions.title,editions.language,editions.cover_i',
].join(',');
/** Résumés demandés à part : avec les éditions, Open Library échoue sur certains livres. */
const DESCRIPTION_FIELDS = 'key,description';

export interface BookSearchOptions {
  /** Sujet Open Library d'un genre Libria (voir catalogue-genres.ts). */
  subject?: string | null;
  /** Seulement les livres lisibles en ligne (ebook public ou empruntable). */
  ebookOnly?: boolean;
  /** Langue de l'interface, pour le titre et la couverture de l'édition dans cette langue. */
  locale?: string;
}

function isbnFrom(query: string): string | null {
  const compact = query.replace(/[\s-]/g, '');
  if (!/^[\dX\s-]+$/i.test(query) || !/^(?:\d{10}|\d{13}|\d{9}X)$/i.test(compact)) {
    return null;
  }
  return compact;
}

@Injectable({ providedIn: 'root' })
export class BookSearchService {
  private readonly http = inject(HttpClient);

  search(query: string, page: number, options: BookSearchOptions = {}): Observable<BookSearchPage> {
    const isbn = isbnFrom(query);
    let params = this.baseParams(page, options);
    params = isbn ? params.set('isbn', isbn) : params.set('q', query);
    return this.get(params, page, options.locale);
  }

  browseBySubject(
    subject: string,
    page: number,
    options: Omit<BookSearchOptions, 'subject'> = {},
  ): Observable<BookSearchPage> {
    return this.get(this.baseParams(page, { ...options, subject }), page, options.locale);
  }

  private get(params: HttpParams, page: number, locale?: string): Observable<BookSearchPage> {
    const language = locale ? OPEN_LIBRARY_LANGUAGES[locale] : undefined;
    // Même recherche, mêmes livres ; sans résumé (requête échouée), la carte s'affiche quand même.
    const descriptions = this.http
      .get<unknown>(OPEN_LIBRARY_SEARCH_URL, {
        params: params.set('fields', DESCRIPTION_FIELDS).delete('lang'),
      })
      .pipe(catchError(() => of(null)));
    return forkJoin([
      this.http.get<unknown>(OPEN_LIBRARY_SEARCH_URL, { params }),
      descriptions,
    ]).pipe(
      map(([response, summaries]) =>
        mapOpenLibraryResponse(
          withDescriptions(response, summaries),
          page,
          OPEN_LIBRARY_PAGE_SIZE,
          language,
        ),
      ),
    );
  }

  private baseParams(page: number, options: BookSearchOptions): HttpParams {
    let params = new HttpParams()
      .set('page', page)
      .set('limit', OPEN_LIBRARY_PAGE_SIZE)
      .set('fields', SEARCH_FIELDS);
    if (options.locale && OPEN_LIBRARY_LANGUAGES[options.locale]) {
      params = params.set('lang', options.locale);
    }
    if (options.subject) params = params.set('subject', options.subject);
    // Même résultat que ebook_access:public OR borrowable, sans toucher au texte recherché.
    if (options.ebookOnly) params = params.set('has_fulltext', 'true');
    return params;
  }
}
