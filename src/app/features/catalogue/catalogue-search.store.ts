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
type RequestMode = 'search' | 'subject';

interface CatalogueRequest {
  mode: RequestMode;
  query: string;
  subject: string;
  page: number;
  debounce: boolean;
}

const DEFAULT_SUBJECT: string = DEFAULT_GENRE.subject;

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
  readonly subject = signal(DEFAULT_SUBJECT);
  /** Genre Libria affiché quand aucune recherche n'est saisie (libellé traduit). */
  readonly genre = signal<CatalogueGenreId>(DEFAULT_GENRE.id);
  readonly books = signal<readonly BookSearchResult[]>([]);
  readonly totalResults = signal(0);
  readonly totalPages = signal(0);
  readonly currentPage = signal(0);
  readonly loading = signal(false);
  readonly hasSearched = signal(false);
  readonly hasMore = signal(false);
  readonly error = signal<SearchError | null>(null);
  readonly online = this.network.online;

  private readonly activeMode = signal<RequestMode>('subject');
  private readonly activeSubject = signal(DEFAULT_SUBJECT);
  private readonly requestedPage = signal(1);
  private routeInitialized = false;
  private activeQuery: string | null = null;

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
            switchMap(() =>
              request.mode === 'search'
                ? this.searchService.search(request.query, request.page, this.language.locale())
                : this.searchService.browseBySubject(
                    request.subject,
                    request.page,
                    this.language.locale(),
                  ),
            ),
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
          this.query.set(query);
          this.searchControl.setValue(query, { emitEvent: false });
          this.startQuery(query, false);
          return;
        }

        if (query !== this.query()) {
          this.query.set(query);
          this.searchControl.setValue(query, { emitEvent: false });
          this.startQuery(query, true);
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

        this.query.set(query);
        void this.router.navigate([], {
          relativeTo: this.route,
          queryParams: { q: query || null },
          queryParamsHandling: 'merge',
          replaceUrl: true,
        });
        this.startQuery(query, true);
      });
  }

  loadPage(page: number): void {
    if (this.loading() || page < 1 || page > this.totalPages() || page === this.currentPage()) {
      return;
    }

    this.requestedPage.set(page);
    this.requests.next({
      mode: this.activeMode(),
      query: this.searchQuery(),
      subject: this.activeSubject(),
      page,
      debounce: false,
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
      mode: this.activeMode(),
      query: this.searchQuery(),
      subject: this.activeSubject(),
      page: this.requestedPage(),
      debounce: false,
    });
  }

  /** Parcourt un genre de la liste Libria (voir catalogue-genres.ts). */
  browseGenre(id: CatalogueGenreId): void {
    const genre = findGenre(id);
    if (!genre) {
      return;
    }
    this.genre.set(genre.id);
    this.browseBySubject(genre.subject);
  }

  browseBySubject(subject: string): void {
    const normalizedSubject = subject.trim();
    if (!normalizedSubject) {
      return;
    }

    this.query.set('');
    this.subject.set(normalizedSubject);
    this.searchControl.setValue('', { emitEvent: false });
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { q: null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
    this.startQuery('', false, normalizedSubject);
  }

  private startQuery(typed: string, debounce: boolean, subject = this.subject()): void {
    const query = searchableQuery(typed);
    // Saisie qui ne change pas la requête (« h » puis « ha ») : on garde les résultats affichés.
    if (debounce && query === this.activeQuery && subject === this.activeSubject()) {
      return;
    }
    this.activeQuery = query;
    const mode: RequestMode = query ? 'search' : 'subject';
    this.activeMode.set(mode);
    this.activeSubject.set(subject);
    this.currentPage.set(0);
    this.requestedPage.set(1);
    this.hasMore.set(false);
    this.hasSearched.set(false);
    this.loading.set(true);
    this.error.set(null);
    this.requests.next({
      mode,
      query,
      subject,
      page: 1,
      debounce,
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
