import type { BookCardData } from '../../shared/ui';
import { detectTextLanguage } from './book-detail/book-description.service';
import { genresFromSubjects, type CatalogueGenreId } from './catalogue-genres';

export interface BookSearchResult extends BookCardData {
  source: 'openlibrary';
  sourceId: string | null;
  resultKey: string;
  /** Genres Libria déduits de tous les sujets (affichés traduits sur la carte). */
  genres: readonly CatalogueGenreId[];
}

export interface BookSearchPage {
  items: readonly BookSearchResult[];
  totalResults: number;
  totalPages: number;
  hasMore: boolean;
}

export const OPEN_LIBRARY_PAGE_SIZE = 20;

interface OpenLibraryDocument {
  key?: unknown;
  title?: unknown;
  author_name?: unknown;
  first_publish_year?: unknown;
  cover_i?: unknown;
  ebook_access?: unknown;
  description?: unknown;
  subject?: unknown;
  /** Avec le paramètre lang, Open Library joint l'édition la plus proche de cette langue. */
  editions?: unknown;
}

interface OpenLibraryResponse {
  docs: OpenLibraryDocument[];
  totalResults: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item: unknown) => typeof item === 'string');
}

function parseDocument(value: unknown): OpenLibraryDocument {
  return isRecord(value) ? value : {};
}

/**
 * Ajoute aux livres d'une réponse les résumés d'une seconde réponse (champs key, description).
 * Open Library renvoie une erreur 500 sur certains livres quand on demande à la fois les résumés
 * et les éditions (« dune ») : on les demande donc séparément, puis on les rassemble par clé.
 */
export function withDescriptions(value: unknown, descriptions: unknown): unknown {
  if (!isRecord(value) || !Array.isArray(value['docs'])) return value;
  if (!isRecord(descriptions) || !Array.isArray(descriptions['docs'])) return value;
  const byKey = new Map<unknown, unknown>();
  for (const document of descriptions['docs'] as unknown[]) {
    if (isRecord(document) && document['description'] !== undefined) {
      byKey.set(document['key'], document['description']);
    }
  }
  return {
    ...value,
    docs: (value['docs'] as unknown[]).map((document) =>
      isRecord(document) && byKey.has(document['key'])
        ? { ...document, description: byKey.get(document['key']) }
        : document,
    ),
  };
}

function parseResponse(value: unknown): OpenLibraryResponse {
  if (!isRecord(value) || !Array.isArray(value['docs'])) {
    throw new Error('Invalid Open Library response');
  }

  const totalResults = value['numFound'] ?? value['num_found'];
  return {
    docs: value['docs'].map(parseDocument),
    totalResults:
      typeof totalResults === 'number' && Number.isFinite(totalResults) ? totalResults : 0,
  };
}

function firstNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (Array.isArray(value) && typeof value[0] === 'number' && Number.isFinite(value[0])) {
    return value[0];
  }
  return null;
}

function stableFallbackKey(document: OpenLibraryDocument): string {
  const identity = [
    typeof document.title === 'string' ? document.title.trim().toLowerCase() : '',
    isStringArray(document.author_name) ? document.author_name.join(',').toLowerCase() : '',
    firstNumber(document.first_publish_year) ?? '',
    firstNumber(document.cover_i) ?? '',
  ].join('\u0000');

  let hash = 2166136261;
  for (let index = 0; index < identity.length; index += 1) {
    hash = Math.imul(hash ^ identity.charCodeAt(index), 16777619);
  }
  return `unlinked-${(hash >>> 0).toString(16)}`;
}

function workIdFromKey(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const match = /^(?:\/works\/)?(OL\d+W)$/i.exec(value.trim());
  return match?.[1]?.toUpperCase() ?? null;
}

function descriptionFrom(value: unknown): string | null {
  if (typeof value === 'string') return value.trim() || null;
  if (!isRecord(value) || typeof value['value'] !== 'string') return null;
  return value['value'].trim() || null;
}

function subjectsFrom(value: unknown): string[] {
  if (!isStringArray(value)) return [];
  const seen = new Set<string>();
  return value
    .map((subject) => subject.trim())
    .filter((subject) => {
      const key = subject.toLocaleLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 8);
}

export function ebookAvailabilityFromSearch(
  value: unknown,
): NonNullable<BookCardData['ebookAvailability']> {
  switch (value) {
    case 'public':
      return 'available';
    case 'borrowable':
      return 'borrowable';
    case 'no_ebook':
      return 'unavailable';
    default:
      return 'unverified';
  }
}

/** Code de langue des éditions Open Library (MARC) pour une langue de l'interface. */
export const OPEN_LIBRARY_LANGUAGES: Readonly<Record<string, string>> = { fr: 'fre', en: 'eng' };

/**
 * Titre dans la langue de l'interface : celui de l'édition jointe par Open Library si elle est
 * bien dans cette langue (« Harry Potter à l'école des sorciers »), sinon le titre de l'œuvre.
 */
export function localizedTitle(
  document: { title?: unknown; editions?: unknown },
  language?: string,
): string | null {
  const workTitle =
    typeof document.title === 'string' && document.title.trim() ? document.title : null;
  const edition = matchingEdition(document, language);
  const title = edition?.['title'];
  return typeof title === 'string' && title.trim() ? title.trim() : workTitle;
}

/** Édition jointe par Open Library, seulement si elle est dans la langue demandée. */
function matchingEdition(
  document: { editions?: unknown },
  language?: string,
): Record<string, unknown> | null {
  if (!language || !isRecord(document.editions) || !Array.isArray(document.editions['docs'])) {
    return null;
  }
  const edition: unknown = document.editions['docs'][0];
  return isRecord(edition) &&
    isStringArray(edition['language']) &&
    edition['language'].includes(language)
    ? edition
    : null;
}

/**
 * Titre et couverture de l'édition jointe par Open Library (paramètre lang), si elle est dans
 * cette langue. Sert à la fiche, pour afficher la même édition que le catalogue.
 */
export function editionInLanguage(
  document: unknown,
  language: string,
): { title: string | null; coverId: number | null; raw: unknown } | null {
  if (!isRecord(document)) return null;
  const edition = matchingEdition(document, language);
  if (!edition) return null;
  const title = edition['title'];
  return {
    title: typeof title === 'string' && title.trim() ? title.trim() : null,
    coverId: firstNumber(edition['cover_i']),
    raw: edition,
  };
}

/** Couverture de l'édition dans la langue choisie quand elle en a une, sinon celle de l'œuvre. */
export function localizedCoverId(
  document: { cover_i?: unknown; editions?: unknown },
  language?: string,
): number | null {
  return (
    firstNumber(matchingEdition(document, language)?.['cover_i']) ?? firstNumber(document.cover_i)
  );
}

/** language : code d'édition Open Library (`fre`, `eng`) pour choisir le titre affiché. */
export function mapOpenLibraryResponse(
  value: unknown,
  page: number,
  pageSize: number,
  language?: string,
): BookSearchPage {
  const response = parseResponse(value);
  const items = response.docs.flatMap((document) => {
    const title = localizedTitle(document, language);
    if (!title) {
      return [];
    }

    const coverId = localizedCoverId(document, language);
    const sourceId = workIdFromKey(document.key);
    const description = descriptionFrom(document.description);
    const subjects = subjectsFrom(document.subject);
    return [
      {
        source: 'openlibrary' as const,
        sourceId,
        resultKey: sourceId ?? stableFallbackKey(document),
        title,
        authors: isStringArray(document.author_name) ? document.author_name : [],
        coverUrl: coverId ? `https://covers.openlibrary.org/b/id/${coverId}-M.jpg` : null,
        year: firstNumber(document.first_publish_year),
        description,
        descriptionLang: detectTextLanguage(description),
        subjects,
        genres: genresFromSubjects(isStringArray(document.subject) ? document.subject : []).map(
          (genre) => genre.id,
        ),
        ebookAvailability: ebookAvailabilityFromSearch(document.ebook_access),
      },
    ];
  });

  return {
    items: uniqueBooks([], items),
    totalResults: response.totalResults,
    totalPages: Math.ceil(response.totalResults / pageSize),
    hasMore: page * pageSize < response.totalResults,
  };
}

export function uniqueBooks(
  existing: readonly BookSearchResult[],
  incoming: readonly BookSearchResult[],
): BookSearchResult[] {
  const seen = new Set(existing.map((book) => `${book.source}:${book.resultKey}`));
  return incoming.filter((book) => {
    const key = `${book.source}:${book.resultKey}`;
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}
