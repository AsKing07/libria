import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { type Reader, ReaderStack } from './reader-stack';

/**
 * Trace de lecture : un passage surligné, les lecteurs qui l'ont surligné, le livre.
 * C'est l'élément signature de Libria (« lire ensemble »).
 *   <lib-trace-card [readers]="r" readersLabel="…" book="Le Comte de Monte-Cristo">
 *     « … <mark libMark>passage</mark> … »
 *   </lib-trace-card>
 */
@Component({
  selector: 'lib-trace-card',
  imports: [ReaderStack],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <blockquote><ng-content /></blockquote>
    <lib-reader-stack [readers]="readers()" [label]="readersLabel()" />
    <p class="book">{{ book() }}</p>
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--space-3);
      padding: var(--space-5);
      background: var(--surface);
      border-radius: var(--radius-lg);
    }
    blockquote {
      margin: 0;
      font: 400 var(--text-lg) / 1.6 var(--font-read);
    }
    .book {
      font-size: var(--text-sm);
      font-weight: 700;
    }
  `,
})
export class TraceCard {
  readonly readers = input.required<readonly Reader[]>();
  readonly readersLabel = input.required<string>();
  /** Titre du livre (et auteur), déjà formaté. */
  readonly book = input.required<string>();
}
