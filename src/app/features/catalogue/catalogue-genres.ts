/**
 * Genres proposés par Libria pour parcourir le catalogue. Libellés traduits dans
 * `catalogue.genres.<id>` (fr.json, en.json) ; `subject` est le sujet Open Library
 * interrogé (`search.json?subject=`). On n'affiche jamais les sujets bruts d'Open Library.
 */
export const CATALOGUE_GENRES = [
  { id: 'fantasy', subject: 'fantasy' },
  { id: 'scienceFiction', subject: 'science fiction' },
  { id: 'mystery', subject: 'mystery' },
  { id: 'thriller', subject: 'thriller' },
  { id: 'romance', subject: 'romance' },
  { id: 'horror', subject: 'horror' },
  { id: 'youth', subject: 'juvenile fiction' },
  { id: 'comics', subject: 'graphic novels' },
] as const;

export type CatalogueGenre = (typeof CATALOGUE_GENRES)[number];
export type CatalogueGenreId = CatalogueGenre['id'];

export const DEFAULT_GENRE: CatalogueGenre = CATALOGUE_GENRES[0];

export function findGenre(id: string): CatalogueGenre | null {
  return CATALOGUE_GENRES.find((genre) => genre.id === id) ?? null;
}
