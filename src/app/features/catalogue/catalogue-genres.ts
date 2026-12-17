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

/** Au plus 3 genres affichés pour un livre. */
const MAX_GENRES = 3;

/**
 * Genres Libria correspondant aux sujets bruts d'un livre (non traduits, bruités, jamais affichés).
 * Un genre cité par un seul sujet alors que d'autres le sont plusieurs fois est écarté :
 * pour Harry Potter, « Science fiction & fantasy » ne doit pas en faire un livre de science-fiction.
 */
export function genresFromSubjects(subjects: readonly string[]): CatalogueGenre[] {
  const counted = CATALOGUE_GENRES.map((genre) => ({
    genre,
    count: subjects.filter((subject) => GENRE_PATTERNS[genre.id].test(subject)).length,
  })).filter(({ count }) => count > 0);
  const strongest = Math.max(0, ...counted.map(({ count }) => count));
  const threshold = strongest >= 2 ? 2 : 1;
  return counted
    .filter(({ count }) => count >= threshold)
    .sort((a, b) => b.count - a.count)
    .slice(0, MAX_GENRES)
    .map(({ genre }) => genre);
}

export function findGenre(id: string): CatalogueGenre | null {
  return CATALOGUE_GENRES.find((genre) => genre.id === id) ?? null;
}
