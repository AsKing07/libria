import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';

/**
 * Couverture d'un livre. Les couvertures viennent d'API externes et manquent souvent :
 * sans image (ou si elle ne charge pas), on compose une couverture typographique avec le titre.
 */
@Component({
  selector: 'lib-book-cover',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[style.width.px]': 'width()' },
  template: `
    @if (src() && !failed()) {
      <img [src]="src()" [alt]="alt()" loading="lazy" decoding="async" (error)="failed.set(true)" />
    } @else {
      <div class="fallback" role="img" [attr.aria-label]="alt()">
        <span class="title">{{ title() }}</span>
      </div>
    }
  `,
  styles: `
    :host {
      display: block;
      flex: none;
      aspect-ratio: 2 / 3;
      border-radius: var(--radius-sm);
      overflow: hidden;
      background: var(--surface-sunk);
      box-shadow: var(--shadow-raise);
    }
    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .fallback {
      height: 100%;
      display: flex;
      align-items: flex-end;
      padding: var(--space-2);
      border: 1px solid var(--line);
      border-radius: inherit;
    }
    .title {
      font: 600 0.6875rem / 1.2 var(--font-read);
      color: var(--ink-soft);
      display: -webkit-box;
      -webkit-line-clamp: 4;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
  `,
})
export class BookCover {
  readonly src = input<string | null>(null);
  readonly title = input.required<string>();
  /** Texte alternatif déjà traduit, par ex. « Couverture de Madame Bovary ». */
  readonly alt = input.required<string>();
  readonly width = input(72);

  protected readonly failed = signal(false);
}
