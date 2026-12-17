import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OnlineService } from '../../core/network/online.service';
import type { BookSearchPage, BookSearchResult } from './book-search.model';
import { BookSearchService } from './book-search.service';
import { CatalogueSearchStore } from './catalogue-search.store';

describe('CatalogueSearchStore', () => {
  let store: CatalogueSearchStore;
  let routeParams: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  let router: { navigate: ReturnType<typeof vi.fn> };
  let search: ReturnType<typeof vi.fn<BookSearchService['search']>>;
  let browseBySubject: ReturnType<typeof vi.fn<BookSearchService['browseBySubject']>>;

  function setup(online = true, initialQuery = ''): void {
    routeParams = new BehaviorSubject(convertToParamMap(initialQuery ? { q: initialQuery } : {}));
    router = { navigate: vi.fn().mockResolvedValue(true) };
    search = vi
      .fn<BookSearchService['search']>()
      .mockReturnValue(of({ items: [], totalResults: 0, totalPages: 0, hasMore: false }));
    browseBySubject = vi
      .fn<BookSearchService['browseBySubject']>()
      .mockReturnValue(of({ items: [], totalResults: 0, totalPages: 0, hasMore: false }));

    TestBed.configureTestingModule({
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { queryParamMap: routeParams.value },
            queryParamMap: routeParams.asObservable(),
          },
        },
        { provide: Router, useValue: router },
        { provide: BookSearchService, useValue: { search, browseBySubject } },
        { provide: OnlineService, useValue: { online: signal(online) } },
        CatalogueSearchStore,
      ],
    });
    store = TestBed.inject(CatalogueSearchStore);
  }

  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    TestBed.resetTestingModule();
    vi.useRealTimers();
  });

  it('browses the default genre when the URL has no search query', () => {
    setup();

    expect(browseBySubject).toHaveBeenCalledWith('fantasy', 1, {
      subject: 'fantasy',
      ebookOnly: false,
    });
    expect(store.hasSearched()).toBe(true);
  });

  it('debounces input changes and writes the query into the URL', async () => {
    setup();
    store.searchControl.setValue('Dumas');

    expect(router.navigate).toHaveBeenCalledWith(
      [],
      expect.objectContaining({
        queryParams: { q: 'Dumas' },
        replaceUrl: true,
      }),
    );
    await vi.advanceTimersByTimeAsync(299);
    expect(search).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    expect(search).toHaveBeenCalledWith('Dumas', 1, { subject: null, ebookOnly: false });
  });

  it('keeps the previous results visible while a new query is debouncing', async () => {
    const previousBook: BookSearchResult = {
      source: 'openlibrary',
      sourceId: 'OL1W',
      resultKey: 'OL1W',
      title: 'Livre précédent',
      authors: [],
      coverUrl: null,
      year: null,
    };
    setup();
    browseBySubject.mockReturnValueOnce(
      of({ items: [previousBook], totalResults: 1, totalPages: 1, hasMore: false }),
    );
    store.browseBySubject('fantasy');

    store.searchControl.setValue('nouvelle recherche');
    expect(store.books()).toEqual([previousBook]);
    await vi.advanceTimersByTimeAsync(300);
    expect(store.books()).toEqual([]);
  });

  it('restores a query from the URL', async () => {
    setup();
    routeParams.next(convertToParamMap({ q: 'Ursula Le Guin' }));

    expect(store.searchControl.value).toBe('Ursula Le Guin');
    await vi.advanceTimersByTimeAsync(300);
    expect(search).toHaveBeenCalledWith('Ursula Le Guin', 1, {
      subject: null,
      ebookOnly: false,
    });
  });

  it('replaces results when navigating between pages and exposes the total page count', () => {
    const firstBook: BookSearchResult = {
      source: 'openlibrary',
      sourceId: 'OL1W',
      resultKey: 'OL1W',
      title: 'Premier livre',
      authors: ['Auteur'],
      coverUrl: null,
      year: null,
    };
    const secondBook: BookSearchResult = {
      ...firstBook,
      sourceId: 'OL2W',
      resultKey: 'OL2W',
      title: 'Livre suivant',
    };
    const firstPage: BookSearchPage = {
      items: [firstBook],
      totalResults: 40,
      totalPages: 2,
      hasMore: true,
    };
    const nextPage: BookSearchPage = {
      items: [secondBook],
      totalResults: 40,
      totalPages: 2,
      hasMore: false,
    };
    setup();
    browseBySubject
      .mockReturnValueOnce(of(firstPage))
      .mockReturnValueOnce(of(nextPage))
      .mockReturnValueOnce(of(firstPage));
    store.browseBySubject('fantasy');
    store.loadNextPage();

    expect(store.books()).toEqual([secondBook]);
    expect(store.totalResults()).toBe(40);
    expect(store.totalPages()).toBe(2);
    expect(store.currentPage()).toBe(2);
    expect(browseBySubject).toHaveBeenLastCalledWith('fantasy', 2, {
      subject: 'fantasy',
      ebookOnly: false,
    });

    store.loadPreviousPage();
    expect(store.books()).toEqual([firstBook]);
    expect(store.currentPage()).toBe(1);
    expect(browseBySubject).toHaveBeenLastCalledWith('fantasy', 1, {
      subject: 'fantasy',
      ebookOnly: false,
    });
  });

  it('reports the offline state without making an API request', () => {
    setup(false);

    expect(store.error()).toBe('offline');
    expect(browseBySubject).not.toHaveBeenCalled();
  });

  it('browses a Libria genre through its Open Library subject', () => {
    setup();
    store.browseGenre('scienceFiction');

    expect(store.genre()).toBe('scienceFiction');
    expect(browseBySubject).toHaveBeenLastCalledWith('science fiction', 1, {
      subject: 'science fiction',
      ebookOnly: false,
    });
  });

  it('combines a selected genre with text search and resets pagination', () => {
    setup(true, 'Dumas');
    store.loadNextPage();
    store.setFilters('romance', false);

    expect(store.currentPage()).toBe(1);
    expect(search).toHaveBeenLastCalledWith('Dumas', 1, {
      subject: 'romance',
      ebookOnly: false,
    });
  });

  it('applies the ebook filter to the full server-side result set', () => {
    setup();
    store.setFilters('fantasy', true);

    expect(store.ebookOnly()).toBe(true);
    expect(browseBySubject).toHaveBeenLastCalledWith('fantasy', 1, {
      subject: 'fantasy',
      ebookOnly: true,
    });
  });

  it('combines all genres with a search and retains ebook filtering when the query clears', async () => {
    setup(true, 'Dumas');
    store.setFilters(null, true);

    expect(search).toHaveBeenLastCalledWith('Dumas', 1, { subject: null, ebookOnly: true });
    store.searchControl.setValue('');
    await vi.advanceTimersByTimeAsync(300);
    expect(browseBySubject).toHaveBeenLastCalledWith('fantasy', 1, {
      subject: 'fantasy',
      ebookOnly: true,
    });
  });

  it('keeps the existing default genre when no search query is available', () => {
    setup();
    store.setFilters(null, false);

    expect(store.genre()).toBe('fantasy');
    expect(browseBySubject).toHaveBeenLastCalledWith('fantasy', 1, {
      subject: 'fantasy',
      ebookOnly: false,
    });
  });
});
