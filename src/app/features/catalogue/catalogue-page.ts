import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
import { CurrentUserStore } from '../../core/access/current-user.store';
import {
  BookCard,
  Button,
  EmptyState,
  ErrorState,
  Field,
  LoadingCards,
  Mark,
  type Reader,
  TraceCard,
} from '../../shared/ui';
import { CatalogueSearchStore } from './catalogue-search.store';

/**
 * Catalogue de livres Open Library. La trace d'exemple sera remplacée par les vrais
 * surlignages dans l'epic Annotations.
 */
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
    Mark,
    TraceCard,
  ],
  providers: [CatalogueSearchStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './catalogue-page.html',
  styleUrl: './catalogue-page.scss',
})
export default class CataloguePage {
  protected readonly user = inject(CurrentUserStore);
  protected readonly catalogue = inject(CatalogueSearchStore);

  protected resultLabel(count: number): string {
    return count === 1 ? 'catalogue.resultCountSingular' : 'catalogue.resultCountPlural';
  }

  /** Lecteurs fictifs, signalés « Exemple » à l'écran (aucun chiffre d'usage réel n'est inventé). */
  protected readonly exampleReaders: readonly Reader[] = [
    { username: 'lina', avatarUrl: null },
    { username: 'tom.r', avatarUrl: null },
    { username: 'soraya', avatarUrl: null },
  ];
}
