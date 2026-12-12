import { ChangeDetectionStrategy, Component, ViewEncapsulation, input } from '@angular/core';

/**
 * Champ de formulaire : libellé, champ projeté, aide et erreur, reliés pour l'accessibilité.
 *   <lib-field label="E-mail" inputId="email" [error]="emailError()">
 *     <input id="email" type="email" autocomplete="email" aria-describedby="email-msg" />
 *   </lib-field>
 * Le champ projeté doit avoir id = inputId et aria-describedby = inputId + '-msg'.
 * Marche avec n'importe quel système de formulaire (réactif, signaux, template).
 */
@Component({
  selector: 'lib-field',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Sans encapsulation : les styles doivent atteindre le champ projeté. Tous les sélecteurs commencent par lib-field.
  encapsulation: ViewEncapsulation.None,
  host: { '[class.has-error]': '!!error()' },
  template: `
    <label class="label" [attr.for]="inputId()">{{ label() }}</label>
    <div class="control"><ng-content /></div>
    <p class="msg" [id]="inputId() + '-msg'" [attr.role]="error() ? 'alert' : null">
      {{ error() ?? hint() ?? '' }}
    </p>
  `,
  styles: `
    lib-field {
      display: grid;
      gap: var(--space-2);
    }
    lib-field .label {
      font-weight: 700;
      font-size: var(--text-sm);
    }
    lib-field .control :is(input, textarea, select) {
      width: 100%;
      min-height: var(--tap);
      padding: var(--space-3) var(--space-4);
      border: 1.5px solid var(--line);
      border-radius: var(--radius-md);
      background: var(--surface);
      color: var(--ink);
      font: inherit;
      transition: border-color var(--duration) var(--ease-out);
    }
    lib-field .control :is(input, textarea, select)::placeholder {
      color: var(--ink-soft);
    }
    lib-field .control :is(input, textarea, select):focus-visible {
      outline: none;
      border-color: var(--action);
      box-shadow: 0 0 0 3px var(--action-soft);
    }
    lib-field .control :is(input, textarea, select):disabled {
      background: var(--surface-sunk);
      border-color: transparent;
      color: var(--ink-soft);
      cursor: not-allowed;
    }
    lib-field.has-error .control :is(input, textarea, select) {
      border-color: var(--danger);
    }
    lib-field .msg {
      min-height: 1.25em;
      font-size: var(--text-xs);
      color: var(--ink-soft);
    }
    lib-field.has-error .msg {
      color: var(--danger);
      font-weight: 600;
    }
  `,
})
export class Field {
  readonly label = input.required<string>();
  readonly inputId = input.required<string>();
  readonly hint = input<string | null>(null);
  /** Message d'erreur déjà traduit ; null quand le champ est valide. */
  readonly error = input<string | null>(null);
}
