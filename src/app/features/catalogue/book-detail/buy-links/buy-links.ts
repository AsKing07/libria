import { ChangeDetectionStrategy, Component, inject, input, resource } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { LanguageService } from '../../../../core/i18n/language.service';
import { Icon } from '../../../../shared/ui';
import { BuyLinksService } from './buy-links.service';

/** LIB-21 : liens vers des librairies. N'affiche rien tant qu'aucun ISBN n'est connu. */
@Component({
  selector: 'lib-buy-links',
  imports: [TranslocoPipe, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './buy-links.html',
  styleUrl: './buy-links.scss',
})
export class BuyLinks {
  /** Identifiant Open Library de l'œuvre (OL…W). */
  readonly sourceId = input.required<string>();
  protected readonly language = inject(LanguageService);
  private readonly service = inject(BuyLinksService);

  /** Relancé à chaque changement de livre ou de langue ; une réponse dépassée est ignorée. */
  protected readonly offer = resource({
    params: () => ({ sourceId: this.sourceId(), locale: this.language.locale() }),
    loader: ({ params }) => this.service.find(params.sourceId, params.locale),
  });

  /** Nom d'une langue dans la langue de l'interface (« anglais », "English"). */
  protected languageName(code: string): string {
    return new Intl.DisplayNames([this.language.locale()], { type: 'language' }).of(code) ?? code;
  }
}
