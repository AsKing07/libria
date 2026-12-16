import type { BookCardData } from '../../shared/ui';

export interface BookSearchResult extends BookCardData {
  source: 'openlibrary';
  sourceId: string;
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

function stableFallbackId(document: OpenLibraryDocument): string {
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
  return `fallback-${(hash >>> 0).toString(16)}`;
}

function sourceIdFor(document: OpenLibraryDocument): string {
  if (typeof document.key === 'string' && document.key.trim().length > 0) {
    return document.key.split('/').filter(Boolean).at(-1) ?? stableFallbackId(document);
  }
  return stableFallbackId(document);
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
    return [
      {
        source: 'openlibrary' as const,
        sourceId: sourceIdFor(document),
        title: document.title,
        authors: isStringArray(document.author_name) ? document.author_name : [],
        coverUrl: coverId ? `https://covers.openlibrary.org/b/id/${coverId}-M.jpg` : null,
        year: firstNumber(document.first_publish_year),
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
  const seen = new Set(existing.map((book) => `${book.source}:${book.sourceId}`));
  return incoming.filter((book) => {
    const key = `${book.source}:${book.sourceId}`;
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}
