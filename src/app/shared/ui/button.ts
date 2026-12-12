import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

/**
 * Bouton de Libria, à poser sur un vrai <button> ou un lien <a> :
 *   <button libButton type="button" (click)="…">Ajouter aux favoris</button>
 *   <a libButton variant="secondary" routerLink="/livre/1">Lire</a>
 * primary = l'action principale de l'écran (une seule) ; secondary = autres actions ;
 * ghost = action discrète ; danger = action destructrice.
 */
@Component({
  // eslint-disable-next-line @angular-eslint/component-selector -- s'applique à <button> et <a> natifs (accessibilité gratuite)
  selector: 'button[libButton], a[libButton]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': '"lib-btn lib-btn--" + variant() + (block() ? " lib-btn--block" : "")',
    '[attr.aria-busy]': 'loading() || null',
    '[attr.aria-disabled]': 'loading() || null',
  },
  template: `
    @if (loading()) {
      <span class="spinner" aria-hidden="true"></span>
    }
    <ng-content />
  `,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: var(--space-2);
      min-height: var(--tap);
      padding: 0 var(--space-5);
      border: 0;
      border-radius: var(--radius-pill);
      font: 700 var(--text-sm) / 1 var(--font-ui);
      text-decoration: none;
      cursor: pointer;
      transition:
        background-color var(--duration) var(--ease-out),
        transform var(--duration) var(--ease-out);
    }
    :host(:active) {
      transform: scale(0.97);
    }
    :host(:disabled),
    :host([aria-disabled='true']) {
      cursor: not-allowed;
      opacity: 0.55;
      transform: none;
    }
    :host(.lib-btn--block) {
      width: 100%;
    }
    :host(.lib-btn--primary) {
      background: var(--action);
      color: var(--on-action);
    }
    :host(.lib-btn--primary:hover:not(:disabled)) {
      background: var(--action-hover);
    }
    :host(.lib-btn--secondary) {
      background: var(--action-soft);
      color: var(--action);
    }
    :host(.lib-btn--secondary:hover:not(:disabled)) {
      background: color-mix(in srgb, var(--action-soft), var(--action) 10%);
    }
    :host(.lib-btn--ghost) {
      background: transparent;
      color: var(--action);
      padding: 0 var(--space-3);
    }
    :host(.lib-btn--ghost:hover:not(:disabled)) {
      background: var(--action-soft);
    }
    :host(.lib-btn--danger) {
      background: var(--danger-soft);
      color: var(--danger);
    }
    .spinner {
      width: 1em;
      height: 1em;
      border: 2px solid currentColor;
      border-right-color: transparent;
      border-radius: 50%;
      animation: spin 700ms linear infinite;
    }
    @keyframes spin {
      to {
        transform: rotate(1turn);
      }
    }
  `,
})
export class Button {
  readonly variant = input<ButtonVariant>('primary');
  /** Prend toute la largeur (formulaires sur mobile). */
  readonly block = input(false);
  /** Affiche un indicateur et bloque le bouton pendant une action en cours. */
  readonly loading = input(false);
}
