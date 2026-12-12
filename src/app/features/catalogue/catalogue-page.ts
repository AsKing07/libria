import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

/** Page d'accueil provisoire ; remplacée par la recherche de livres (LIB-18). */
@Component({
  selector: 'lib-catalogue-page',
  imports: [TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>{{ 'catalogue.title' | transloco }}</h1>
    <p>{{ 'catalogue.intro' | transloco }}</p>
    <p class="muted">{{ 'catalogue.comingSoon' | transloco }}</p>
  `,
  styles: `
    .muted {
      color: var(--muted);
    }
  `,
})
export default class CataloguePage {}
