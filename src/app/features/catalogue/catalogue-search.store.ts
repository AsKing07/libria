import type { ParamMap } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormControl } from '@angular/forms';
import { EMPTY, of, Subject, timer } from 'rxjs';
import { catchError, distinctUntilChanged, map, switchMap, tap } from 'rxjs/operators';
import { OnlineService } from '../../core/network/online.service';
import { BookSearchService } from './book-search.service';
import type { BookSearchPage, BookSearchResult } from './book-search.model';
import { uniqueBooks } from './book-search.model';
import {
  CATALOGUE_GENRES,
  DEFAULT_GENRE,
  findGenre,
  type CatalogueGenreId,
} from './catalogue-genres';

type SearchError = 'offline' | 'searchError';
interface CatalogueRequest {
  query: string;
  subject: string | null;
  page: number;
  debounce: boolean;
  ebookOnly: boolean;
}

function queryFrom(params: ParamMap): string {
  return params.get('q')?.trim() ?? '';
}

@Injectable()
export class CatalogueSearchStore {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly searchService = inject(BookSearchService);
  private readonly network = inject(OnlineService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly requests = new Subject<CatalogueRequest>();

  readonly searchControl = new FormControl('', { nonNullable: true });
  readonly query = signal('');
  readonly subject = signal<string | null>(DEFAULT_GENRE.subject);
  /** Genre Libria affiché quand aucune recherche n'est saisie (libellé traduit). */
  readonly genre = signal<CatalogueGenreId | null>(DEFAULT_GENRE.id);
  readonly ebookOnly = signal(false);
  readonly books = signal<readonly BookSearchResult[]>([]);
  readonly totalResults = signal(0);
  readonly totalPages = signal(0);
  readonly currentPage = signal(0);
  readonly loading = signal(false);
  readonly hasSearched = signal(false);
  readonly hasMore = signal(false);
  readonly error = signal<SearchError | null>(null);
  readonly online = this.network.online;

  private readonly activeSubject = signal<string | null>(DEFAULT_GENRE.subject);
  private readonly requestedPage = signal(1);
  private routeInitialized = false;

  constructor() {
    this.requests
      .pipe(
        switchMap((request) => {
          if (!this.online()) {
            this.setFailure('offline');
            return EMPTY;
          }
          this.loading.set(true);
          this.error.set(null);

          const delay = request.debounce ? timer(300) : of(0);
          return delay.pipe(
            switchMap(() => {
              const options = { subject: request.subject, ebookOnly: request.ebookOnly };
              if (request.query) {
                return this.searchService.search(request.query, request.page, options);
              }
              return this.searchService.browseBySubject(
                request.subject ?? DEFAULT_GENRE.subject,
                request.page,
                options,
              );
            }),
            tap((page) => this.applyPage(page, request)),
            catchError(() => {
              this.setFailure(this.online() ? 'searchError' : 'offline');
              return EMPTY;
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe();

    this.route.queryParamMap
      .pipe(map(queryFrom), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((query) => {
        if (!this.routeInitialized) {
          this.routeInitialized = true;
          this.query.set(query);
          this.searchControl.setValue(query, { emitEvent: false });
          const genreId = query ? null : DEFAULT_GENRE.id;
          const subject = genreId ? (findGenre(genreId)?.subject ?? null) : null;
          this.genre.set(genreId);
          this.subject.set(subject);
          this.startQuery(query, false, subject, this.ebookOnly());
          return;
        }

        if (query !== this.query()) {
          const previousQuery = this.query();
          this.query.set(query);
          this.searchControl.setValue(query, { emitEvent: false });
          if (!previousQuery && query) this.genre.set(null);
          else if (previousQuery && !query && this.genre() === null)
            this.genre.set(DEFAULT_GENRE.id);
          const selectedGenre = this.genre();
          const subject = selectedGenre ? (findGenre(selectedGenre)?.subject ?? null) : null;
          this.subject.set(subject);
          this.startQuery(query, true, subject, this.ebookOnly());
        }
      });

    this.searchControl.valueChanges
      .pipe(
        map((value) => value.trim()),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((query) => {
        if (query === this.query()) {
          return;
        }

        const previousQuery = this.query();
        this.query.set(query);
        if (!previousQuery && query) this.genre.set(null);
        else if (previousQuery && !query && this.genre() === null) this.genre.set(DEFAULT_GENRE.id);
        const selectedGenre = this.genre();
        const subject = selectedGenre ? (findGenre(selectedGenre)?.subject ?? null) : null;
        this.subject.set(subject);
        void this.router.navigate([], {
          relativeTo: this.route,
          queryParams: { q: query || null },
          queryParamsHandling: 'merge',
          replaceUrl: true,
        });
        this.startQuery(query, true, subject, this.ebookOnly());
      });
  }

  loadPage(page: number): void {
    if (this.loading() || page < 1 || page > this.totalPages() || page === this.currentPage()) {
      return;
    }

    this.requestedPage.set(page);
    this.requests.next({
      query: this.query(),
      subject: this.activeSubject(),
      page,
      debounce: false,
      ebookOnly: this.ebookOnly(),
    });
  }

  loadPreviousPage(): void {
    this.loadPage(this.currentPage() - 1);
  }

  loadNextPage(): void {
    this.loadPage(this.currentPage() + 1);
  }

  retry(): void {
    this.requests.next({
      query: this.query(),
      subject: this.activeSubject(),
      page: this.requestedPage(),
      debounce: false,
      ebookOnly: this.ebookOnly(),
    });
  }

  /** Parcourt un genre de la liste Libria (voir catalogue-genres.ts). */
  browseGenre(id: CatalogueGenreId): void {
    this.setFilters(id, this.ebookOnly());
  }

  setFilters(genreId: string | null, ebookOnly: boolean): void {
    const genre = genreId ? findGenre(genreId) : null;
    if (genreId && !genre) throw new Error(`Unknown catalogue genre: ${genreId}`);

    const selectedGenre = genre?.id ?? (this.query() ? null : DEFAULT_GENRE.id);
    const subject =
      genre?.subject ?? (selectedGenre ? (findGenre(selectedGenre)?.subject ?? null) : null);
    this.genre.set(selectedGenre);
    this.subject.set(subject);
    this.ebookOnly.set(ebookOnly);
    this.startQuery(this.query(), false, subject, ebookOnly);
  }

  browseBySubject(subject: string): void {
    const normalizedSubject = subject.trim();
    if (!normalizedSubject) {
      return;
    }

    this.query.set('');
    this.subject.set(normalizedSubject);
    const genre = CATALOGUE_GENRES.find((item) => item.subject === normalizedSubject);
    this.genre.set(genre?.id ?? null);
    this.searchControl.setValue('', { emitEvent: false });
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { q: null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
    this.startQuery('', false, normalizedSubject, this.ebookOnly());
  }

  private startQuery(
    query: string,
    debounce: boolean,
    subject: string | null = this.subject(),
    ebookOnly = this.ebookOnly(),
  ): void {
    this.activeSubject.set(subject);
    this.currentPage.set(0);
    this.requestedPage.set(1);
    this.hasMore.set(false);
    this.hasSearched.set(false);
    this.loading.set(true);
    this.error.set(null);
    this.requests.next({
      query,
      subject,
      page: 1,
      debounce,
      ebookOnly,
    });
  }

  private applyPage(page: BookSearchPage, request: CatalogueRequest): void {
    this.books.set(uniqueBooks([], page.items));
    this.totalResults.set(page.totalResults);
    this.totalPages.set(page.totalPages);
    this.currentPage.set(request.page);
    this.requestedPage.set(request.page);
    this.hasMore.set(page.hasMore);
    this.hasSearched.set(true);
    this.loading.set(false);
    this.error.set(null);
  }

  private setFailure(error: SearchError): void {
    this.loading.set(false);
    this.hasSearched.set(true);
    this.error.set(error);
  }
}
