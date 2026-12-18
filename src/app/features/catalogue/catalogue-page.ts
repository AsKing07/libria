import {
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
import { CurrentUserStore } from '../../core/access/current-user.store';
import { LanguageService } from '../../core/i18n/language.service';
import {
  BookCard,
  BookFilters,
  BookGrid,
  Button,
  EmptyState,
  ErrorState,
  Field,
  LoadingCards,
  type BookFilterSelection,
} from '../../shared/ui';
import { FavoriteButton } from '../favoris/favorite-button/favorite-button';
import type { FavoriteBook } from '../favoris/favorites.service';
import {
  BookDescriptionService,
  type DescriptionText,
} from './book-detail/book-description.service';
import { CATALOGUE_GENRES } from './catalogue-genres';
import type { BookSearchResult } from './book-search.model';
import { CatalogueSearchStore } from './catalogue-search.store';

/** Catalogue de livres Open Library : recherche (titre, auteur, ISBN) et consultation par genre. */
@Component({
  selector: 'lib-catalogue-page',
  imports: [
    TranslocoPipe,
    ReactiveFormsModule,
    BookCard,
    BookFilters,
    BookGrid,
    FavoriteButton,
    Button,
    EmptyState,
    ErrorState,
    Field,
    LoadingCards,
  ],
  providers: [CatalogueSearchStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './catalogue-page.html',
  styleUrl: './catalogue-page.scss',
})
export default class CataloguePage {
  protected readonly user = inject(CurrentUserStore);
  protected readonly catalogue = inject(CatalogueSearchStore);
  protected readonly genres = CATALOGUE_GENRES.map((genre) => ({
    value: genre.id,
    label: `catalogue.genres.${genre.id}`,
  }));
  protected readonly defaultGenre = CATALOGUE_GENRES[0].id;
  private readonly descriptions = inject(BookDescriptionService);
  private readonly language = inject(LanguageService);
  /** Résumés Wikipédia dans la langue choisie, par identifiant Open Library (page en cours). */
  private readonly summaries = signal<ReadonlyMap<string, DescriptionText>>(new Map());
  /**
   * Cartes à afficher : le résumé d'origine est remplacé dès qu'un résumé dans la langue arrive.
   * `book` reste le résultat Open Library (favoris, lien), `card` est ce que la carte montre.
   */
  protected readonly cards = computed(() => {
    const summaries = this.summaries();
    return this.catalogue.books().map((book) => {
      const summary = book.sourceId ? summaries.get(book.sourceId) : undefined;
      return {
        book,
        card: summary
          ? { ...book, description: summary.text, descriptionLang: summary.lang }
          : book,
      };
    });
  });
  private readonly resultsHeading = viewChild<ElementRef<HTMLElement>>('resultsHeading');
  /** Après « Précédent » ou « Suivant », on ramène l'utilisateur en haut des nouveaux résultats. */
  private pageChangePending = false;

  constructor() {
    // Une recherche groupée par page de résultats ; une réponse arrivée trop tard est ignorée.
    // La langue n'est pas suivie : en changer recharge déjà les livres, ce qui relance la recherche.
    effect((onCleanup) => {
      const books = this.catalogue.books();
      const locale = untracked(this.language.locale);
      this.summaries.set(new Map());
      let current = true;
      onCleanup(() => (current = false));
      const described = books.flatMap((book) =>
        book.sourceId ? [{ sourceId: book.sourceId, description: book.description }] : [],
      );
      void this.descriptions.describeMany(described, locale).then((summaries) => {
        if (current) this.summaries.set(summaries);
      });
    });
    effect(() => {
      this.catalogue.currentPage();
      if (this.catalogue.loading() || !this.pageChangePending) {
        return;
      }
      this.pageChangePending = false;
      // Le focus suit le défilement : un lecteur d'écran annonce le titre des résultats.
      this.resultsHeading()?.nativeElement.focus();
    });
  }

  protected goToPage(page: number): void {
    this.pageChangePending = true;
    this.catalogue.loadPage(page);
  }

  protected resultLabel(count: number): string {
    return count === 1 ? 'catalogue.resultCountSingular' : 'catalogue.resultCountPlural';
  }

  /** Clés de traduction des genres Libria d'une carte. */
  protected genreKeys(ids: readonly string[]): string[] {
    return ids.map((id) => 'catalogue.genres.' + id);
  }

  protected filtersChanged(filters: BookFilterSelection): void {
    this.catalogue.setFilters(filters.genre, filters.ebookOnly);
  }

  protected favoriteBook(book: BookSearchResult): FavoriteBook | null {
    if (book.source !== 'openlibrary' || !book.sourceId) return null;
    return {
      source: book.source,
      sourceId: book.sourceId,
      title: book.title,
      authors: book.authors,
      coverUrl: book.coverUrl,
      year: book.year,
      description: book.description,
      subjects: book.subjects,
    };
  }
}
