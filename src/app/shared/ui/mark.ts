import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type MarkOwner = 'others' | 'mine';

/**
 * Surlignage : la trace d'un lecteur dans un texte. C'est la signature visuelle de Libria.
 *   <mark libMark>passage surligné par d'autres</mark>
 *   <mark libMark owner="mine">mon passage</mark>
 * Lime = d'autres lecteurs, rose = moi. Ces deux couleurs ne servent à rien d'autre.
 */
@Component({
  // eslint-disable-next-line @angular-eslint/component-selector -- s'applique à l'élément natif <mark>
  selector: 'mark[libMark]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.mine]': 'owner() === "mine"' },
  template: `<ng-content />`,
  styles: `
    :host {
      --mark: var(--mark-others);
      color: inherit;
      background: linear-gradient(transparent 38%, var(--mark) 38% 92%, transparent 92%) no-repeat 0
        0 / 100% 100%;
      animation: sweep 600ms var(--ease-out) both;
      padding: 0 0.1em;
      box-decoration-break: clone;
      -webkit-box-decoration-break: clone;
    }
    @keyframes sweep {
      from {
        background-size: 0% 100%;
      }
    }
    :host(.mine) {
      --mark: var(--mark-mine);
    }
  `,
})
export class Mark {
  readonly owner = input<MarkOwner>('others');
}
