import {
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  effect,
  inject,
  viewChild,
} from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
import { CurrentUserStore } from '../../core/access/current-user.store';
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
  private readonly resultsHeading = viewChild<ElementRef<HTMLElement>>('resultsHeading');
  /** Après « Précédent » ou « Suivant », on ramène l'utilisateur en haut des nouveaux résultats. */
  private pageChangePending = false;

  constructor() {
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
