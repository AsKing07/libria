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
import { BookCard, Button, EmptyState, ErrorState, Field, LoadingCards } from '../../shared/ui';
import { CATALOGUE_GENRES } from './catalogue-genres';
import { CatalogueSearchStore } from './catalogue-search.store';

/** Catalogue de livres Open Library : recherche (titre, auteur, ISBN) et consultation par genre. */
@Component({
  selector: 'lib-catalogue-page',
  imports: [
    TranslocoPipe,
    ReactiveFormsModule,
    BookCard,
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
  protected readonly genres = CATALOGUE_GENRES;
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
}
