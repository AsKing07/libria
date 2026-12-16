export type FormatAvailability = 'available' | 'unavailable' | 'unverified';

export interface BookFormats {
  ebook: FormatAvailability;
  audiobook: FormatAvailability;
  preview: FormatAvailability;
}

export interface BookDetail {
  source: 'openlibrary';
  sourceId: string;
  title: string;
  authors: readonly string[];
  coverUrl: string | null;
  description: string | null;
  subjects: readonly string[];
  publishedYear: number | null;
  pageCount: number | null;
  formats: BookFormats;
}
