import { isIsbnOfLanguage, toIsbn13 } from './isbn';

/** Édition papier repérée chez Open Library, assez sûre pour être cherchée en librairie. */
export interface PrintEdition {
  isbn: string;
  publisher: string | null;
  year: number;
}

export interface BuyLink {
  shop: string;
  url: string;
}

interface Shop {
  name: string;
  url: (isbn: string) => string;
}

/**
 * Librairies par langue de l'ISBN, de la plus fiable à la moins fiable (adresses vérifiées le
 * 01/01/2027). Pas de lien affilié. Place des Libraires et la Fnac bloquent les vérifications
 * automatiques : à ajouter ici après un essai à la main.
 */
const SHOPS: Readonly<Record<string, readonly Shop[]>> = {
  fr: [
    { name: 'Eyrolles', url: (isbn) => `https://www.eyrolles.com/Recherche/?q=${isbn}` },
    { name: 'Mollat', url: (isbn) => `https://www.mollat.com/Recherche?requete=${isbn}` },
    { name: 'Leslibraires.fr', url: (isbn) => `https://www.leslibraires.fr/livre/${isbn}` },
  ],
  en: [
    { name: 'Blackwell’s', url: (isbn) => `https://blackwells.co.uk/bookshop/product/${isbn}` },
    { name: 'Waterstones', url: (isbn) => `https://www.waterstones.com/book/${isbn}` },
    { name: 'Bookshop.org', url: (isbn) => `https://uk.bookshop.org/book/${isbn}` },
  ],
};

/** Liens d'achat d'un ISBN. Il est contrôlé une dernière fois : rien d'autre n'entre dans l'adresse. */
export function buyLinks(rawIsbn: string, locale: string): readonly BuyLink[] {
  const isbn = toIsbn13(rawIsbn);
  if (!isbn) return [];
  return (SHOPS[locale] ?? []).map((shop) => ({ shop: shop.name, url: shop.url(isbn) }));
}

/** Avant 2000, une édition n'est en général plus vendue neuve. */
const OLDEST_YEAR = 2000;
const NOT_PRINTED =
  /audio|cassette|\bcds?\b|mp3|e-?book|electronic|kindle|digital|microform|braille/i;
/** Réimpressions à la demande, clubs de livres et gros caractères : introuvables en librairie. */
const NOT_IN_SHOPS =
  /nabu|independently published|createspace|france loisirs|large print|polyglot|kessinger|wentworth|forgotten books|bibliolife|hardpress|legare street|lulu/i;

/** Open Library donne selon les cas un texte ou une liste de textes. */
function texts(value: unknown): string[] {
  const list: readonly unknown[] = Array.isArray(value) ? value : [value];
  return list.filter((item): item is string => typeof item === 'string' && item.trim() !== '');
}

/** « 03/02/2022 », « May 13, 2021 », « 2013-07 » : l'année la plus récente, 0 si aucune. */
function latestYear(dates: readonly string[]): number {
  const years = dates.join(' ').match(/(?<!\d)(?:1[5-9]|20)\d{2}(?!\d)/g) ?? [];
  return Math.max(0, ...years.map(Number));
}

/** Une édition bilingue (« fre » et « eng ») est souvent une réimpression à la demande. */
export function isSingleLanguage(edition: unknown): boolean {
  if (typeof edition !== 'object' || edition === null) return false;
  return texts((edition as Record<string, unknown>)['language']).length === 1;
}

/**
 * ISBN d'une édition de la recherche Open Library, ou null si elle ne convient pas : trop ancienne,
 * audio ou numérique, éditeur absent des librairies, ISBN invalide ou d'une autre langue.
 */
export function printEdition(edition: unknown, locale: string): PrintEdition | null {
  if (typeof edition !== 'object' || edition === null) return null;
  const fields = edition as Record<string, unknown>;
  const publishers = texts(fields['publisher']);
  if (NOT_PRINTED.test(texts(fields['format']).join(' '))) return null;
  if (NOT_IN_SHOPS.test([...publishers, ...texts(fields['format'])].join(' '))) return null;

  const year = latestYear(texts(fields['publish_date']));
  if (year < OLDEST_YEAR) return null;

  const isbn = texts(fields['isbn'])
    .map(toIsbn13)
    .find((candidate) => candidate !== null && isIsbnOfLanguage(candidate, locale));
  return isbn ? { isbn, publisher: publishers[0]?.trim() ?? null, year } : null;
}
