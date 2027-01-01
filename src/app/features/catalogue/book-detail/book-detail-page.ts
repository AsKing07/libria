import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { LanguageService } from '../../../core/i18n/language.service';
import { OnlineService } from '../../../core/network/online.service';
import { FavoriteButton } from '../../favoris/favorite-button/favorite-button';
import {
  BookCover,
  Button,
  EmptyState,
  ErrorState,
  LoadingCards,
  PageHeader,
  Icon,
} from '../../../shared/ui';
import { BuyLinks } from './buy-links/buy-links';
import { BookDescriptionService, type BookDescription } from './book-description.service';
import type { BookDetail } from './book-detail.model';
import {
  ApiTimeoutError,
  BookDetailService,
  BookNotFoundError,
  InvalidBookDataError,
  InvalidBookIdentifierError,
  type LocalizedEdition,
} from './book-detail.service';

type DetailState =
  | { type: 'loading' }
  | { type: 'loaded'; book: BookDetail }
  | { type: 'invalid' }
  | { type: 'not-found' }
  | { type: 'network' }
  | { type: 'timeout' }
  | { type: 'invalid-data' }
  | { type: 'api' };

@Component({
  selector: 'lib-book-detail-page',
  imports: [
    FavoriteButton,
    BuyLinks,
    TranslocoPipe,
    RouterLink,
    BookCover,
    Button,
    EmptyState,
    ErrorState,
    LoadingCards,
    PageHeader,
    Icon,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './book-detail-page.html',
  styleUrl: './book-detail-page.scss',
})
export default class BookDetailPage {
  protected readonly state = signal<DetailState>({ type: 'loading' });
  readonly loadedBook = computed(() => {
    const state = this.state();
    return state.type === 'loaded' ? state.book : null;
  });
  private readonly network = inject(OnlineService);
  private readonly route = inject(ActivatedRoute);
  private readonly books = inject(BookDetailService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly descriptions = inject(BookDescriptionService);
  protected readonly language = inject(LanguageService);
  /** Résumé affiché : celui d'Open Library tout de suite, remplacé par Wikipédia s'il en trouve un. */
  protected readonly description = signal<BookDescription | null>(null);
  /**
   * Titre affiché : celui de l'article Wikipédia dans la langue choisie quand le résumé en vient
   * (« Le Seigneur des anneaux »), sinon le titre Open Library de l'œuvre.
   */
  protected readonly displayTitle = computed(() => {
    const main = this.description()?.main;
    const wikipediaTitle = main?.source === 'wikipedia' ? main.title : null;
    return wikipediaTitle ?? this.edition()?.title ?? this.loadedBook()?.title ?? '';
  });
  /**
   * Édition dans la langue choisie (titre, couverture), la même que dans le catalogue.
   * undefined : recherche en cours ; null : aucune, on garde la couverture de l'œuvre.
   */
  private readonly edition = signal<LocalizedEdition | null | undefined>(undefined);
  /** Pas de couverture anglaise affichée une demi-seconde avant la française. */
  protected readonly coverUrl = computed(() => {
    const edition = this.edition();
    if (edition === undefined) return null;
    return edition?.coverUrl ?? this.loadedBook()?.coverUrl ?? null;
  });
  /** Genres Libria traduits, déduits des sujets Open Library (jamais affichés bruts). */
  protected readonly genres = computed(() => this.loadedBook()?.genres ?? []);
  /** Recherche d'un résumé dans la langue choisie en cours (indicateur discret). */
  protected readonly descriptionPending = signal(false);
  private requestSequence = 0;
  private descriptionSequence = 0;
  private editionSequence = 0;

  constructor() {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      void this.load(params.get('id'));
    });

    effect(() => {
      const book = this.loadedBook();
      const locale = this.language.locale();
      const sequence = ++this.editionSequence;
      this.edition.set(undefined);
      if (!book) return;
      void this.books.localizedEdition(book.sourceId, locale).then((edition) => {
        if (sequence === this.editionSequence) this.edition.set(edition);
      });
    });

    // Le résumé dépend aussi de la langue : on le recherche à chaque changement de livre ou de langue.
    effect(() => {
      const book = this.loadedBook();
      const locale = this.language.locale();
      // descriptionSequence : une réponse arrivée après un changement de livre ou de langue est ignorée.
      const sequence = ++this.descriptionSequence;
      if (!book) {
        this.description.set(null);
        this.descriptionPending.set(false);
        return;
      }
      this.description.set(this.descriptions.original(book));
      const pending = this.descriptions.needsLookup(book, locale);
      this.descriptionPending.set(pending);
      if (!pending) return;
      void this.descriptions.describe(book, locale).then((result) => {
        if (sequence !== this.descriptionSequence) return;
        this.description.set(result);
        this.descriptionPending.set(false);
      });
    });
  }

  /** Nom d'une langue dans la langue de l'interface (« anglais », "English"). */
  protected languageName(code: string): string {
    return new Intl.DisplayNames([this.language.locale()], { type: 'language' }).of(code) ?? code;
  }

  protected retry(): void {
    void this.load(this.route.snapshot.paramMap.get('id'));
  }

  protected readUrl(book: BookDetail): string {
    return `https://openlibrary.org/works/${book.sourceId}`;
  }

  protected formatKey(status: 'available' | 'unavailable' | 'unverified'): string {
    return `bookDetail.formats.${status}`;
  }

  private async load(id: string | null): Promise<void> {
    const sequence = ++this.requestSequence;
    if (!id) {
      this.state.set({ type: 'invalid' });
      return;
    }
    if (!this.network.online()) {
      this.state.set({ type: 'network' });
      return;
    }
    this.state.set({ type: 'loading' });
    try {
      const book = await this.books.getBySourceId(id);
      if (sequence === this.requestSequence) this.state.set({ type: 'loaded', book });
    } catch (error) {
      if (sequence !== this.requestSequence) return;
      if (error instanceof InvalidBookIdentifierError) this.state.set({ type: 'invalid' });
      else if (error instanceof BookNotFoundError) this.state.set({ type: 'not-found' });
      else if (error instanceof InvalidBookDataError) this.state.set({ type: 'invalid-data' });
      else if (error instanceof ApiTimeoutError) this.state.set({ type: 'timeout' });
      else if (error instanceof HttpErrorResponse)
        this.state.set(error.status === 0 ? { type: 'network' } : { type: 'api' });
      else this.state.set({ type: 'api' });
    }
  }
}
