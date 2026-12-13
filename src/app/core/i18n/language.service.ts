import { Injectable, inject, signal } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { environment } from '../../../environments/environment';

export type Locale = (typeof environment.locales)[number];
const STORAGE_KEY = 'libria.locale';

const isLocale = (value: unknown): value is Locale =>
  typeof value === 'string' && (environment.locales as readonly string[]).includes(value);

/** Langue de l'interface (FR par défaut), mémorisée dans le navigateur. */
@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly transloco = inject(TranslocoService);
  private readonly _locale = signal<Locale>(environment.defaultLocale);
  readonly locale = this._locale.asReadonly();

  init(): void {
    const saved: unknown =
      typeof localStorage === 'undefined' ? null : localStorage.getItem(STORAGE_KEY);
    this.use(isLocale(saved) ? saved : environment.defaultLocale);
  }

  /** Pour un <select> : ignore toute valeur qui n'est pas une langue prise en charge. */
  useCode(code: string): void {
    if (isLocale(code)) this.use(code);
  }

  use(locale: Locale): void {
    this._locale.set(locale);
    this.transloco.setActiveLang(locale);
    document.documentElement.lang = locale;
    localStorage.setItem(STORAGE_KEY, locale);
  }
}
