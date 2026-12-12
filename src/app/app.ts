import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { environment } from '../environments/environment';
import { CurrentUserStore } from './core/access/current-user.store';
import { LanguageService, type Locale } from './core/i18n/language.service';
import { OfflineBanner } from './shared/offline-banner/offline-banner';
import { Icon, type IconName } from './shared/ui';

interface NavItem {
  path: string;
  label: string;
  icon: IconName;
}

@Component({
  selector: 'lib-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, TranslocoPipe, OfflineBanner, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected readonly language = inject(LanguageService);
  protected readonly user = inject(CurrentUserStore);
  protected readonly locales = environment.locales;

  /** Les 5 espaces de Libria. Une fonctionnalité pas encore livrée affiche la page « à venir ». */
  protected readonly nav: readonly NavItem[] = [
    { path: '/', label: 'nav.catalogue', icon: 'search' },
    { path: '/decouvrir', label: 'nav.discover', icon: 'compass' },
    { path: '/bibliotheque', label: 'nav.library', icon: 'library' },
    { path: '/groupes', label: 'nav.groups', icon: 'users' },
    { path: '/profil', label: 'nav.profile', icon: 'user' },
  ];

  /** Nom de la langue dans cette langue (« Français », « English », « Español »…). */
  protected nativeName(locale: Locale): string {
    const name = new Intl.DisplayNames([locale], { type: 'language' }).of(locale) ?? locale;
    return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1);
  }

  protected onLanguageSelect(event: Event): void {
    if (event.target instanceof HTMLSelectElement) this.language.useCode(event.target.value);
  }

  protected switchTo(locale: Locale): void {
    this.language.use(locale);
  }
}
