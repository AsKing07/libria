import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Button } from './button';
import { Icon, type IconName } from './icon';

/**
 * État vide : rien à afficher encore. Dit pourquoi et propose la prochaine action.
 *   <lib-empty-state icon="heart" title="Aucun favori pour l'instant" text="…">
 *     <a libButton routerLink="/">Chercher un livre</a>
 *   </lib-empty-state>
 */
@Component({
  selector: 'lib-empty-state',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <lib-icon [name]="icon()" [size]="28" />
    <h2>{{ title() }}</h2>
    @if (text(); as t) {
      <p>{{ t }}</p>
    }
    <div class="action"><ng-content /></div>
  `,
  styles: `
    :host {
      display: grid;
      justify-items: center;
      gap: var(--space-3);
      padding: var(--space-8) var(--space-6);
      text-align: center;
      background: var(--surface);
      border-radius: var(--radius-lg);
    }
    lib-icon {
      color: var(--ink-soft);
    }
    p {
      max-width: 32ch;
      color: var(--ink-soft);
    }
    .action:empty {
      display: none;
    }
    .action {
      margin-top: var(--space-2);
    }
  `,
})
export class EmptyState {
  readonly icon = input<IconName>('book-open');
  readonly title = input.required<string>();
  readonly text = input<string | null>(null);
}

/**
 * Erreur : dit ce qui a échoué et comment s'en sortir. Annoncée aux lecteurs d'écran.
 *   <lib-error-state message="La recherche n'a pas répondu." retryLabel="Réessayer" (retry)="search()" />
 */
@Component({
  selector: 'lib-error-state',
  imports: [Icon, Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="box" role="alert">
      <lib-icon name="alert-circle" />
      <p>{{ message() }}</p>
    </div>
    @if (retryLabel(); as label) {
      <button libButton variant="secondary" type="button" (click)="retry.emit()">
        <lib-icon name="rotate-ccw" [size]="16" />{{ label }}
      </button>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--space-3);
      justify-items: start;
      padding: var(--space-4);
      background: var(--danger-soft);
      border-radius: var(--radius-lg);
    }
    .box {
      display: flex;
      gap: var(--space-3);
      color: var(--danger);
      font-weight: 600;
    }
  `,
})
export class ErrorState {
  readonly message = input.required<string>();
  /** Libellé du bouton de nouvel essai ; sans libellé, pas de bouton. */
  readonly retryLabel = input<string | null>(null);
  readonly retry = output();
}

/**
 * Chargement : squelettes de cartes livres, à la place du contenu qui arrive.
 *   <lib-loading-cards [count]="3" label="Chargement des livres" />
 */
@Component({
  selector: 'lib-loading-cards',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'status', '[attr.aria-label]': 'label()' },
  template: `
    @for (i of items(); track i) {
      <div class="card" aria-hidden="true">
        <div class="cover"></div>
        <div class="lines"><span></span><span></span><span class="short"></span></div>
      </div>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--space-3);
    }
    .card {
      display: flex;
      gap: var(--space-4);
      padding: var(--space-4);
      background: var(--surface);
      border-radius: var(--radius-lg);
    }
    .cover,
    span {
      background: var(--surface-sunk);
      animation: pulse 1.4s var(--ease-out) infinite alternate;
    }
    .cover {
      width: 72px;
      aspect-ratio: 2 / 3;
      border-radius: var(--radius-sm);
    }
    .lines {
      flex: 1;
      display: grid;
      gap: var(--space-2);
      align-content: start;
    }
    span {
      height: 0.9rem;
      border-radius: var(--radius-pill);
    }
    .short {
      width: 40%;
    }
    @keyframes pulse {
      to {
        opacity: 0.45;
      }
    }
  `,
})
export class LoadingCards {
  readonly count = input(3);
  readonly label = input.required<string>();

  protected items(): number[] {
    return Array.from({ length: this.count() }, (_, i) => i);
  }
}
