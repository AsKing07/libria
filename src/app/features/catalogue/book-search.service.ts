import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, type Observable } from 'rxjs';
import {
  mapOpenLibraryResponse,
  OPEN_LIBRARY_PAGE_SIZE,
  type BookSearchPage,
} from './book-search.model';

const OPEN_LIBRARY_SEARCH_URL = 'https://openlibrary.org/search.json';
const SEARCH_FIELDS =
  'key,title,author_name,first_publish_year,cover_i,ebook_access,description,subject';
const EBOOK_ACCESS_QUERY = '(ebook_access:public OR ebook_access:borrowable)';

export interface BookSearchOptions {
  subject?: string | null;
  ebookOnly?: boolean;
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
    let params = this.baseParams(page);
    if (isbn) {
      params = params.set('isbn', isbn);
      if (options.ebookOnly) params = params.set('q', EBOOK_ACCESS_QUERY);
    } else {
      const searchQuery = options.ebookOnly ? `(${query}) AND ${EBOOK_ACCESS_QUERY}` : query;
      params = params.set('q', searchQuery);
    }
    if (options.subject) params = params.set('subject', options.subject);

    return this.http
      .get<unknown>(OPEN_LIBRARY_SEARCH_URL, { params })
      .pipe(map((response) => mapOpenLibraryResponse(response, page, OPEN_LIBRARY_PAGE_SIZE)));
  }

  browseBySubject(
    subject: string,
    page: number,
    options: BookSearchOptions = {},
  ): Observable<BookSearchPage> {
    let params = this.baseParams(page).set('subject', subject);
    if (options.ebookOnly) params = params.set('q', EBOOK_ACCESS_QUERY);
    return this.http
      .get<unknown>(OPEN_LIBRARY_SEARCH_URL, { params })
      .pipe(map((response) => mapOpenLibraryResponse(response, page, OPEN_LIBRARY_PAGE_SIZE)));
  }

  private baseParams(page: number): HttpParams {
    return new HttpParams()
      .set('page', page)
      .set('limit', OPEN_LIBRARY_PAGE_SIZE)
      .set('fields', SEARCH_FIELDS);
  }
}
