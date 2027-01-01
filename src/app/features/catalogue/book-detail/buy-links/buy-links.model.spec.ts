import { describe, expect, it } from 'vitest';
import { buyLinks, isSingleLanguage, printEdition } from './buy-links.model';
import { isIsbnOfLanguage, toIsbn13 } from './isbn';

describe('ISBN', () => {
  it('accepte un ISBN-13 valide, avec ou sans tirets', () => {
    expect(toIsbn13('9782070360024')).toBe('9782070360024');
    expect(toIsbn13('978-2-07-036002-4')).toBe('9782070360024');
  });

  it('convertit un ISBN-10, y compris avec une clé X', () => {
    expect(toIsbn13('2070360024')).toBe('9782070360024');
    expect(toIsbn13('207030602X')).toBe('9782070306022');
    expect(toIsbn13('080442957X')).toBe('9780804429573');
  });

  it('refuse une clé de contrôle fausse, un autre code-barres ou un texte', () => {
    expect(toIsbn13('9782070360025')).toBeNull();
    expect(toIsbn13('3561302505220')).toBeNull();
    expect(toIsbn13('javascript:alert(1)')).toBeNull();
  });

  it('reconnaît la langue de l’ISBN à son préfixe', () => {
    expect(isIsbnOfLanguage('9782070360024', 'fr')).toBe(true);
    expect(isIsbnOfLanguage('9781976908712', 'fr')).toBe(false);
    expect(isIsbnOfLanguage('9780804429573', 'en')).toBe(true);
  });
});

describe('choix de l’édition', () => {
  const folio = {
    isbn: ['9780804429573', '9782070360024'],
    publish_date: ['03/02/2022'],
    publisher: ['Gallimard'],
    language: ['fre'],
  };

  it('garde l’ISBN de la langue, l’éditeur et l’année', () => {
    expect(printEdition(folio, 'fr')).toEqual({
      isbn: '9782070360024',
      publisher: 'Gallimard',
      year: 2022,
    });
  });

  it('écarte les éditions introuvables en librairie', () => {
    expect(printEdition({ ...folio, publish_date: ['1957'] }, 'fr')).toBeNull();
    expect(printEdition({ ...folio, publish_date: [] }, 'fr')).toBeNull();
    expect(printEdition({ ...folio, format: ['Audio CD'] }, 'fr')).toBeNull();
    expect(printEdition({ ...folio, format: 'Large print' }, 'fr')).toBeNull();
    expect(printEdition({ ...folio, publisher: ['France Loisirs'] }, 'fr')).toBeNull();
    expect(printEdition({ ...folio, isbn: ['9780804429573'] }, 'fr')).toBeNull();
    expect(printEdition({ ...folio, isbn: undefined }, 'fr')).toBeNull();
    expect(printEdition(null, 'fr')).toBeNull();
  });

  it('distingue une édition bilingue', () => {
    expect(isSingleLanguage(folio)).toBe(true);
    expect(isSingleLanguage({ language: ['fre', 'eng'] })).toBe(false);
  });
});

describe('liens d’achat', () => {
  it('propose au moins deux librairies dans chaque langue, avec l’ISBN dans l’adresse', () => {
    for (const [isbn, locale] of [
      ['9782070360024', 'fr'],
      ['9780804429573', 'en'],
    ] as const) {
      const links = buyLinks(isbn, locale);
      expect(links.length).toBeGreaterThanOrEqual(2);
      for (const link of links) {
        expect(link.url).toMatch(/^https:\/\//);
        expect(link.url).toContain(isbn);
      }
    }
  });

  it('ne construit aucun lien avec un ISBN invalide', () => {
    expect(buyLinks('9782070360025', 'fr')).toEqual([]);
    expect(buyLinks('', 'fr')).toEqual([]);
  });
});
