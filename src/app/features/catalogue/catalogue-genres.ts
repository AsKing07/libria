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

/** Mots qui rattachent un sujet Open Library (anglais, français, espagnol…) à un genre Libria. */
const GENRE_PATTERNS: Readonly<Record<CatalogueGenreId, RegExp>> = {
  fantasy: /fantasy|fantastique|fantás/i,
  scienceFiction: /science[ -]?fiction|ciencia ficción/i,
  mystery: /myster|detective|policier|polar|crime/i,
  thriller: /thriller|suspense/i,
  romance: /romance|love stor|roman d'amour/i,
  horror: /horror|horreur|terror|ghost stor/i,
  youth: /juvenile|children|young adult|jeunesse|infantil/i,
  comics: /comic|graphic novel|bande[s]? dessinée|manga/i,
};

/**
 * Genres Libria correspondant aux sujets bruts d'un livre, dans l'ordre de la liste Libria.
 * Les sujets eux-mêmes (non traduits, bruités) ne sont pas affichés.
 */
export function genresFromSubjects(subjects: readonly string[]): CatalogueGenre[] {
  return CATALOGUE_GENRES.filter((genre) =>
    subjects.some((subject) => GENRE_PATTERNS[genre.id].test(subject)),
  );
}

export function findGenre(id: string): CatalogueGenre | null {
  return CATALOGUE_GENRES.find((genre) => genre.id === id) ?? null;
}
