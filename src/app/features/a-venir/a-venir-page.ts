import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { Button, EmptyState, type IconName } from '../../shared/ui';

/**
 * Page provisoire d'un espace pas encore livré. Chaque route la remplace par sa vraie page
 * quand la story correspondante arrive. `title` et `icon` viennent des data de la route.
 */
@Component({
  selector: 'lib-a-venir-page',
  imports: [TranslocoPipe, RouterLink, Button, EmptyState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './a-venir-page.scss',
  templateUrl: './a-venir-page.html',
})
export default class AVenirPage {
  readonly title = input.required<string>();
  readonly icon = input<IconName>('book-open');
  readonly q = input<string | null>(null);
}
