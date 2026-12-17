import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';
import type { Locale } from '../../../core/i18n/language.service';
import type { BookDetail } from './book-detail.model';

/** Un résumé et sa provenance. `lang` vaut null quand la langue n'a pas pu être reconnue. */
export interface DescriptionText {
  text: string;
  lang: string | null;
  source: 'openlibrary' | 'wikipedia';
  /** Page d'origine, à citer (licence CC BY-SA de Wikipédia). */
  url: string | null;
  /** Titre du livre dans cette langue, d'après l'article Wikipédia (sans « (roman) »). */
  title?: string | null;
}

export interface BookDescription {
  /** Résumé à afficher en premier, dans la langue de l'utilisateur si possible. */
  main: DescriptionText | null;
  /** Résumé Open Library d'origine, proposé en complément quand `main` vient d'ailleurs. */
  original: DescriptionText | null;
}

const TIMEOUT_MS = 5_000;
/** En dessous, un extrait Wikipédia n'apprend rien (ex. « X est un livre de Y »). */
const MIN_EXTRACT_LENGTH = 40;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const STOP_WORDS: Record<'fr' | 'en', readonly string[]> = {
  fr: [
    'le',
    'la',
    'les',
    'des',
    'du',
    'et',
    'est',
    'une',
    'un',
    'dans',
    'qui',
    'pour',
    'sur',
    'au',
    'avec',
    'il',
    'elle',
  ],
  en: [
    'the',
    'and',
    'of',
    'to',
    'is',
    'was',
    'his',
    'her',
    'in',
    'with',
    'that',
    'for',
    'he',
    'she',
    'a',
    'on',
  ],
};

/**
 * Reconnaît le français ou l'anglais en comptant les mots les plus courants de chaque langue.
 * Open Library ne dit pas dans quelle langue est écrit un résumé ; null si le texte est trop court ou ambigu.
 */
export function detectTextLanguage(text: string | null): 'fr' | 'en' | null {
  if (!text) return null;
  const words = text.toLowerCase().match(/[a-zàâçéèêëîïôûùüÿœ']+/g) ?? [];
  if (words.length < 8) return null;
  const count = (lang: 'fr' | 'en') =>
    words.filter((word) => STOP_WORDS[lang].includes(word)).length;
  const fr = count('fr');
  const en = count('en');
  if (fr === en) return null;
  return fr > en ? 'fr' : 'en';
}

/** Premier élément Wikidata (Q…) d'une recherche `haswbstatement`. */
export function firstWikidataId(value: unknown): string | null {
  if (!isRecord(value) || !isRecord(value['query'])) return null;
  const results = value['query']['search'];
  if (!Array.isArray(results)) return null;
  const first: unknown = results[0];
  const title = isRecord(first) ? first['title'] : null;
  return typeof title === 'string' && /^Q\d+$/.test(title) ? title : null;
}

/**
 * Titre du livre d'après celui de son article Wikipédia : « Fondation (roman) » → « Fondation ».
 */
export function bookTitleFromArticle(article: string): string | null {
  const title = article.replace(/\s*\([^)]*\)\s*$/, '').trim();
  return title.length > 0 ? title : null;
}

/** Titre de l'article Wikipédia (`frwiki`, `enwiki`…) relié à un élément Wikidata. */
export function wikipediaTitle(value: unknown, wikidataId: string, wiki: string): string | null {
  if (!isRecord(value) || !isRecord(value['entities'])) return null;
  const entity = value['entities'][wikidataId];
  if (!isRecord(entity) || !isRecord(entity['sitelinks'])) return null;
  const link = entity['sitelinks'][wiki];
  const title = isRecord(link) ? link['title'] : null;
  return typeof title === 'string' && title.length > 0 ? title : null;
}

/** Extrait d'un article (API « page/summary » de Wikipédia), sans les pages d'homonymie. */
export function wikipediaExtract(value: unknown): { text: string; url: string | null } | null {
  if (!isRecord(value) || value['type'] !== 'standard') return null;
  const extract = value['extract'];
  if (typeof extract !== 'string' || extract.trim().length < MIN_EXTRACT_LENGTH) return null;
  const urls = value['content_urls'];
  const desktop = isRecord(urls) ? urls['desktop'] : null;
  const page = isRecord(desktop) ? desktop['page'] : null;
  return { text: extract.trim(), url: typeof page === 'string' ? page : null };
}

/** Résumé fourni par Open Library, avec sa langue devinée. */
function originalText(book: BookDetail): DescriptionText | null {
  return book.description
    ? {
        text: book.description,
        lang: detectTextLanguage(book.description),
        source: 'openlibrary',
        url: null,
      }
    : null;
}

/**
 * Résumé dans la langue de l'utilisateur. Open Library n'en fournit qu'un, presque toujours en anglais :
 * si sa langue ne correspond pas, on cherche l'article Wikipédia relié au livre
 * (Wikidata, propriété P648 = identifiant Open Library), sinon on garde le texte d'origine.
 */
@Injectable({ providedIn: 'root' })
export class BookDescriptionService {
  private readonly http = inject(HttpClient);
  private readonly cache = new Map<string, Promise<BookDescription>>();

  /** Résumé Open Library seul, disponible sans attendre : la page l'affiche pendant la recherche Wikipédia. */
  original(book: BookDetail): BookDescription {
    return { main: originalText(book), original: null };
  }

  /** Vrai si le résumé d'origine n'est pas (ou pas sûrement) dans la langue de l'interface. */
  needsLookup(book: BookDetail, locale: Locale): boolean {
    return originalText(book)?.lang !== locale;
  }

  /**
   * Résumé final. Les appels simultanés pour un même livre et une même langue partagent la même requête.
   * Une réponse (article trouvé ou non) reste en cache ; un échec réseau est retiré du cache pour être
   * retenté à la prochaine consultation, et on se rabat alors sur le résumé d'origine.
   */
  describe(book: BookDetail, locale: Locale): Promise<BookDescription> {
    const key = `${book.sourceId}|${locale}`;
    let result = this.cache.get(key);
    if (!result) {
      result = this.resolve(book, locale).catch(() => {
        this.cache.delete(key);
        return this.original(book);
      });
      this.cache.set(key, result);
    }
    return result;
  }

  private async resolve(book: BookDetail, locale: Locale): Promise<BookDescription> {
    const original = originalText(book);
    if (original?.lang === locale) return { main: original, original: null };

    const wiki = await this.fromWikipedia(book.sourceId, locale);
    if (wiki) return { main: wiki, original };
    return { main: original, original: null };
  }

  private async fromWikipedia(
    openLibraryId: string,
    locale: Locale,
  ): Promise<DescriptionText | null> {
    const search = await this.getJson(
      `https://www.wikidata.org/w/api.php?action=query&list=search&srsearch=haswbstatement:P648=${openLibraryId}&srlimit=1&format=json&origin=*`,
    );
    const wikidataId = firstWikidataId(search);
    if (!wikidataId) return null;

    const wiki = `${locale}wiki`;
    const entities = await this.getJson(
      `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${wikidataId}&props=sitelinks&sitefilter=${wiki}&format=json&origin=*`,
    );
    const title = wikipediaTitle(entities, wikidataId, wiki);
    if (!title) return null;

    const summary = await this.getJson(
      `https://${locale}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`,
    );
    const extract = wikipediaExtract(summary);
    return extract
      ? {
          text: extract.text,
          lang: locale,
          source: 'wikipedia',
          url: extract.url,
          title: bookTitleFromArticle(title),
        }
      : null;
  }

  private getJson(url: string): Promise<unknown> {
    return firstValueFrom(this.http.get<unknown>(url).pipe(timeout(TIMEOUT_MS)));
  }
}
