import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { CurrentUserStore } from '../../core/access/current-user.store';
import { Field, Mark, type Reader, TraceCard } from '../../shared/ui';

/**
 * Accueil provisoire. La recherche (LIB-18) remplace le champ désactivé ;
 * la trace d'exemple sera remplacée par les vrais surlignages (epic Annotations).
 */
@Component({
  selector: 'lib-catalogue-page',
  imports: [TranslocoPipe, Field, Mark, TraceCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="sr-only">{{ 'catalogue.title' | transloco }}</h1>
    @if (user.profile(); as me) {
      <p class="greeting">
        {{ 'catalogue.greeting' | transloco: { name: me.display_name ?? '@' + me.username } }}
      </p>
    }
    <lib-field
      [label]="'catalogue.searchLabel' | transloco"
      inputId="recherche"
      [hint]="'catalogue.comingSoon' | transloco"
    >
      <input
        id="recherche"
        type="search"
        aria-describedby="recherche-msg"
        disabled
        [placeholder]="'catalogue.searchPlaceholder' | transloco"
      />
    </lib-field>

    <section aria-labelledby="surligne">
      <h2 id="surligne">
        {{ 'catalogue.highlighted' | transloco }}
        <span class="example">{{ 'catalogue.example' | transloco }}</span>
      </h2>
      <lib-trace-card
        [readers]="exampleReaders"
        [readersLabel]="'catalogue.exampleReaders' | transloco"
        book="Le Comte de Monte-Cristo · Alexandre Dumas"
      >
        « Il n’y a ni bonheur ni malheur en ce monde, il y a
        <mark libMark>la comparaison d’un état à un autre</mark>, voilà tout. »
      </lib-trace-card>
    </section>
  `,
  styles: `
    /* Page large (future grille de cartes, LIB-20) ; recherche et texte restent à largeur de lecture. */
    :host {
      display: block;
    }
    .greeting,
    lib-field,
    section {
      max-width: var(--content-narrow);
    }
    .greeting {
      margin: 0 0 var(--space-4);
      font-size: var(--text-lg);
      font-weight: 800;
    }
    section {
      margin-top: var(--space-6);
    }
    h2 {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      margin-bottom: var(--space-3);
    }
    .example {
      padding: 2px var(--space-2);
      border-radius: var(--radius-pill);
      background: var(--surface-sunk);
      color: var(--ink-soft);
      font-size: var(--text-xs);
      font-weight: 700;
    }
  `,
})
export default class CataloguePage {
  protected readonly user = inject(CurrentUserStore);
  /** Lecteurs fictifs, signalés « Exemple » à l'écran (aucun chiffre d'usage réel n'est inventé). */
  protected readonly exampleReaders: readonly Reader[] = [
    { username: 'lina', avatarUrl: null },
    { username: 'tom.r', avatarUrl: null },
    { username: 'soraya', avatarUrl: null },
  ];
}
