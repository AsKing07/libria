import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink, type Params } from '@angular/router';
import { BookCover } from './book-cover';
import { FavoriteButton } from '../../features/favoris/favorite-button/favorite-button';
import { workId } from '../../features/favoris/favorites.service';

/** Ce qu'une carte livre affiche. Les fonctionnalités adaptent leurs données à ce format. */
export interface BookCardData {
  source?: string;
  sourceId?: string;
  title: string;
  authors: readonly string[];
  coverUrl: string | null;
  year?: number | null;
}

/**
 * Carte livre : le mobilier est toujours le même (couverture, titre, auteurs, une ligne de contexte, actions).
 *   <lib-book-card [book]="b" [link]="['/livre', b.sourceId]" coverAlt="…">
 *     <p context>48 notes dans les marges</p>
 *     <!-- Le cœur est automatique avec source et sourceId. -->
 *   </lib-book-card>
 * Le lien couvre le titre ; les boutons d'action restent indépendants.
 */
@Component({
  selector: 'lib-book-card',
  imports: [RouterLink, BookCover, FavoriteButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <lib-book-cover [src]="book().coverUrl" [title]="book().title" [alt]="coverAlt()" [width]="72" />
    <div class="body">
      <h3 class="title">
        @if (link(); as target) {
          <a [routerLink]="target" [queryParams]="queryParams()">{{ book().title }}</a>
        } @else {
          {{ book().title }}
        }
      </h3>
      <p class="meta">{{ meta() }}</p>
      <div class="context"><ng-content select="[context]" /></div>
      <div class="actions">
        @if (favoriteBook(); as item) {
          <lib-favorite-button [book]="item" />
        }
        <ng-content select="[actions]" />
      </div>
    </div>
  `,
  styles: `
    :host {
      display: flex;
      gap: var(--space-4);
      padding: var(--space-4);
      background: var(--surface);
      border-radius: var(--radius-lg);
    }
    .body {
      display: flex;
      flex-direction: column;
      gap: var(--space-1);
      min-width: 0;
    }
    .title {
      font-size: var(--text-md);
      line-height: 1.3;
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
  `,
})
export class BookCard {
  protected readonly favoriteBook = computed(() => {
    const book = this.book();
    const { source, sourceId } = book;
    if (!source || !sourceId || !workId({ source, sourceId })) return null;
    return { ...book, source, sourceId };
  });
  readonly book = input.required<BookCardData>();
  /** Destination du titre (commands du routerLink), ou null pour une carte non cliquable. */
  readonly link = input<readonly (string | number)[] | null>(null);
  readonly queryParams = input<Params | null>(null);
  readonly coverAlt = input.required<string>();

  protected readonly meta = computed(() => {
    const { authors, year } = this.book();
    const who = authors.join(', ');
    return year ? `${who} · ${year}` : who;
  });
}
