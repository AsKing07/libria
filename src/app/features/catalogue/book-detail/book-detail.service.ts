import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { TimeoutError, firstValueFrom, timeout } from 'rxjs';
import { OPEN_LIBRARY_LANGUAGES, editionInLanguage } from '../book-search.model';
import { genresFromSubjects } from '../catalogue-genres';
import type { BookDetail, BookFormats, FormatAvailability } from './book-detail.model';

interface OpenLibraryWork {
  key?: unknown;
  title?: unknown;
  description?: unknown;
  subjects?: unknown;
  covers?: unknown;
  first_publish_date?: unknown;
  authors?: unknown;
}

interface OpenLibraryEdition {
  number_of_pages?: unknown;
  publish_date?: unknown;
  covers?: unknown;
  languages?: unknown;
  format?: unknown;
  formats?: unknown;
  ocaid?: unknown;
  ia?: unknown;
  has_fulltext?: unknown;
  public_scan_b?: unknown;
  lending_edition_s?: unknown;
  lending_identifier_s?: unknown;
  availability?: unknown;
}

export class InvalidBookIdentifierError extends Error {
  override name = 'InvalidBookIdentifierError';
}

export class BookNotFoundError extends Error {
  override name = 'BookNotFoundError';
}

export class ApiTimeoutError extends Error {
  override name = 'ApiTimeoutError';
}

export class InvalidBookDataError extends Error {
  override name = 'InvalidBookDataError';
}

const HTTP_TIMEOUT_MS = 8_000;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const readString = (value: unknown): string | null =>
  typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;

const readStringArray = (value: unknown): string[] =>
  Array.isArray(value) ? value.map(readString).filter((item): item is string => item !== null) : [];

const readCoverIds = (value: unknown): string[] =>
  Array.isArray(value)
    ? value
        .map((item) => (typeof item === 'number' ? String(item) : readString(item)))
        .filter((item): item is string => item !== null && /^[1-9]\d*$/.test(item))
    : [];

export function normalizeCoverUrl(value: unknown): string | null {
  const ids = readCoverIds(value);
  const id = ids.find((candidate) => /^[1-9]\d*$/.test(candidate));
  return id ? `https://covers.openlibrary.org/b/id/${id}-L.jpg` : null;
}

export function normalizeOpenLibraryId(value: string): string | null {
  let id = value.trim();
  try {
    id = decodeURIComponent(id);
  } catch {
    return null;
  }
  id = id.replace(/^\/?works\//, '');
  return /^OL\d+W$/i.test(id) ? id.toUpperCase() : null;
}

export function normalizeDescription(value: unknown): string | null {
  if (typeof value === 'string') return readString(value);
  if (isRecord(value)) return readString(value['value']);
  return null;
}

export function normalizePageCount(value: unknown): number | null {
  if (typeof value === 'number' && Number.isInteger(value) && value > 0) return value;
  if (typeof value === 'string') {
    const match = /(\d+)/.exec(value);
    if (match) {
      const count = Number(match[1]);
      return Number.isInteger(count) && count > 0 ? count : null;
    }
  }
  return null;
}

export function normalizePublishedYear(value: unknown): number | null {
  const text = readString(value);
  if (!text) return null;
  const candidates = [...text.matchAll(/(?<!\d)\d{3,4}(?!\d)/g)].map((match) => Number(match[0]));
  return candidates.find((candidate) => candidate >= 1 && candidate <= 2100) ?? null;
}

export function determineFormats(editions: readonly unknown[]): {
  ebook: FormatAvailability;
  audiobook: FormatAvailability;
  preview: FormatAvailability;
} {
  let ebook: FormatAvailability = 'unverified';
  const audiobook: FormatAvailability = 'unverified';
  let preview: FormatAvailability = 'unverified';

  for (const editionValue of editions) {
    if (!isRecord(editionValue)) continue;
    const availability = isRecord(editionValue['availability'])
      ? editionValue['availability']
      : null;
    const isReadable = availability?.['is_readable'] === true;
    const isPreviewable = availability?.['is_previewable'] === true;

    if (isReadable) ebook = 'available';
    if (isPreviewable || editionValue['public_scan_b'] === true) preview = 'available';
  }

  return { ebook, audiobook, preview };
}

/**
 * Disponibilité d'après la recherche Open Library (champs ebook_access et has_fulltext du Work).
 * L'API des éditions ne renvoie pas ces informations. L'audio reste « non vérifié » jusqu'à LibriVox.
 * Retourne null si la recherche ne dit rien, pour se rabattre sur les éditions.
 */
export function formatsFromSearch(doc: unknown): BookFormats | null {
  if (!isRecord(doc)) return null;
  const access = doc['ebook_access'];
  const fulltext = doc['has_fulltext'];
  if (typeof access !== 'string' && typeof fulltext !== 'boolean') return null;

  let ebook: FormatAvailability = 'unverified';
  if (access === 'public' || access === 'borrowable') ebook = 'available';
  else if (access === 'printdisabled' || access === 'no_ebook') ebook = 'unavailable';

  let preview: FormatAvailability = 'unverified';
  if (fulltext === true) preview = 'available';
  else if (fulltext === false) preview = 'unavailable';

  return { ebook, audiobook: 'unverified', preview };
}

/** Ce que la recherche sait pour retrouver le texte libre de droits (LIB-23). */
export function readingHints(doc: unknown): Pick<BookDetail, 'authorAliases' | 'gutenbergIds'> {
  if (!isRecord(doc)) return { authorAliases: [], gutenbergIds: [] };
  return {
    authorAliases: [
      ...readStringArray(doc['author_name']),
      ...readStringArray(doc['author_alternative_name']),
    ],
    gutenbergIds: readStringArray(doc['id_project_gutenberg']).filter((id) => /^\d+$/.test(id)),
  };
}

/** Année de première publication d'après la recherche (plus fiable que first_publish_date du Work). */
export function searchPublishedYear(doc: unknown): number | null {
  if (!isRecord(doc)) return null;
  const year = doc['first_publish_year'];
  return typeof year === 'number' && Number.isInteger(year) && year >= 1 && year <= 2100
    ? year
    : null;
}

/** Sujets Open Library qui ne sont pas des genres (listes internes, accessibilité, formats…). */
const NOISY_SUBJECT =
  /staff picks|accessible book|protected daisy|in library|lending library|large type|interviews?|reading level|open library|overdrive|award|bestseller|translations? into/i;
const MAX_SUBJECTS = 8;

/** Garde des genres lisibles : sans doublon (casse ignorée), sans sujet technique ni sujet trop long. */
export function normalizeSubjects(value: unknown, title = ''): string[] {
  // Le titre du livre revient souvent comme sujet : ce n'est pas un genre.
  const seen = new Set<string>([title.trim().toLowerCase()]);
  const subjects: string[] = [];
  for (const subject of readStringArray(value)) {
    const key = subject.toLowerCase();
    if (seen.has(key) || subject.length > 40 || /[:=]/.test(subject) || NOISY_SUBJECT.test(subject))
      continue;
    seen.add(key);
    subjects.push(subject);
    if (subjects.length === MAX_SUBJECTS) break;
  }
  return subjects;
}

function firstSearchDoc(value: unknown): unknown {
  return isRecord(value) && Array.isArray(value['docs']) ? (value['docs'][0] as unknown) : null;
}

function editionsEntries(value: unknown): readonly unknown[] {
  if (!isRecord(value) || !Array.isArray(value['entries'])) return [];
  return value['entries'];
}

/** Édition d'un livre dans la langue de l'interface : titre et couverture (Open Library). */
export interface LocalizedEdition {
  title: string | null;
  coverUrl: string | null;
}

@Injectable({ providedIn: 'root' })
export class BookDetailService {
  private readonly http = inject(HttpClient);

  async getBySourceId(sourceId: string): Promise<BookDetail> {
    const normalizedId = normalizeOpenLibraryId(sourceId);
    if (!normalizedId) throw new InvalidBookIdentifierError();

    let workValue: unknown;
    try {
      workValue = await this.getJson(`https://openlibrary.org/works/${normalizedId}.json`);
    } catch (error) {
      if (error instanceof ApiTimeoutError) throw error;
      if (error instanceof HttpErrorResponse && error.status === 404) throw new BookNotFoundError();
      throw error;
    }

    if (!isRecord(workValue)) throw new InvalidBookDataError();
    const work = workValue as OpenLibraryWork;
    const title = readString(work.title);
    if (!title) throw new InvalidBookDataError();

    const authorKeys = Array.isArray(work.authors)
      ? work.authors
          .filter(isRecord)
          .map((author) =>
            isRecord(author['author']) ? readString(author['author']['key']) : null,
          )
          .filter((key): key is string => key !== null)
          .filter((key) => /^\/authors\/OL\d+A$/i.test(key))
          .filter((key, index, keys) => keys.indexOf(key) === index)
      : [];
    const [editions, authors, search] = await Promise.all([
      this.fetchEditions(normalizedId),
      this.fetchAuthorNames(authorKeys),
      this.fetchSearchDoc(normalizedId),
    ]);
    const editionList = editions.filter(isRecord) as readonly OpenLibraryEdition[];
    let pageCount: number | null = null;
    for (const edition of editionList) {
      pageCount = normalizePageCount(edition.number_of_pages);
      if (pageCount) break;
    }
    const publishedYear =
      searchPublishedYear(search) ?? normalizePublishedYear(work.first_publish_date);
    const coverUrl = normalizeCoverUrl([
      ...readCoverIds(work.covers),
      ...editionList.flatMap((edition) => readCoverIds(edition.covers)),
    ]);

    return {
      source: 'openlibrary',
      sourceId: normalizedId,
      title,
      authors,
      coverUrl,
      description: normalizeDescription(work.description),
      subjects: normalizeSubjects(work.subjects, title),
      genres: genresFromSubjects(readStringArray(work.subjects)).map((genre) => genre.id),
      publishedYear,
      pageCount,
      formats: formatsFromSearch(search) ?? determineFormats(editions),
      ...readingHints(search),
    };
  }

  private async fetchAuthorNames(keys: readonly string[]): Promise<readonly string[]> {
    const uniqueKeys = [...new Set(keys)];
    const names = await Promise.all(
      uniqueKeys.map(async (key) => {
        try {
          const value = await this.getJson(`https://openlibrary.org${key}.json`);
          return isRecord(value) ? readString(value['name']) : null;
        } catch {
          return null;
        }
      }),
    );
    return [...new Set(names.filter((name): name is string => name !== null))];
  }

  /** Une seule ligne de recherche, réduite aux champs utiles : année et disponibilité. */
  private readonly editions = new Map<string, Promise<LocalizedEdition | null>>();

  /**
   * Édition de l'œuvre dans la langue choisie, la même que celle du catalogue
   * (« Harry Potter à l'école des sorciers » et sa couverture française). null si aucune.
   */
  localizedEdition(sourceId: string, locale: string): Promise<LocalizedEdition | null> {
    const language = OPEN_LIBRARY_LANGUAGES[locale];
    if (!language) return Promise.resolve(null);
    const cacheKey = `${sourceId}:${locale}`;
    const cached = this.editions.get(cacheKey);
    if (cached) return cached;

    const query = encodeURIComponent(`key:/works/${sourceId}`);
    const request = this.getJson(
      `https://openlibrary.org/search.json?q=${query}&lang=${locale}&fields=key,editions,editions.title,editions.language,editions.cover_i&limit=1`,
    ).then(
      (value) => {
        const edition = editionInLanguage(firstSearchDoc(value), language);
        return edition
          ? {
              title: edition.title,
              coverUrl: edition.coverId ? normalizeCoverUrl([String(edition.coverId)]) : null,
            }
          : null;
      },
      () => {
        // Échec réseau : on ne le garde pas en cache, la prochaine visite réessaiera.
        this.editions.delete(cacheKey);
        return null;
      },
    );
    this.editions.set(cacheKey, request);
    return request;
  }

  private async fetchSearchDoc(workId: string): Promise<unknown> {
    const query = encodeURIComponent(`key:/works/${workId}`);
    try {
      const value = await this.getJson(
        `https://openlibrary.org/search.json?q=${query}&fields=first_publish_year,ebook_access,has_fulltext,author_name,author_alternative_name,id_project_gutenberg&limit=1`,
      );
      return firstSearchDoc(value);
    } catch {
      return null;
    }
  }

  private async fetchEditions(workId: string): Promise<readonly unknown[]> {
    try {
      const value = await this.getJson(`https://openlibrary.org/works/${workId}/editions.json`);
      return editionsEntries(value);
    } catch {
      return [];
    }
  }

  private async getJson(url: string): Promise<unknown> {
    try {
      return await firstValueFrom(this.http.get<unknown>(url).pipe(timeout(HTTP_TIMEOUT_MS)));
    } catch (error) {
      if (error instanceof TimeoutError) throw new ApiTimeoutError();
      throw error;
    }
  }
}
