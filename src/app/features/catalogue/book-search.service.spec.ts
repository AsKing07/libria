import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  type TestRequest,
} from '@angular/common/http/testing';
import type { HttpRequest } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BookSearchService } from './book-search.service';

const SEARCH_URL = 'https://openlibrary.org/search.json';
const isDescriptions = (req: HttpRequest<unknown>) =>
  req.url === SEARCH_URL && req.params.get('fields') === 'key,description';

describe('BookSearchService', () => {
  let service: BookSearchService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(BookSearchService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  /** Requête principale ; la requête des résumés reçoit summaries (aucun par défaut). */
  function expectSearch(
    matches: (req: HttpRequest<unknown>) => boolean = () => true,
    summaries: object = { docs: [] },
  ): TestRequest {
    for (const request of http.match(isDescriptions)) request.flush(summaries);
    return http.expectOne((req) => req.url === SEARCH_URL && !isDescriptions(req) && matches(req));
  }

  it('searches by title or author and requests a page of results', () => {
    let result: unknown;
    service.search('Alexandre Dumas', 2).subscribe((page) => (result = page));

    const request = expectSearch((req) => req.params.get('q') === 'Alexandre Dumas');
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('limit')).toBe('20');
    request.flush({ numFound: 0, docs: [] });
    expect(result).toEqual({ items: [], totalResults: 0, totalPages: 0, hasMore: false });
    expect(request.request.params.get('fields')).toContain(
      'key,title,author_name,first_publish_year,cover_i,ebook_access,subject',
    );
  });

  it('uses the ISBN search parameter for ISBN-shaped input', () => {
    service.search('978-2-07-036002-4', 1).subscribe();

    const request = expectSearch();
    expect(request.request.params.get('isbn')).toBe('9782070360024');
    expect(request.request.params.has('q')).toBe(false);
    request.flush({ numFound: 0, docs: [] });
  });

  it('browses by Open Library subject with pagination metadata', () => {
    let totalResults = 0;
    service.browseBySubject('fantasy', 2).subscribe((page) => (totalResults = page.totalResults));

    const request = expectSearch((req) => req.params.get('subject') === 'fantasy');
    expect(request.request.params.get('page')).toBe('2');
    request.flush({ numFound: 45, docs: [] });
    expect(totalResults).toBe(45);
  });

  it('combines text, subject, and ebook access filters in the API query', () => {
    let totalPages = 0;
    service
      .search('Dune', 2, { subject: 'science fiction', ebookOnly: true })
      .subscribe((page) => (totalPages = page.totalPages));

    const request = expectSearch();
    // Le texte recherché n'est pas réécrit : le filtre passe par has_fulltext.
    expect(request.request.params.get('q')).toBe('Dune');
    expect(request.request.params.get('has_fulltext')).toBe('true');
    expect(request.request.params.get('subject')).toBe('science fiction');
    expect(request.request.params.get('page')).toBe('2');
    request.flush({ numFound: 41, docs: [] });
    expect(totalPages).toBe(3);
  });

  it('combines an ISBN with the server-side ebook filter', () => {
    service.search('9780747532699', 1, { ebookOnly: true }).subscribe();

    const request = expectSearch();
    expect(request.request.params.get('isbn')).toBe('9780747532699');
    expect(request.request.params.get('has_fulltext')).toBe('true');
    request.flush({ numFound: 1, docs: [] });
  });

  it('applies the ebook filter to subject browsing on the server', () => {
    service.browseBySubject('fantasy', 1, { ebookOnly: true }).subscribe();

    const request = expectSearch();
    expect(request.request.params.get('subject')).toBe('fantasy');
    expect(request.request.params.get('has_fulltext')).toBe('true');
    request.flush({ numFound: 0, docs: [] });
  });

  it('fetches summaries separately and adds them to the matching books', () => {
    let description: string | null | undefined;
    service.search('dune', 1, { locale: 'fr' }).subscribe((page) => {
      description = page.items[0]?.description;
    });

    const request = expectSearch(undefined, {
      docs: [{ key: '/works/OL893414W', description: 'Paul Atréides arrive sur Arrakis.' }],
    });
    // Avec les éditions, Open Library échoue sur certains livres quand on demande aussi le résumé.
    expect(request.request.params.get('fields')).not.toContain('description');
    expect(request.request.params.get('lang')).toBe('fr');
    request.flush({ numFound: 1, docs: [{ key: '/works/OL893414W', title: 'Dune' }] });

    expect(description).toBe('Paul Atréides arrive sur Arrakis.');
  });

  it('still shows the books when the summaries request fails', () => {
    let count = 0;
    service.search('dune', 1).subscribe((page) => (count = page.items.length));

    for (const failed of http.match(isDescriptions)) {
      failed.flush('Internal Server Error', { status: 500, statusText: 'Server Error' });
    }
    http
      .expectOne((req) => req.url === SEARCH_URL && !isDescriptions(req))
      .flush({ numFound: 1, docs: [{ key: '/works/OL893414W', title: 'Dune' }] });

    expect(count).toBe(1);
  });
});
