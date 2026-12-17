import type { BookCardData } from '../../shared/ui';

export interface BookSearchResult extends BookCardData {
  source: 'openlibrary';
  sourceId: string | null;
  resultKey: string;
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

export function mapOpenLibraryResponse(
  value: unknown,
  page: number,
  pageSize: number,
): BookSearchPage {
  const response = parseResponse(value);
  const items = response.docs.flatMap((document) => {
    if (typeof document.title !== 'string' || document.title.trim().length === 0) {
      return [];
    }

    const coverId = firstNumber(document.cover_i);
    const sourceId = workIdFromKey(document.key);
    const description = descriptionFrom(document.description);
    const subjects = subjectsFrom(document.subject);
    return [
      {
        source: 'openlibrary' as const,
        sourceId,
        resultKey: sourceId ?? stableFallbackKey(document),
        title: document.title,
        authors: isStringArray(document.author_name) ? document.author_name : [],
        coverUrl: coverId ? `https://covers.openlibrary.org/b/id/${coverId}-M.jpg` : null,
        year: firstNumber(document.first_publish_year),
        description,
        subjects,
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
