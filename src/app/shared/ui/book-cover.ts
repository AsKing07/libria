import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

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
      <img
        [src]="src()"
        [alt]="alt()"
        [attr.aria-hidden]="loaded() ? null : 'true'"
        [class.loaded]="loaded()"
        loading="lazy"
        decoding="async"
        (load)="markLoaded($event)"
        (error)="markFailed($event)"
      />
    }
    @if (!src() || failed() || !loaded()) {
      <div class="fallback" role="img" [attr.aria-label]="alt()">
        <span class="title">{{ title() }}</span>
      </div>
    }
  `,
  styles: `
    :host {
      display: block;
      position: relative;
      /* Le titre de remplacement suit la taille de la couverture (vignette ou grande carte). */
      container-type: inline-size;
      flex: none;
      aspect-ratio: 2 / 3;
      border-radius: var(--radius-sm);
      overflow: hidden;
      background: var(--surface-sunk);
      box-shadow: var(--shadow-raise);
    }
    img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      opacity: 0;
      transition: opacity var(--duration) var(--ease-out);
    }
    img.loaded {
      opacity: 1;
    }
    .fallback {
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      text-align: center;
      padding: var(--space-2);
      border: 1px solid var(--line);
      border-radius: inherit;
    }
    .title {
      font: 600 clamp(var(--text-xs), 9cqi, var(--text-lg)) / 1.2 var(--font-read);
      color: var(--ink-soft);
      display: -webkit-box;
      -webkit-line-clamp: 4;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    @media (prefers-reduced-motion: reduce) {
      img {
        transition: none;
      }
    }
  `,
})
export class BookCover {
  readonly src = input<string | null>(null);
  readonly title = input.required<string>();
  /** Texte alternatif déjà traduit, par ex. « Couverture de Madame Bovary ». */
  readonly alt = input.required<string>();
  readonly width = input<number | null>(72);

  protected readonly loadedSrc = signal<string | null>(null);
  protected readonly failedSrc = signal<string | null>(null);
  protected readonly loaded = computed(() => !!this.src() && this.loadedSrc() === this.src());
  protected readonly failed = computed(() => !!this.src() && this.failedSrc() === this.src());

  protected markLoaded(event: Event): void {
    if (
      event.target instanceof HTMLImageElement &&
      event.target.getAttribute('src') === this.src()
    ) {
      this.loadedSrc.set(this.src());
    }
  }

  protected markFailed(event: Event): void {
    if (
      event.target instanceof HTMLImageElement &&
      event.target.getAttribute('src') === this.src()
    ) {
      this.failedSrc.set(this.src());
    }
  }
}
