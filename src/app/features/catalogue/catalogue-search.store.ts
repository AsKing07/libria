import type { ParamMap } from '@angular/router';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormControl } from '@angular/forms';
import { EMPTY, of, Subject, timer } from 'rxjs';
import { catchError, distinctUntilChanged, map, skip, switchMap, tap } from 'rxjs/operators';
import { LanguageService } from '../../core/i18n/language.service';
import { OnlineService } from '../../core/network/online.service';
import { BookSearchService } from './book-search.service';
import type { BookSearchPage, BookSearchResult } from './book-search.model';
import { uniqueBooks } from './book-search.model';
import { DEFAULT_GENRE, findGenre, type CatalogueGenreId } from './catalogue-genres';

type SearchError = 'offline' | 'searchError';

interface CatalogueRequest {
  /** Texte recherché ; vide : consultation par genre. */
  query: string;
  /** Sujet Open Library du genre choisi ; null : tous les genres (seulement pendant une recherche). */
  subject: string | null;
  page: number;
  debounce: boolean;
  ebookOnly: boolean;
}

/** Open Library refuse les recherches de moins de 3 caractères (erreur 422). */
export const MIN_QUERY_LENGTH = 3;

/** Texte réellement envoyé : trop court, on reste sur la consultation par genre. */
function searchableQuery(query: string): string {
  return query.length >= MIN_QUERY_LENGTH ? query : '';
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
  private readonly language = inject(LanguageService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly requests = new Subject<CatalogueRequest>();

  readonly searchControl = new FormControl('', { nonNullable: true });
  readonly query = signal('');
  /** Recherche effectivement lancée (vide tant que la saisie est trop courte). */
  readonly searchQuery = computed(() => searchableQuery(this.query()));
  readonly queryTooShort = computed(() => this.query().length > 0 && !this.searchQuery());
  /**
   * Genre choisi (libellé traduit). Sans recherche, il y en a toujours un (Fantasy par défaut) ;
   * pendant une recherche, null veut dire « tous les genres ».
   */
  readonly genre = signal<CatalogueGenreId | null>(DEFAULT_GENRE.id);
  readonly subject = computed(() => findGenre(this.genre() ?? '')?.subject ?? null);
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

  private readonly requestedPage = signal(1);
  private routeInitialized = false;
  /** Dernière requête lancée, pour ne pas relancer la même (« h » puis « ha »). */
  private active: Omit<CatalogueRequest, 'page' | 'debounce'> | null = null;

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
              const options = { ebookOnly: request.ebookOnly, locale: this.language.locale() };
              return request.query
                ? this.searchService.search(request.query, request.page, {
                    ...options,
                    subject: request.subject,
                  })
                : this.searchService.browseBySubject(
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

    // Les titres affichés dépendent de la langue : on recharge la page courante quand elle change.
    toObservable(this.language.locale)
      .pipe(skip(1), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.retry());

    this.route.queryParamMap
      .pipe(map(queryFrom), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((query) => {
        if (!this.routeInitialized) {
          this.routeInitialized = true;
          this.setQuery(query);
          this.searchControl.setValue(query, { emitEvent: false });
          this.startQuery(false);
          return;
        }

        if (query !== this.query()) {
          this.setQuery(query);
          this.searchControl.setValue(query, { emitEvent: false });
          this.startQuery(true);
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

        this.setQuery(query);
        void this.router.navigate([], {
          relativeTo: this.route,
          queryParams: { q: query || null },
          queryParamsHandling: 'merge',
          replaceUrl: true,
        });
        this.startQuery(true);
      });
  }

  loadPage(page: number): void {
    if (this.loading() || page < 1 || page > this.totalPages() || page === this.currentPage()) {
      return;
    }

    this.requestedPage.set(page);
    this.requests.next(this.request(page, false));
  }

  loadPreviousPage(): void {
    this.loadPage(this.currentPage() - 1);
  }

  loadNextPage(): void {
    this.loadPage(this.currentPage() + 1);
  }

  retry(): void {
    this.requests.next(this.request(this.requestedPage(), false));
  }

  /** Parcourt un genre de la liste Libria (voir catalogue-genres.ts). */
  browseGenre(id: CatalogueGenreId): void {
    this.setFilters(id, this.ebookOnly());
  }

  /**
   * Filtres du catalogue. Un genre inconnu est ignoré (le genre courant reste) ;
   * null veut dire « tous les genres » pendant une recherche, le genre par défaut sinon.
   */
  setFilters(genreId: string | null, ebookOnly: boolean): void {
    if (genreId === null) {
      this.genre.set(this.searchQuery() ? null : DEFAULT_GENRE.id);
    } else {
      const genre = findGenre(genreId);
      if (genre) this.genre.set(genre.id);
    }
    this.ebookOnly.set(ebookOnly);
    this.startQuery(false);
  }

  /**
   * Nouveau texte saisi. En commençant une recherche, on cherche dans tous les genres ;
   * en la quittant sans genre choisi, on revient au genre par défaut.
   */
  private setQuery(query: string): void {
    const wasSearching = !!this.searchQuery();
    this.query.set(query);
    const searching = !!this.searchQuery();
    if (!wasSearching && searching) this.genre.set(null);
    else if (wasSearching && !searching && this.genre() === null) this.genre.set(DEFAULT_GENRE.id);
  }

  private request(page: number, debounce: boolean): CatalogueRequest {
    return {
      query: this.searchQuery(),
      subject: this.subject(),
      ebookOnly: this.ebookOnly(),
      page,
      debounce,
    };
  }

  private startQuery(debounce: boolean): void {
    const request = this.request(1, debounce);
    const { query, subject, ebookOnly } = request;
    // Saisie qui ne change pas la requête (« h » puis « ha ») : on garde les résultats affichés.
    if (
      debounce &&
      this.active?.query === query &&
      this.active.subject === subject &&
      this.active.ebookOnly === ebookOnly
    ) {
      return;
    }
    this.active = { query, subject, ebookOnly };
    this.currentPage.set(0);
    this.requestedPage.set(1);
    this.hasMore.set(false);
    this.hasSearched.set(false);
    this.loading.set(true);
    this.error.set(null);
    this.requests.next(request);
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
