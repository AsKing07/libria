import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  resource,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { LanguageService } from '../../../core/i18n/language.service';
import { Button, Icon } from '../../../shared/ui';
import type { BookDetail } from '../../catalogue/book-detail/book-detail.model';
import { GutenbergService } from '../gutenberg/gutenberg.service';
import { ReadingStore } from '../reading.store';

/**
 * LIB-23 : boutons « Lire » de la fiche. Le texte libre de droits s'ouvre dans Libria ; sinon on
 * garde le lien vers Open Library (emprunt ou aperçu).
 */
@Component({
  selector: 'lib-read-links',
  imports: [NgTemplateOutlet, RouterLink, TranslocoPipe, Button, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './read-links.html',
  styleUrl: './read-links.scss',
})
export class ReadLinks {
  readonly book = input.required<BookDetail>();
  protected readonly language = inject(LanguageService);
  private readonly gutenberg = inject(GutenbergService);
  private readonly store = inject(ReadingStore);

  /** Relancé à chaque changement de livre ou de langue ; une réponse dépassée est ignorée. */
  protected readonly found = resource({
    params: () => ({ book: this.book(), locale: this.language.locale() }),
    loader: ({ params }) => this.gutenberg.find(params.book, params.locale),
  });
  /** Vrai dès que le livre peut se lire dans Libria : la fiche l'affiche dans les formats. */
  readonly available = computed(() => Boolean(this.found.value()));

  protected readonly texts = computed(() =>
    (this.found.value()?.texts ?? []).map((text) => ({
      ...text,
      percent: Math.floor(this.store.position(text.id)?.percent ?? 0),
    })),
  );
  /** Emprunt ou aperçu, connu dès l'affichage de la fiche : inutile d'attendre la recherche. */
  protected readonly onOpenLibrary = computed(() => {
    const { ebook, preview } = this.book().formats;
    return ebook === 'available' || preview === 'available';
  });
  protected readonly openLibraryUrl = computed(
    () => `https://openlibrary.org/works/${this.book().sourceId}`,
  );

  /** Nom d'une langue dans la langue de l'interface (« anglais », "English"). */
  protected languageName(code: string): string {
    return new Intl.DisplayNames([this.language.locale()], { type: 'language' }).of(code) ?? code;
  }
}
