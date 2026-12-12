import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export interface Reader {
  username: string;
  avatarUrl: string | null;
}

/**
 * Présence des autres lecteurs : pastilles d'avatars superposées et une ligne de compte.
 *   <lib-reader-stack [readers]="r" [label]="'@lina, @tom.r et 212 lecteurs'" />
 * Sans photo, une initiale sur fond neutre : pas de couleur décorative.
 */
@Component({
  selector: 'lib-reader-stack',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="avatars" aria-hidden="true">
      @for (r of shown(); track r.username) {
        @if (r.avatarUrl) {
          <img [src]="r.avatarUrl" alt="" />
        } @else {
          <span class="initial">{{ r.username.charAt(0).toUpperCase() }}</span>
        }
      }
    </span>
    <span class="label num">{{ label() }}</span>
  `,
  styles: `
    :host {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      font-size: var(--text-sm);
      color: var(--ink-soft);
    }
    .avatars {
      display: flex;
    }
    img,
    .initial {
      width: 1.5rem;
      height: 1.5rem;
      border-radius: 50%;
      border: 2px solid var(--surface);
      margin-left: -0.5rem;
      object-fit: cover;
    }
    .avatars > :first-child {
      margin-left: 0;
    }
    .initial {
      display: grid;
      place-items: center;
      background: var(--surface-sunk);
      color: var(--ink);
      font-size: 0.6875rem;
      font-weight: 800;
    }
  `,
})
export class ReaderStack {
  readonly readers = input.required<readonly Reader[]>();
  /** Phrase déjà traduite, par ex. « @lina, @tom.r et 212 lecteurs ». */
  readonly label = input.required<string>();
  readonly max = input(3);

  protected readonly shown = computed(() => this.readers().slice(0, this.max()));
}
