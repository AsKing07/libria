import type { CatalogueGenreId } from '../catalogue-genres';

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
  /**
   * Genres Libria déduits de tous les sujets Open Library, pas seulement des 8 gardés dans subjects :
   * « Fantasy » arrive en 30e position pour Harry Potter.
   */
  genres: readonly CatalogueGenreId[];
  publishedYear: number | null;
  pageCount: number | null;
  formats: BookFormats;
  /** Autres graphies des auteurs (« Dostoyevsky » pour « Фёдор Достоевский »), pour trouver le texte libre. */
  authorAliases: readonly string[];
  /** Numéros Project Gutenberg connus d'Open Library, toutes langues mêlées. */
  gutenbergIds: readonly string[];
}
