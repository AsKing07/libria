import { describe, expect, it } from 'vitest';
import { genresFromSubjects } from './catalogue-genres';

describe('genresFromSubjects', () => {
  it('maps noisy Open Library subjects in several languages to translated Libria genres', () => {
    const genres = genresFromSubjects([
      'Fiction, fantasy, general',
      'Ficción fantástica inglesa',
      'Juvenile fiction',
      'Middle Earth (Imaginary place)',
    ]);

    expect(genres.map((genre) => genre.id)).toEqual(['fantasy', 'youth']);
  });

  it('returns no genre when no subject matches', () => {
    expect(genresFromSubjects(['Animals', 'Foxes'])).toEqual([]);
  });
});
