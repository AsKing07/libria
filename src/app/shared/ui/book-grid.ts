import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'lib-book-grid',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="grid" [attr.aria-label]="label()">
      <ng-content />
    </section>
  `,
  styles: `
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 12rem), 1fr));
      align-items: stretch;
      gap: var(--space-4);
    }
    /* Téléphone : deux colonnes, pour voir plusieurs livres sans faire défiler un écran par livre. */
    @media (max-width: 40rem) {
      .grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: var(--space-3);
      }
    }
  `,
})
export class BookGrid {
  readonly label = input.required<string>();
}
