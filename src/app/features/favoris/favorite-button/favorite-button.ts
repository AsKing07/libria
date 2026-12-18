import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
} from '@angular/core';
import { Router } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { Button } from '../../../shared/ui/button';
import { Icon } from '../../../shared/ui/icon';
import { FavoritesService, type FavoriteBook, workId } from '../favorites.service';

@Component({
  selector: 'lib-favorite-button',
  imports: [Button, Icon, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './favorite-button.html',
  styleUrl: './favorite-button.scss',
})
export class FavoriteButton {
  readonly book = input.required<FavoriteBook>();
  /** Cœur seul, pour les cartes étroites ; le nom accessible et l'infobulle gardent le texte. */
  readonly iconOnly = input(false, { transform: booleanAttribute });
  protected readonly favorites = inject(FavoritesService);
  private readonly router = inject(Router);
  protected readonly selected = computed(() => this.favorites.isFavorite(this.book()));
  protected readonly saving = computed(() => this.favorites.pending() === workId(this.book()));
  protected readonly error = linkedSignal({
    source: this.book,
    computation: () => false,
  });
  protected async toggle(): Promise<void> {
    if (!this.favorites.loggedIn()) {
      await this.router.navigate(['/connexion'], { queryParams: { retour: this.router.url } });
      return;
    }
    this.error.set(false);
    const book = this.book();
    const ok = await this.favorites.toggle(book);
    if (book === this.book()) this.error.set(!ok);
  }
}
