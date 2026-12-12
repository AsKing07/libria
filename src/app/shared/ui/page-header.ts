import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from './icon';

/**
 * En-tête de page : titre unique (h1), retour optionnel, actions à droite.
 *   <lib-page-header title="…" [back]="['/']" [backLabel]="'common.back' | transloco">
 *     <button libButton variant="ghost" type="button">Trier</button>
 *   </lib-page-header>
 */
@Component({
  selector: 'lib-page-header',
  imports: [RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (back() && backLabel(); as label) {
      <a class="back" [routerLink]="back()"><lib-icon name="arrow-left" [label]="label" /></a>
    }
    <div class="text">
      <h1>{{ title() }}</h1>
      @if (subtitle(); as s) {
        <p>{{ s }}</p>
      }
    </div>
    <div class="actions"><ng-content /></div>
  `,
  styles: `
    :host {
      display: flex;
      align-items: center;
      gap: var(--space-3);
      margin-bottom: var(--space-6);
    }
    .back {
      display: grid;
      place-items: center;
      width: var(--tap);
      height: var(--tap);
      border-radius: var(--radius-pill);
      background: var(--surface);
      color: var(--ink);
    }
    .text {
      flex: 1;
      min-width: 0;
    }
    p {
      color: var(--ink-soft);
      margin-top: var(--space-1);
    }
    .actions:empty {
      display: none;
    }
  `,
})
export class PageHeader {
  readonly title = input.required<string>();
  readonly subtitle = input<string | null>(null);
  readonly back = input<readonly (string | number)[] | null>(null);
  /** Nom accessible du bouton retour, déjà traduit. Sans lui, le bouton retour n'est pas affiché. */
  readonly backLabel = input<string | null>(null);
}
