import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BookSearchService } from './book-search.service';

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

  it('searches by title or author and requests a page of results', () => {
    let result: unknown;
    service.search('Alexandre Dumas', 2).subscribe((page) => (result = page));

    const request = http.expectOne(
      (req) =>
        req.url === 'https://openlibrary.org/search.json' &&
        req.params.get('q') === 'Alexandre Dumas',
    );
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('limit')).toBe('20');
    request.flush({ numFound: 0, docs: [] });
    expect(result).toEqual({ items: [], totalResults: 0, totalPages: 0, hasMore: false });
    expect(request.request.params.get('fields')).toContain(
      'key,title,author_name,first_publish_year,cover_i,ebook_access,description,subject',
    );
  });

  it('uses the ISBN search parameter for ISBN-shaped input', () => {
    service.search('978-2-07-036002-4', 1).subscribe();

    const request = http.expectOne((req) => req.url === 'https://openlibrary.org/search.json');
    expect(request.request.params.get('isbn')).toBe('9782070360024');
    expect(request.request.params.has('q')).toBe(false);
    request.flush({ numFound: 0, docs: [] });
  });

  it('browses by Open Library subject with pagination metadata', () => {
    let totalResults = 0;
    service.browseBySubject('fantasy', 2).subscribe((page) => (totalResults = page.totalResults));

    const request = http.expectOne(
      (req) =>
        req.url === 'https://openlibrary.org/search.json' &&
        req.params.get('subject') === 'fantasy',
    );
    expect(request.request.params.get('page')).toBe('2');
    request.flush({ numFound: 45, docs: [] });
    expect(totalResults).toBe(45);
  });

  it('combines text, subject, and ebook access filters in the API query', () => {
    let totalPages = 0;
    service
      .search('Dune', 2, { subject: 'science fiction', ebookOnly: true })
      .subscribe((page) => (totalPages = page.totalPages));

    const request = http.expectOne((req) => req.url === 'https://openlibrary.org/search.json');
    expect(request.request.params.get('q')).toBe(
      '(Dune) AND (ebook_access:public OR ebook_access:borrowable)',
    );
    expect(request.request.params.get('subject')).toBe('science fiction');
    expect(request.request.params.get('page')).toBe('2');
    request.flush({ numFound: 41, docs: [] });
    expect(totalPages).toBe(3);
  });

  it('combines an ISBN with the server-side ebook filter', () => {
    service.search('9780747532699', 1, { ebookOnly: true }).subscribe();

    const request = http.expectOne((req) => req.url === 'https://openlibrary.org/search.json');
    expect(request.request.params.get('isbn')).toBe('9780747532699');
    expect(request.request.params.get('q')).toBe(
      '(ebook_access:public OR ebook_access:borrowable)',
    );
    request.flush({ numFound: 1, docs: [] });
  });

  it('applies the ebook filter to subject browsing on the server', () => {
    service.browseBySubject('fantasy', 1, { ebookOnly: true }).subscribe();

    const request = http.expectOne((req) => req.url === 'https://openlibrary.org/search.json');
    expect(request.request.params.get('subject')).toBe('fantasy');
    expect(request.request.params.get('q')).toBe(
      '(ebook_access:public OR ebook_access:borrowable)',
    );
    request.flush({ numFound: 0, docs: [] });
  });
});
