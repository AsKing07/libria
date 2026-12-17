import { describe, expect, it } from 'vitest';
import { genresFromSubjects } from './catalogue-genres';

describe('genresFromSubjects', () => {
  it('maps noisy Open Library subjects in several languages to Libria genres, keeping those cited most', () => {
    const genres = genresFromSubjects([
      'Fiction, fantasy, general',
      'Ficción fantástica inglesa',
      'Juvenile fiction',
      'Middle Earth (Imaginary place)',
    ]);

    expect(genres.map((genre) => genre.id)).toEqual(['fantasy']);
  });

  it('returns no genre when no subject matches', () => {
    expect(genresFromSubjects(['Animals', 'Foxes'])).toEqual([]);
  });

  it('drops a genre cited by a single subject when others are cited several times', () => {
    const genres = genresFromSubjects([
      'Fantasy',
      'Fantasy fiction',
      'Juvenile fiction',
      "Children's fiction",
      'Juvenile literature',
      'Mystery',
      'Science fiction & fantasy',
    ]);

    expect(genres.map((genre) => genre.id)).toEqual(['fantasy', 'youth']);
  });
});
