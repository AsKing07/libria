import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import {
  BookCard,
  Button,
  EmptyState,
  ErrorState,
  LoadingCards,
  PageHeader,
} from '../../../shared/ui';
import { FavoritesService } from '../favorites.service';

@Component({
  selector: 'lib-favorites-page',
  imports: [
    RouterLink,
    TranslocoPipe,
    BookCard,
    Button,
    EmptyState,
    ErrorState,
    LoadingCards,
    PageHeader,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './favorites-page.html',
  styleUrl: './favorites-page.scss',
})
export default class FavoritesPage {
  protected readonly favorites = inject(FavoritesService);
}
