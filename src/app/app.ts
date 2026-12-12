import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { environment } from '../environments/environment';
import { LanguageService, type Locale } from './core/i18n/language.service';
import { OfflineBanner } from './shared/offline-banner/offline-banner';

@Component({
  selector: 'lib-root',
  imports: [RouterOutlet, TranslocoPipe, OfflineBanner],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected readonly language = inject(LanguageService);
  protected readonly locales = environment.locales;

  protected switchTo(locale: Locale): void {
    this.language.use(locale);
  }
}
