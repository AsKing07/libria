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
  templateUrl: './catalogue-page.html',
  styleUrl: './catalogue-page.scss',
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
