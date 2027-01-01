import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import { OPEN_LIBRARY_LANGUAGES, editionInLanguage } from '../../book-search.model';
import { BookDetailService, EDITION_FIELDS, firstSearchDoc } from '../book-detail.service';
import { buyLinks, printEdition, type BuyLink, type PrintEdition } from './buy-links.model';

const HTTP_TIMEOUT_MS = 8_000;

/** Éditeurs courants : les chercher d'abord évite les réimpressions à la demande. */
const PUBLISHERS: Readonly<Record<string, string>> = {
  fr: 'gallimard OR folio OR flammarion OR pocket OR points OR "livre de poche" OR "actes sud" OR laffont OR hachette OR hatier OR larousse OR fayard OR grasset OR seuil OR "albin michel" OR "j\'ai lu" OR archipoche OR "10/18"',
  en: 'penguin OR vintage OR harpercollins OR bloomsbury OR scholastic OR oxford OR picador OR macmillan OR faber OR "random house" OR "simon & schuster" OR hachette OR hodder OR gollancz OR ace OR canongate OR houghton OR wordsworth OR signet OR knopf',
};

export interface BuyOffer extends PrintEdition {
  /** Langue de l'édition trouvée : celle de l'interface, sinon une autre langue de l'application. */
  locale: string;
  links: readonly BuyLink[];
}

/** LIB-21 : où acheter un livre. Cherche un ISBN chez Open Library, puis en tire les liens. */
@Injectable({ providedIn: 'root' })
export class BuyLinksService {
  private readonly http = inject(HttpClient);
  private readonly books = inject(BookDetailService);
  private readonly offers = new Map<string, Promise<BuyOffer | null>>();

  /** null : aucun ISBN utilisable (ou réseau en échec), la fiche n'affiche alors aucun bloc. */
  find(sourceId: string, locale: string): Promise<BuyOffer | null> {
    const key = `${sourceId}:${locale}`;
    const cached = this.offers.get(key);
    if (cached) return cached;
    const request = this.search(sourceId, locale).catch(() => {
      // Échec réseau : on ne le garde pas en cache, la prochaine visite réessaiera.
      this.offers.delete(key);
      return null;
    });
    this.offers.set(key, request);
    return request;
  }

  /** L'une après l'autre : Open Library limite le nombre de requêtes par seconde. */
  private async search(sourceId: string, locale: string): Promise<BuyOffer | null> {
    const others = environment.locales.filter((other) => other !== locale);
    for (const candidate of [locale, ...others]) {
      const edition = await this.findEdition(sourceId, candidate);
      if (edition) {
        return { ...edition, locale: candidate, links: buyLinks(edition.isbn, candidate) };
      }
    }
    return null;
  }

  private async findEdition(sourceId: string, locale: string): Promise<PrintEdition | null> {
    // 1. L'édition déjà affichée sur la fiche (requête partagée avec elle).
    const displayed = (await this.books.localizedEdition(sourceId, locale))?.print;
    if (displayed) return displayed;
    // 2. Une édition d'un éditeur courant. 3. N'importe quelle édition récente.
    return (
      (await this.query(sourceId, locale, ` publisher:(${PUBLISHERS[locale] ?? '*'})`)) ??
      (await this.query(sourceId, locale, ''))
    );
  }

  private async query(
    sourceId: string,
    locale: string,
    filter: string,
  ): Promise<PrintEdition | null> {
    const language = OPEN_LIBRARY_LANGUAGES[locale];
    if (!language) return null;
    const query = encodeURIComponent(
      `key:/works/${sourceId} language:${language} isbn:* publish_year:[2000 TO 2100]${filter}`,
    );
    const url = `https://openlibrary.org/search.json?q=${query}&lang=${locale}&fields=${EDITION_FIELDS}&limit=1`;
    const response = await firstValueFrom(
      this.http.get<unknown>(url).pipe(timeout(HTTP_TIMEOUT_MS)),
    );
    const edition = editionInLanguage(firstSearchDoc(response), language);
    return edition ? printEdition(edition.raw, locale) : null;
  }
}
