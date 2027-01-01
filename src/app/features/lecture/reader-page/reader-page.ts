import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  afterRenderEffect,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { Button, ErrorState, Icon } from '../../../shared/ui';
import { FONT_SIZES, ReadingStore } from '../reading.store';
import type { ChapterStyle } from './epub-chapter';
import { EpubEngine, type Chapter, type PageLocation } from './epub-engine';
import { EpubFileError, EpubFileService, type EpubFileErrorKind } from './epub-file.service';

type ReaderState =
  { type: 'loading' } | { type: 'ready' } | { type: EpubFileErrorKind | 'unreadable' };

const NEXT_KEYS = ['ArrowRight', 'PageDown', ' '];
const PREVIOUS_KEYS = ['ArrowLeft', 'PageUp'];

/** LIB-23 : lecteur d'ebooks. Pages, sommaire, taille du texte, mode nuit, reprise à la dernière page. */
@Component({
  selector: 'lib-reader-page',
  imports: [RouterLink, TranslocoPipe, Button, ErrorState, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.theme-night]': 'prefs().night',
    '(document:keydown)': 'onKey($event)',
  },
  templateUrl: './reader-page.html',
  styleUrl: './reader-page.scss',
})
export default class ReaderPage {
  /** Œuvre Open Library (OL…W), pour revenir à la fiche. */
  readonly id = input.required<string>();
  /** Numéro du texte chez Project Gutenberg. */
  readonly texte = input.required<string>();

  private readonly files = inject(EpubFileService);
  private readonly store = inject(ReadingStore);
  private readonly root = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly book = viewChild.required<ElementRef<HTMLElement>>('book');
  private readonly chaptersDialog =
    viewChild.required<ElementRef<HTMLDialogElement>>('chaptersDialog');
  private readonly settingsDialog =
    viewChild.required<ElementRef<HTMLDialogElement>>('settingsDialog');
  private readonly aboutDialog = viewChild.required<ElementRef<HTMLDialogElement>>('aboutDialog');
  private readonly dialogs = {
    chapters: this.chaptersDialog,
    settings: this.settingsDialog,
    about: this.aboutDialog,
  };

  protected readonly prefs = this.store.prefs;
  protected readonly sizes = FONT_SIZES;
  protected readonly state = signal<ReaderState>({ type: 'loading' });
  /** Part téléchargée, de 0 à 100 ; null quand la taille est inconnue. */
  protected readonly downloaded = signal<number | null>(null);
  protected readonly illustrated = signal(true);
  protected readonly location = signal<PageLocation | null>(null);
  protected readonly percent = computed(() => Math.floor(this.location()?.position.percent ?? 0));
  protected readonly engine = signal<EpubEngine | null>(null);
  protected readonly gutenbergUrl = computed(
    () => `https://www.gutenberg.org/ebooks/${this.texte()}`,
  );
  private readonly abort = new AbortController();
  private appliedStyle = '';

  constructor() {
    afterNextRender(() => void this.open());
    // Après l'affichage : les couleurs se lisent sur la page une fois le thème posé.
    afterRenderEffect(() => {
      const engine = this.engine();
      const style = this.style();
      if (!engine || JSON.stringify(style) === this.appliedStyle) return;
      this.appliedStyle = JSON.stringify(style);
      void engine.setStyle(style);
    });
    inject(DestroyRef).onDestroy(() => {
      this.abort.abort();
      this.engine()?.destroy();
    });
  }

  protected async open(): Promise<void> {
    const id = /^\d{1,6}$/.test(this.texte()) ? Number(this.texte()) : null;
    if (id === null) {
      this.state.set({ type: 'unavailable' });
      return;
    }
    this.state.set({ type: 'loading' });
    this.downloaded.set(null);
    const signal = this.abort.signal;
    try {
      const file = await this.files.load(id, signal, (ratio) =>
        this.downloaded.set(Math.round(ratio * 100)),
      );
      if (signal.aborted) return;
      this.illustrated.set(file.illustrated);
      const style = this.style();
      const engine = await EpubEngine.open(this.book().nativeElement, file.data, {
        style,
        position: this.store.position(id),
        onLocation: (location) => {
          this.location.set(location);
          this.store.savePosition(id, location.position);
        },
        onKey: (event) => this.onKey(event),
        onSwipe: (direction) => (direction > 0 ? this.next() : this.previous()),
      });
      if (signal.aborted) {
        engine.destroy();
        return;
      }
      this.appliedStyle = JSON.stringify(style);
      this.engine.set(engine);
      this.state.set({ type: 'ready' });
    } catch (error) {
      if (signal.aborted) return;
      if (error instanceof EpubFileError) {
        this.state.set({ type: error.kind });
        return;
      }
      console.error('[lecture]', error);
      // La position enregistrée peut être en cause : le prochain essai repartira du début.
      this.store.forgetPosition(id);
      this.state.set({ type: 'unreadable' });
    }
  }

  protected next(): void {
    void this.engine()?.next();
  }

  protected previous(): void {
    void this.engine()?.previous();
  }

  protected goTo(chapter: Chapter): void {
    this.dialogs.chapters().nativeElement.close();
    void this.engine()?.goTo(chapter.href);
  }

  protected resizeText(direction: -1 | 1): void {
    const size = this.prefs().fontSize + direction * FONT_SIZES.step;
    if (size < FONT_SIZES.min || size > FONT_SIZES.max) return;
    this.store.setPrefs({ fontSize: size });
  }

  protected setNight(night: boolean): void {
    this.store.setPrefs({ night });
  }

  protected show(dialog: keyof ReaderPage['dialogs']): void {
    this.dialogs[dialog]().nativeElement.showModal();
  }

  /** Un clic sur le fond (le <dialog> lui-même, pas son contenu) ferme le panneau. */
  protected closeOnBackdrop(event: Event): void {
    if (event.target instanceof HTMLDialogElement) event.target.close();
  }

  protected onKey(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    if (Object.values(this.dialogs).some((dialog) => dialog().nativeElement.open)) return;
    const backwards = PREVIOUS_KEYS.includes(event.key) || (event.key === ' ' && event.shiftKey);
    if (!backwards && !NEXT_KEYS.includes(event.key)) return;
    // Espace sur un bouton ou un lien garde son rôle habituel.
    if (event.key === ' ' && (event.target as Element | null)?.closest?.('button, a')) return;
    event.preventDefault();
    if (event.repeat && this.engine()?.busy) return;
    if (backwards) this.previous();
    else this.next();
  }

  private style(): ChapterStyle {
    const { fontSize, night } = this.prefs();
    const css = getComputedStyle(this.root);
    const color = (name: string): string => css.getPropertyValue(name).trim();
    return {
      fontSize,
      night,
      paper: color('--surface'),
      ink: color('--ink'),
      link: color('--action'),
    };
  }
}
