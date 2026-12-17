import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { RouterLink, type Params } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { Icon } from './icon';
import { BookCover } from './book-cover';

export type EbookAvailability = 'available' | 'borrowable' | 'unverified' | 'unavailable';

/** Ce qu'une carte livre affiche. Les fonctionnalités adaptent leurs données à ce format. */
export interface BookCardData {
  /** Identifiant du livre (contrat docs/contrat-identifiants-livres.md), utile aux actions de la page. */
  source?: string;
  sourceId?: string | null;
  title: string;
  authors: readonly string[];
  coverUrl: string | null;
  year?: number | null;
  description?: string | null;
  subjects?: readonly string[];
  ebookAvailability?: EbookAvailability;
}

/**
 * Carte livre : couverture, titre, auteurs, métadonnées optionnelles, résumé et actions projetées.
 *   <lib-book-card [book]="b" [link]="['/livre', b.sourceId]" coverAlt="…">
 *     <p context>48 notes dans les marges</p>
 *     <lib-favorite-button actions [book]="b" />
 *   </lib-book-card>
 * Le lien couvre le titre ; les boutons d'action restent indépendants. La carte reste générique :
 * c'est la page qui choisit ses actions (shared/ui ne dépend d'aucune fonctionnalité).
 */
@Component({
  selector: 'lib-book-card',
  imports: [RouterLink, TranslocoPipe, Icon, BookCover],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="cover">
      <lib-book-cover
        [src]="book().coverUrl"
        [title]="book().title"
        [alt]="coverAlt()"
        [width]="null"
      />
      @if (book().description || quickActions()) {
        <button
          class="summary-toggle"
          type="button"
          [attr.aria-expanded]="expanded()"
          [attr.aria-label]="toggleLabel() | transloco"
          (click)="toggleSummary()"
        >
          <lib-icon name="book-open" [size]="20" />
        </button>
      }
      @if (book().description; as description) {
        <div class="summary" [class.summary--expanded]="expanded()">
          <p class="summary-label">{{ 'lib20.bookCard.summary' | transloco }}</p>
          <p>{{ description }}</p>
        </div>
      }
    </div>
    <div class="body">
      <h3 class="title">
        @if (link(); as target) {
          <a [routerLink]="target" [queryParams]="queryParams()">{{ book().title }}</a>
        } @else {
          {{ book().title }}
        }
      </h3>
      @if (meta()) {
        <p class="meta">{{ meta() }}</p>
      }
      @if (genres().length) {
        <ul class="genres" [attr.aria-label]="'lib20.bookCard.genres' | transloco">
          @for (genre of genres(); track genre) {
            <li>{{ genre }}</li>
          }
        </ul>
      }
      @if (availabilityLabel(); as label) {
        <p class="availability">{{ label | transloco }}</p>
      }
      <div class="context"><ng-content select="[context]" /></div>
      <div
        class="actions"
        [class.actions--quick]="quickActions()"
        [class.actions--expanded]="expanded()"
      >
        <ng-content select="[actions]" />
      </div>
    </div>
  `,
  styles: `
    :host {
      position: relative;
      display: flex;
      min-width: 0;
      flex-direction: column;
      background: var(--surface);
      border-radius: var(--radius-lg);
      overflow: hidden;
    }
    .cover {
      position: relative;
      overflow: hidden;
      background: var(--surface-sunk);
    }
    lib-book-cover {
      width: 100%;
      transition: transform var(--duration) var(--ease-out);
    }
    .summary {
      position: absolute;
      inset: auto 0 0;
      max-height: 72%;
      overflow: auto;
      padding: var(--space-4);
      background: var(--surface);
      color: var(--ink);
      font-size: var(--text-sm);
      opacity: 0;
      transform: translateY(var(--space-3));
      visibility: hidden;
      transition:
        opacity var(--duration) var(--ease-out),
        transform var(--duration) var(--ease-out),
        visibility var(--duration);
    }
    .summary p:last-child {
      display: -webkit-box;
      overflow: hidden;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 5;
    }
    .summary-label {
      margin-bottom: var(--space-2);
      color: var(--ink-soft);
      font-size: var(--text-xs);
      font-weight: 700;
      text-transform: uppercase;
    }
    .summary--expanded {
      opacity: 1;
      transform: translateY(0);
      visibility: visible;
    }
    .summary-toggle:focus-visible,
    .title a:focus-visible {
      outline: 3px solid var(--action);
      outline-offset: 3px;
    }
    .summary-toggle {
      position: absolute;
      z-index: 1;
      inset: var(--space-3) var(--space-3) auto auto;
      display: grid;
      width: var(--tap);
      height: var(--tap);
      place-items: center;
      border: 0;
      border-radius: var(--radius-pill);
      background: var(--surface);
      color: var(--action);
      cursor: pointer;
    }
    .summary-toggle:hover {
      background: var(--action-soft);
    }
    .body {
      display: flex;
      flex: 1;
      flex-direction: column;
      gap: var(--space-2);
      min-width: 0;
      padding: var(--space-4);
    }
    .title {
      font-size: var(--text-md);
      line-height: 1.3;
      overflow-wrap: anywhere;
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      overflow: hidden;
    }
    .title a {
      color: inherit;
      text-decoration: none;
    }
    .title a:hover {
      text-decoration: underline;
    }
    .meta {
      font-size: var(--text-sm);
      color: var(--ink-soft);
    }
    .genres {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-1);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .genres li {
      max-width: 100%;
      padding: var(--space-1) var(--space-2);
      overflow: hidden;
      border-radius: var(--radius-pill);
      background: var(--surface-sunk);
      color: var(--ink-soft);
      font-size: var(--text-xs);
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .availability {
      color: var(--ink-soft);
      font-size: var(--text-xs);
    }
    .context {
      font-size: var(--text-xs);
    }
    .context:empty,
    .actions:empty {
      display: none;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      margin-top: auto;
      padding-top: var(--space-2);
    }
    .actions--quick {
      min-height: var(--tap);
      opacity: 0;
      pointer-events: none;
      transform: translateY(var(--space-2));
      visibility: hidden;
      transition:
        opacity var(--duration) var(--ease-out),
        transform var(--duration) var(--ease-out),
        visibility var(--duration);
    }
    .actions--quick.actions--expanded {
      opacity: 1;
      pointer-events: auto;
      transform: translateY(0);
      visibility: visible;
    }
    @media (hover: hover) and (pointer: fine) {
      :host(:hover) .summary,
      :host(:focus-within) .summary {
        opacity: 1;
        transform: translateY(0);
        visibility: visible;
      }
      :host(:hover) .actions--quick,
      :host(:focus-within) .actions--quick {
        opacity: 1;
        pointer-events: auto;
        transform: translateY(0);
        visibility: visible;
      }
      :host(:hover) lib-book-cover {
        transform: scale(1.02);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .summary,
      .actions--quick,
      lib-book-cover {
        transition: none;
        transform: none;
      }
    }
  `,
})
export class BookCard {
  readonly book = input.required<BookCardData>();
  /** Destination du titre (commands du routerLink), ou null pour une carte non cliquable. */
  readonly link = input<readonly (string | number)[] | null>(null);
  readonly queryParams = input<Params | null>(null);
  readonly coverAlt = input.required<string>();
  readonly quickActions = input(false);
  protected readonly expanded = signal(false);

  protected readonly toggleLabel = computed(() => {
    const hasSummary = !!this.book().description;
    if (this.expanded()) {
      return hasSummary ? 'lib20.bookCard.hideSummary' : 'lib20.bookCard.hideActions';
    }
    return hasSummary ? 'lib20.bookCard.showSummary' : 'lib20.bookCard.showActions';
  });

  protected readonly meta = computed(() => {
    const { authors, year } = this.book();
    const who = authors.filter(Boolean).join(', ');
    return who && year ? `${who} · ${year}` : who || (year ? String(year) : '');
  });
  protected readonly genres = computed(() => {
    const seen = new Set<string>();
    return (this.book().subjects ?? [])
      .map((genre) => genre.trim())
      .filter((genre) => {
        const key = genre.toLowerCase();
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, 3);
  });
  protected readonly availabilityLabel = computed(() => {
    switch (this.book().ebookAvailability) {
      case 'available':
        return 'lib20.bookCard.ebookAvailable';
      case 'borrowable':
        return 'lib20.bookCard.ebookBorrowable';
      case 'unavailable':
        return 'lib20.bookCard.ebookUnavailable';
      case 'unverified':
        return 'lib20.bookCard.ebookUnverified';
      default:
        return null;
    }
  });

  protected toggleSummary(): void {
    this.expanded.update((value) => !value);
  }
}
