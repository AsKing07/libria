import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { Button } from './button';

export interface BookFilterGenre {
  value: string;
  label: string;
}

export interface BookFilterSelection {
  genre: string | null;
  ebookOnly: boolean;
}

@Component({
  selector: 'lib-book-filters',
  imports: [Button, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="filters" role="group" [attr.aria-label]="'catalogue.filters.label' | transloco">
      <label class="genre">
        <span>{{ 'catalogue.filters.genre' | transloco }}</span>
        <select [value]="selectedGenre() ?? ''" (change)="changeGenre($event)">
          @if (allowAll()) {
            <option value="">{{ 'catalogue.filters.allGenres' | transloco }}</option>
          }
          @for (genre of genres(); track genre) {
            <option [value]="genre.value">{{ genre.label | transloco }}</option>
          }
        </select>
      </label>

      <label class="ebook">
        <input type="checkbox" [checked]="ebookOnly()" (change)="changeEbookOnly($event)" />
        <span>{{ 'catalogue.filters.ebookOnly' | transloco }}</span>
      </label>

      <button
        libButton
        variant="ghost"
        type="button"
        [disabled]="!hasActiveFilters()"
        (click)="reset()"
      >
        {{ 'catalogue.filters.reset' | transloco }}
      </button>
    </div>
  `,
  styles: `
    .filters {
      display: flex;
      flex-wrap: wrap;
      align-items: end;
      gap: var(--space-3);
      padding: var(--space-4);
      border: 1px solid var(--line);
      border-radius: var(--radius-lg);
      background: var(--surface);
    }
    .genre {
      display: grid;
      flex: 1 1 12rem;
      gap: var(--space-1);
      color: var(--ink-soft);
      font-size: var(--text-sm);
      font-weight: 700;
    }
    select {
      width: 100%;
      min-width: 0;
      min-height: var(--tap);
      padding: 0 var(--space-3);
      border: 1px solid var(--line);
      border-radius: var(--radius-md);
      background: var(--surface);
      color: var(--ink);
      font: inherit;
    }
    select:focus-visible {
      outline: 3px solid var(--action);
      outline-offset: 2px;
    }
    .ebook {
      display: inline-flex;
      min-height: var(--tap);
      align-items: center;
      gap: var(--space-2);
      color: var(--ink);
      font-size: var(--text-sm);
      cursor: pointer;
    }
    input {
      accent-color: var(--action);
    }
    @media (max-width: 30rem) {
      .filters {
        align-items: stretch;
      }
      .genre,
      .ebook,
      .filters > button {
        flex-basis: 100%;
        justify-content: flex-start;
      }
    }
  `,
})
export class BookFilters {
  readonly genres = input.required<readonly BookFilterGenre[]>();
  readonly selectedGenre = input<string | null>(null);
  readonly defaultGenre = input<string | null>(null);
  readonly allowAll = input(true);
  readonly ebookOnly = input(false);
  readonly filtersChange = output<BookFilterSelection>();

  protected readonly hasActiveFilters = computed(
    () => this.selectedGenre() !== this.defaultGenre() || this.ebookOnly(),
  );

  protected changeGenre(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLSelectElement) {
      this.filtersChange.emit({
        genre: target.value || null,
        ebookOnly: this.ebookOnly(),
      });
    }
  }

  protected changeEbookOnly(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      this.filtersChange.emit({
        genre: this.selectedGenre(),
        ebookOnly: target.checked,
      });
    }
  }

  protected reset(): void {
    this.filtersChange.emit({
      genre: this.defaultGenre(),
      ebookOnly: false,
    });
  }
}
