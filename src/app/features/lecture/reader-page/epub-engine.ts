import type { ReadingPosition } from '../reading.store';
import { finishChapter, sanitizeChapter, type ChapterStyle } from './epub-chapter';
import { EpubFileError } from './epub-file.service';
import { isCfi, readingPercent, swipeDirection, type SwipePoint } from './reading-progress';

/*
 * Seul fichier qui connaît epub.js (0.3.93, version figée). La bibliothèque est peu maintenue et ses
 * types sont incomplets : on décrit ici la partie utilisée, membres internes compris.
 * Ses raccourcis (themes.fontSize, position brute) perdent la page lue : on ne les emploie pas.
 */
interface EpubCfi {
  toRange(doc: Document): Range | null;
}
interface EpubModule {
  default: () => EpubBook;
  EpubCFI: new (cfi: string) => EpubCfi;
}
interface EpubHook<T extends unknown[]> {
  register(task: (...args: T) => void): void;
}
interface EpubSection {
  index: number;
  href: string;
  url: string;
  document: Document;
  output: string;
  load(request: unknown): Promise<unknown>;
}
interface NavItem {
  href: string;
  label: string;
  subitems?: NavItem[];
}
interface EpubBook {
  open(data: ArrayBuffer, type: 'binary'): Promise<unknown>;
  ready: Promise<unknown>;
  load: (path: string) => Promise<unknown>;
  packaging: { metadata: { title?: string; language?: string; modified_date?: string } };
  navigation?: { toc: NavItem[] };
  spine: {
    spineItems: EpubSection[];
    get(target: string | number): EpubSection | null;
    hooks: { content: EpubHook<[Document]>; serialize: EpubHook<[string, EpubSection]> };
  };
  archive?: {
    urlCache?: Record<string, string>;
    zip?: { files?: Record<string, { _data?: { uncompressedSize?: number } } | undefined> };
  };
  resources?: { replacementUrls?: string[] };
  renderTo(element: HTMLElement, options: Record<string, unknown>): EpubRendition;
  destroy(): void;
}
interface EpubContents {
  sectionIndex: number;
  document: Document;
  window: Window;
  range(cfi: string): Range | null;
  cfiFromRange(range: Range): string;
  cfiFromNode(node: Node): string;
}
interface EpubLocation {
  start: {
    index: number;
    href: string;
    cfi: string;
    displayed: { page: number; total: number };
  };
  atStart?: boolean;
  atEnd?: boolean;
}
interface EpubRendition {
  location?: EpubLocation;
  manager?: {
    container: HTMLElement;
    layout: { delta: number };
    stage?: { orientationChangeFunc?: EventListener };
  };
  hooks: { content: EpubHook<[EpubContents]> };
  /** File interne : une tâche y attend la fin des affichages déjà demandés. */
  q: { enqueue(task: () => void): Promise<unknown> };
  display(target?: string | number): Promise<unknown>;
  next(): Promise<unknown>;
  prev(): Promise<unknown>;
  clear(): void;
  resize(width: number, height: number, cfi?: string): void;
  reportLocation(): Promise<unknown>;
  getContents(): EpubContents[];
  getRange(cfi: string): Range | null;
  on(event: string, listener: (...args: never[]) => void): void;
  off(event: string, listener: (...args: never[]) => void): void;
}

export interface Chapter {
  label: string;
  href: string;
  depth: number;
}

export interface PageLocation {
  position: ReadingPosition;
  chapter: Chapter | null;
  /** Page dans le chapitre, à partir de 1. */
  page: number;
  pages: number;
  atStart: boolean;
  atEnd: boolean;
}

export interface EngineOptions {
  style: ChapterStyle;
  position: ReadingPosition | null;
  onLocation: (location: PageLocation) => void;
  onKey: (event: KeyboardEvent) => void;
  onSwipe: (direction: -1 | 1) => void;
}

const DISPLAY_TIMEOUT_MS = 15_000;
const RELOCATED_TIMEOUT_MS = 1_500;
const RESIZE_DELAY_MS = 150;
const SNAP_DELAY_MS = 100;

/** Livre ouvert dans un élément de la page : pagination, sommaire, réglages et position. */
export class EpubEngine {
  readonly chapters: readonly Chapter[];
  readonly title: string;
  readonly language: string;

  private readonly rendition: EpubRendition;
  private readonly chapterSizes: readonly number[];
  private readonly resizeObserver: ResizeObserver;
  /** Élément propre à ce livre : un livre fermé n'efface pas celui qui le remplace. */
  private readonly host: HTMLElement;
  /** Dernière taille appliquée. */
  private size: { width: number; height: number };
  /**
   * Premier caractère visible de la page choisie par le lecteur. Un changement de taille, de couleurs
   * ou de fenêtre réaffiche ce point sans le déplacer : sinon la position dérive à chaque réglage.
   */
  private anchor: string | null = null;
  private keepAnchor = true;
  private queue: Promise<void> = Promise.resolve();
  private pending = 0;
  private resizeTimer: ReturnType<typeof setTimeout> | undefined;
  private snapTimer: ReturnType<typeof setTimeout> | undefined;
  private destroyed = false;

  static async open(
    host: HTMLElement,
    data: ArrayBuffer,
    options: EngineOptions,
  ): Promise<EpubEngine> {
    // Hors connexion ou après une mise en ligne : le livre n'y est pour rien, on garde sa copie.
    const epub = (await import('epubjs').catch(() => {
      throw new EpubFileError('network');
    })) as unknown as EpubModule;
    const book = epub.default();
    let engine: EpubEngine | null = null;
    try {
      await withTimeout(book.open(data, 'binary'));
      await withTimeout(book.ready);
      engine = new EpubEngine(epub, book, host, options);
      await withTimeout(engine.start(options.position));
      return engine;
    } catch (error) {
      if (engine) engine.destroy();
      else book.destroy();
      throw error;
    }
  }

  private constructor(
    private readonly epub: EpubModule,
    private readonly book: EpubBook,
    parent: HTMLElement,
    private readonly options: EngineOptions,
  ) {
    const host = parent.ownerDocument.createElement('div');
    host.style.height = '100%';
    parent.append(host);
    this.host = host;
    this.size = { width: host.clientWidth, height: host.clientHeight };

    const metadata = book.packaging.metadata;
    this.title = metadata.title?.trim() ?? '';
    this.language = metadata.language?.trim() ?? '';
    this.chapters = flattenChapters(book.navigation?.toc ?? []);
    const files = book.archive?.zip?.files ?? {};
    this.chapterSizes = book.spine.spineItems.map(
      (section) => files[decodeURIComponent(section.url.slice(1))]?._data?.uncompressedSize ?? 0,
    );

    book.spine.hooks.content.register((doc) => sanitizeChapter(doc, this.language));
    // Appelé à chaque affichage (contrairement au précédent) : les réglages courants s'appliquent.
    book.spine.hooks.serialize.register((_html, section) => {
      section.output = finishChapter(section.output, this.options.style);
    });

    this.rendition = book.renderTo(host, {
      ...this.size,
      flow: 'paginated',
      spread: 'auto',
      minSpreadWidth: 900,
      // Sans cela, Safari ne transmet ni clic ni touche depuis le livre (voir epub-chapter.ts).
      allowScriptedContent: true,
      resizeOnOrientationChange: false,
    });
    this.rendition.on('relocated', () => this.relocated());
    this.rendition.on('rendered', (_section: EpubSection, view: { iframe?: HTMLIFrameElement }) => {
      if (view.iframe) view.iframe.title = this.title;
    });
    this.rendition.hooks.content.register((contents) => this.listen(contents));

    this.resizeObserver = new ResizeObserver(() => {
      clearTimeout(this.resizeTimer);
      this.resizeTimer = setTimeout(() => void this.resize(), RESIZE_DELAY_MS);
    });
  }

  /** Une page est en train de tourner : une touche gardée enfoncée attend, au lieu de s'accumuler. */
  get busy(): boolean {
    return this.pending > 0;
  }

  next(): Promise<void> {
    return this.move(() => (this.rendition.location?.atEnd ? null : this.rendition.next()));
  }

  previous(): Promise<void> {
    return this.move(() => (this.rendition.location?.atStart ? null : this.rendition.prev()));
  }

  /** Ouvre un chapitre du sommaire. Une entrée qui ne mène nulle part laisse la page en place. */
  goTo(href: string): Promise<void> {
    return this.move(() => (this.book.spine.get(href) ? this.displayOrStay(href) : null));
  }

  setStyle(style: ChapterStyle): Promise<void> {
    return this.stay(async () => {
      this.options.style = style;
      this.rendition.clear();
      await this.displayOrStay(this.anchor ?? undefined);
    });
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    clearTimeout(this.resizeTimer);
    clearTimeout(this.snapTimer);
    this.resizeObserver.disconnect();
    // epub.js oublie ces deux nettoyages ; les adresses se lisent avant destroy(), qui vide les listes.
    const urls = [
      ...Object.values(this.book.archive?.urlCache ?? {}),
      ...(this.book.resources?.replacementUrls ?? []),
    ];
    const orientation = this.rendition.manager?.stage?.orientationChangeFunc;
    if (orientation) window.removeEventListener('orientationchange', orientation);
    this.book.destroy();
    for (const url of new Set(urls)) if (url) URL.revokeObjectURL(url);
    this.host.remove();
  }

  /**
   * Quand un chapitre ne se charge pas, epub.js l'annonce par un évènement mais ne termine jamais
   * l'affichage : la file resterait bloquée, page blanche. On revient alors à la page précédente.
   */
  private async displayOrStay(target: string | undefined): Promise<void> {
    const previous = this.anchor;
    let listener: () => void = () => undefined;
    const failed = new Promise<true>((resolve) => {
      listener = () => resolve(true);
    });
    this.rendition.on('displayerror', listener);
    try {
      const shown = this.rendition.display(target).then(
        () => false,
        () => true,
      );
      if (!(await Promise.race([shown, failed]))) return;
      console.error('[lecture] chapitre illisible', target);
      // Ce nouvel appel débloque aussi la file interne d'epub.js.
      if (previous && previous !== target) {
        this.anchor = previous;
        this.keepAnchor = true;
        await withTimeout(this.rendition.display(previous));
      }
    } finally {
      if (!this.destroyed) this.rendition.off('displayerror', listener);
    }
  }

  /** Affiche la première page, ou reprend à la position enregistrée. */
  private async start(position: ReadingPosition | null): Promise<void> {
    if (position && (await this.isValid(position))) {
      this.anchor = position.cfi;
      await this.settle(() => this.rendition.display(position.cfi ?? undefined));
      await this.alignAnchor();
    } else {
      this.keepAnchor = false;
      const chapter = position && this.book.spine.get(position.spineIndex) ? position : null;
      await this.settle(() => this.rendition.display(chapter?.spineIndex));
      if (chapter) await this.goToFraction(chapter.fraction);
    }
    this.resizeObserver.observe(this.host);
    this.rendition.manager?.container.addEventListener('scroll', () => {
      clearTimeout(this.snapTimer);
      this.snapTimer = setTimeout(() => this.snapToPage(), SNAP_DELAY_MS);
    });
  }

  /**
   * epub.js reste bloqué, page blanche, sur une position qui n'existe plus dans le livre. On la
   * vérifie donc avant, et on la refuse si le fichier a été régénéré depuis par Gutenberg.
   */
  private async isValid(position: ReadingPosition): Promise<boolean> {
    if (!isCfi(position.cfi) || position.modified !== this.modified) return false;
    try {
      const section = this.book.spine.get(position.cfi);
      if (!section) return false;
      await section.load(this.book.load.bind(this.book));
      return new this.epub.EpubCFI(position.cfi).toRange(section.document) !== null;
    } catch {
      return false;
    }
  }

  private get modified(): string | null {
    return this.book.packaging.metadata.modified_date ?? null;
  }

  /** Reprise approchée, quand l'adresse exacte n'est plus valable. */
  private async goToFraction(fraction: number): Promise<void> {
    const manager = this.rendition.manager;
    if (!manager) return;
    const { container, layout } = manager;
    const pages = Math.max(1, Math.round(container.scrollWidth / layout.delta));
    await this.settle(() => {
      container.scrollLeft = Math.min(pages - 1, Math.floor(fraction * pages)) * layout.delta;
      return this.rendition.reportLocation();
    });
  }

  /** epub.js s'arrête parfois une page avant l'ancre, quand elle est tout en haut d'une page. */
  private async alignAnchor(): Promise<void> {
    const manager = this.rendition.manager;
    if (!manager || !this.anchor) return;
    const range = this.rendition.getRange(this.anchor)?.cloneRange();
    const node = range?.startContainer;
    const box = range && node ? anchorBox(range, node) : undefined;
    if (!box) return;
    const { container, layout } = manager;
    const left = Math.floor((box.left + 1) / layout.delta) * layout.delta;
    if (Math.abs(left - container.scrollLeft) < 1) return;
    await this.settle(() => {
      container.scrollLeft = left;
      return this.rendition.reportLocation();
    });
  }

  private resize(): Promise<void> {
    const { clientWidth, clientHeight } = this.host;
    if (!clientWidth || !clientHeight) return Promise.resolve();
    // Le ResizeObserver se déclenche dès son branchement : rien n'a changé, epub.js ne répondrait pas.
    if (clientWidth === this.size.width && clientHeight === this.size.height) {
      return Promise.resolve();
    }
    this.size = { width: clientWidth, height: clientHeight };
    return this.stay(() => {
      this.rendition.resize(clientWidth, clientHeight, this.anchor ?? undefined);
      return this.rendition.q.enqueue(() => undefined);
    });
  }

  /** Déplacement voulu par le lecteur : la position suit. */
  private move(action: () => Promise<unknown> | null): Promise<void> {
    return this.enqueue(async () => {
      this.keepAnchor = false;
      await this.settle(action);
    });
  }

  /** Nouvelle mise en page : le lecteur reste au même endroit du texte. */
  private stay(action: () => Promise<unknown>): Promise<void> {
    return this.enqueue(async () => {
      // Jusqu'au prochain déplacement voulu : sur un gros chapitre, epub.js annonce parfois la page
      // bien après l'avoir affichée, et la position reculerait à chaque rotation.
      this.keepAnchor = true;
      await this.settle(action);
      await this.alignAnchor();
    });
  }

  /** Une opération à la fois, dans l'ordre : des appuis rapides ne se mélangent pas. */
  private enqueue(operation: () => Promise<void>): Promise<void> {
    this.pending++;
    this.queue = this.queue
      .then(async () => {
        if (!this.destroyed) await operation();
      })
      .catch((error: unknown) => {
        if (!this.destroyed) console.error('[lecture]', error);
      })
      .finally(() => this.pending--);
    return this.queue;
  }

  /** Lance une action puis attend qu'epub.js annonce la nouvelle page. null : rien à faire. */
  private async settle(action: () => Promise<unknown> | null): Promise<void> {
    let listener: () => void = () => undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const relocated = new Promise<void>((resolve) => {
      listener = resolve;
    });
    this.rendition.on('relocated', listener);
    try {
      const pending = action();
      if (!pending) return;
      await pending;
      // Le délai part une fois la page affichée : un gros chapitre peut être long à mettre en page.
      const late = new Promise<void>((resolve) => {
        timer = setTimeout(resolve, RELOCATED_TIMEOUT_MS);
      });
      await Promise.race([relocated, late]);
    } finally {
      clearTimeout(timer);
      if (!this.destroyed) this.rendition.off('relocated', listener);
    }
  }

  private relocated(): void {
    const location = this.rendition.location;
    if (!location || this.destroyed) return;
    if (!this.keepAnchor || !this.anchor) this.anchor = this.firstVisible(location);
    this.limitTabStops();
    const { index, displayed } = location.start;
    const fraction = displayed.total > 0 ? (displayed.page - 1) / displayed.total : 0;
    this.options.onLocation({
      position: {
        cfi: this.anchor,
        spineIndex: index,
        fraction: Math.min(1, Math.max(0, fraction)),
        percent: location.atEnd ? 100 : readingPercent(this.chapterSizes, index, fraction),
        modified: this.modified,
      },
      chapter: this.currentChapter(location),
      page: displayed.page,
      pages: displayed.total,
      atStart: location.atStart === true,
      atEnd: location.atEnd === true,
    });
  }

  /**
   * Le début de page donné par epub.js peut désigner l'espace avant le premier mot, resté à la fin de
   * la page précédente : y revenir reculerait d'une page. On avance jusqu'au premier caractère.
   */
  private firstVisible(location: EpubLocation): string {
    const { cfi, index } = location.start;
    try {
      const contents = this.rendition.getContents().find((item) => item.sectionIndex === index);
      const range = contents?.range(cfi);
      const node = range?.startContainer;
      if (!contents || !range || node?.nodeType !== Node.TEXT_NODE) return cfi;
      const text = node as Text;
      const offset = text.data.slice(range.startOffset).search(/\S/);
      if (offset < 0) return cfi;
      const start = text.ownerDocument.createRange();
      start.setStart(text, range.startOffset + offset);
      start.setEnd(text, range.startOffset + offset + 1);
      const box = start.getClientRects()[0];
      // Page sans texte : epub.js donne un texte voisin. Une illustration sert alors de repère.
      if (!box || !this.isOnPage(box)) {
        const image = [...text.ownerDocument.querySelectorAll('img, svg')].find((element) =>
          this.isOnPage(element.getBoundingClientRect()),
        );
        if (image) return contents.cfiFromNode(image);
      }
      start.collapse(true);
      return contents.cfiFromRange(start);
    } catch {
      return cfi;
    }
  }

  /** Les mesures prises dans l'iframe, aussi large que le chapitre, se comparent au défilement. */
  private isOnPage(box: DOMRect): boolean {
    const manager = this.rendition.manager;
    if (!manager || (!box.width && !box.height)) return false;
    const { scrollLeft } = manager.container;
    return box.left >= scrollLeft - 1 && box.left < scrollLeft + manager.layout.delta - 1;
  }

  /**
   * La touche Tab n'atteint que les liens de la page affichée. Sinon le navigateur irait au premier
   * lien du chapitre, des pages en arrière, et la page lue serait perdue.
   */
  private limitTabStops(): void {
    for (const { document } of this.rendition.getContents()) {
      for (const link of document.querySelectorAll('a, area')) {
        if (this.isOnPage(link.getBoundingClientRect())) link.removeAttribute('tabindex');
        else link.setAttribute('tabindex', '-1');
      }
    }
  }

  /** Le navigateur décale les colonnes pour montrer un mot cherché (Ctrl+F) : on se recale. */
  private snapToPage(): void {
    const manager = this.rendition.manager;
    if (!manager || this.destroyed || this.pending) return;
    const { container, layout } = manager;
    const left = Math.round(container.scrollLeft / layout.delta) * layout.delta;
    if (Math.abs(left - container.scrollLeft) < 1) return;
    this.keepAnchor = false;
    container.scrollLeft = left;
    void this.rendition.reportLocation();
  }

  /** Dernière entrée du sommaire commencée à cette page ou avant, dans le chapitre affiché. */
  private currentChapter(location: EpubLocation): Chapter | null {
    const { index } = location.start;
    const manager = this.rendition.manager;
    const contents = this.rendition.getContents().find((item) => item.sectionIndex === index);
    const pageEnd = manager ? manager.container.scrollLeft + manager.layout.delta : 0;
    let current: Chapter | null = null;
    for (const chapter of this.chapters) {
      const section = this.book.spine.get(chapter.href);
      if (!section || section.index > index) continue;
      if (section.index < index) {
        current = chapter;
        continue;
      }
      const id = chapter.href.split('#')[1];
      const target = id ? contents?.document.getElementById(decodeURIComponent(id)) : null;
      if (!target || target.getBoundingClientRect().left < pageEnd) current = chapter;
    }
    return current;
  }

  /** Clavier, balayage et liens à l'intérieur du livre : l'iframe ne les transmet pas à la page. */
  private listen(contents: EpubContents): void {
    const doc = contents.document;
    let touch: SwipePoint | null = null;
    doc.addEventListener('keydown', (event) => this.options.onKey(event));
    doc.addEventListener(
      'touchstart',
      (event) => {
        const point = event.touches.length === 1 ? event.touches[0] : undefined;
        // screenX : clientX se mesure dans l'iframe, aussi large que tout le chapitre.
        touch = point ? { x: point.screenX, y: point.screenY } : null;
      },
      { passive: true },
    );
    doc.addEventListener('touchend', (event) => {
      const point = event.changedTouches[0];
      const from = touch;
      touch = null;
      if (!from || !point || contents.window.getSelection()?.toString()) return;
      const direction = swipeDirection(from, { x: point.screenX, y: point.screenY });
      if (direction) this.options.onSwipe(direction);
    });
    doc.addEventListener(
      'click',
      (event) => {
        const link = (event.target as Element | null)?.closest?.('a, area');
        const href = link?.getAttribute('href') ?? link?.getAttribute('xlink:href') ?? '';
        if (!/^(https?|mailto):/i.test(href)) {
          // Lien interne : epub.js ne gère que <a href>. Les autres sortiraient du livre.
          if (link?.matches('a[href]')) this.keepAnchor = false;
          else if (link) event.preventDefault();
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        window.open(href, '_blank', 'noopener,noreferrer');
      },
      true,
    );
  }
}

/** Cadre du repère : premier caractère, ou illustration entière. */
function anchorBox(range: Range, node: Node): DOMRect | undefined {
  if (node.nodeType === Node.ELEMENT_NODE) return (node as Element).getBoundingClientRect();
  if (node.nodeType !== Node.TEXT_NODE || range.startOffset >= (node as Text).length) return;
  range.setEnd(node, range.startOffset + 1);
  return range.getClientRects()[0];
}

function flattenChapters(items: readonly NavItem[], depth = 0): Chapter[] {
  return items.flatMap((item) => [
    { label: item.label.replace(/\s+/g, ' ').trim(), href: item.href, depth },
    ...flattenChapters(item.subitems ?? [], depth + 1),
  ]);
}

/**
 * epub.js ne répond parfois jamais sur un fichier abîmé : mieux vaut une erreur qu'une page blanche.
 * Seul le temps où l'onglet est visible compte : masqué, le navigateur suspend l'affichage.
 */
async function withTimeout<T>(promise: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let restart: () => void = () => undefined;
  const late = new Promise<never>((_resolve, reject) => {
    restart = () => {
      clearTimeout(timer);
      if (document.hidden) return;
      timer = setTimeout(() => reject(new Error('epub.js ne répond pas')), DISPLAY_TIMEOUT_MS);
    };
  });
  document.addEventListener('visibilitychange', restart);
  restart();
  try {
    return await Promise.race([promise, late]);
  } finally {
    document.removeEventListener('visibilitychange', restart);
    clearTimeout(timer);
  }
}
