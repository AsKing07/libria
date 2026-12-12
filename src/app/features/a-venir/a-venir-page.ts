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
  styles: `
    :host {
      display: block;
      max-width: var(--content-narrow);
      margin-inline: auto;
    }
  `,
  template: `
    <h1 class="sr-only">{{ title() | transloco }}</h1>
    <lib-empty-state [icon]="icon()" [title]="title() | transloco" [text]="'soon.text' | transloco">
      <a libButton variant="secondary" routerLink="/">{{ 'soon.back' | transloco }}</a>
    </lib-empty-state>
  `,
})
export default class AVenirPage {
  readonly title = input.required<string>();
  readonly icon = input<IconName>('book-open');
}
