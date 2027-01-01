import { describe, expect, it } from 'vitest';
import { titleKey, titleVolume, type GutenbergRow, type GutenbergShard } from './gutenberg-key';
import { chooseTexts, rowsOf } from './gutenberg-texts';

/** Extrait réel de public/gutenberg/index. */
const INDEX: GutenbergShard = {
  'madame bovary': [
    [2413, 'en', 0, 'Madame Bovary', ['flaubert|g']],
    [14155, 'fr', 0, 'Madame Bovary', ['flaubert|g']],
    [27575, 'en', 1, 'Madame Bovary: A Tale of Provincial Life, Vol. 1 (of 2)', ['flaubert|g']],
  ],
  germinal: [
    [5711, 'fr', 0, 'Germinal', ['zola|e']],
    [56528, 'en', 0, 'Germinal', ['zola|e']],
  ],
  'pride and prejudice': [[1342, 'en', 0, 'Pride and Prejudice', ['austen|j']]],
  'michel strogoff': [[7442, 'fr', 0, 'Michel Strogoff: De Moscou a Irkoutsk', ['verne|j']]],
  miserables: [
    [135, 'en', 0, 'Les Misérables', ['hugo|v']],
    [17489, 'fr', 1, 'Les misérables Tome I: Fantine', ['hugo|v']],
    [17493, 'fr', 2, 'Les misérables Tome II: Cosette', ['hugo|v']],
    [17494, 'fr', 3, 'Les misérables Tome III: Marius', ['hugo|v']],
    [
      17518,
      'fr',
      4,
      "Les misérables Tome IV: L'idylle rue Plumet et l'épopée rue Saint-Denis",
      ['hugo|v'],
    ],
    [17519, 'fr', 5, 'Les misérables Tome V: Jean Valjean', ['hugo|v']],
  ],
  contemplations: [
    [29843, 'fr', 0, 'Les contemplations: Autrefois, 1830-1843', ['hugo|v']],
    [29844, 'fr', 0, "Les contemplations: Aujourd'hui, 1843-1856", ['hugo|v']],
  ],
  poems: [
    [19188, 'en', 0, 'Poems', ['rossetti|c']],
    [22423, 'en', 0, 'Poems', ['thomas|e']],
  ],
  'malheurs de sophie': [[15058, 'fr', 0, 'Les malheurs de Sophie', ['segur|s']]],
  'crime and punishment': [[2554, 'en', 0, 'Crime and Punishment', ['dostoyevsky|f']]],
  frankenstein: [
    [84, 'en', 0, 'Frankenstein; or, The modern Prometheus', ['shelley|m']],
    [41445, 'en', 0, 'Frankenstein; or, The modern Prometheus', ['shelley|m']],
    [42324, 'en', 0, 'Frankenstein; or, The modern Prometheus', ['shelley|m']],
    [62404, 'fr', 1, 'Frankenstein, ou le Prométhée moderne Volume 1 (of 3)', ['shelley|m']],
    [62405, 'fr', 2, 'Frankenstein, ou le Prométhée moderne Volume 2 (of 3)', ['shelley|m']],
    [62406, 'fr', 3, 'Frankenstein, ou le Prométhée moderne Volume 3 (of 3)', ['shelley|m']],
  ],
};

describe('clé de titre', () => {
  it('ignore accents, articles, sous-titre et tome', () => {
    expect(titleKey('Les Misérables Tome I: Fantine')).toBe('miserables');
    expect(titleKey('Le comte de Monte-Cristo, Tome III')).toBe('comte de monte cristo');
    expect(titleKey('Michel Strogoff: De Moscou a Irkoutsk')).toBe('michel strogoff');
    expect(titleKey('Frankenstein, ou le Prométhée moderne')).toBe('frankenstein');
    expect(titleKey('Frankenstein; or, The modern Prometheus')).toBe('frankenstein');
    expect(titleKey("L'Œuvre")).toBe('oeuvre');
  });

  it('s’arrête au premier retour à la ligne du catalogue', () => {
    expect(titleKey('Les liaisons dangereuses\nLettres recueillies dans une Société')).toBe(
      'liaisons dangereuses',
    );
  });

  it('retrouve une œuvre malgré les écritures du catalogue', () => {
    expect(titleKey('Le Côté de Guermantes - Première partie')).toBe('cote de guermantes');
    expect(titleKey('Ubu Roi, ou, les Polonais')).toBe('ubu roi');
    expect(titleKey('The Adventures of Tom Sawyer, Complete')).toBe('adventures of tom sawyer');
    expect(titleKey('The First Part of King Henry the Sixth')).toBe(
      'first part of king henry the sixth',
    );
  });

  it('reste vide pour un titre sans lettre latine', () => {
    expect(titleKey('Ἰλιάς')).toBe('');
  });

  it('lit le numéro du tome', () => {
    expect(titleVolume('Les misérables Tome IV: L’idylle')).toBe(4);
    expect(titleVolume('Don Quichotte, tome 2')).toBe(2);
    expect(titleVolume('Anna Karénine, Première partie')).toBe(1);
    expect(titleVolume('The Evil Eye, Volume One')).toBe(1);
    expect(titleVolume('Les Misérables, v. 2/5: Cosette')).toBe(2);
    expect(titleVolume('Histoire des Gaulois (1/3)')).toBe(1);
    expect(titleVolume('Germinal')).toBe(0);
  });
});

describe('choix du texte', () => {
  const book = (authors: string[], gutenbergIds: string[] = []) => ({ authors, gutenbergIds });

  const texts = (title: string, authors: string[], lang: string, ids: string[] = []) =>
    chooseTexts(rowsOf(INDEX, titleKey(title)), book(authors, ids), lang).map((text) => text.id);

  it('ouvre l’édition dans la bonne langue', () => {
    expect(texts('Madame Bovary', ['Gustave Flaubert'], 'fr')).toEqual([14155]);
    expect(texts('Germinal', ['Émile Zola'], 'fr')).toEqual([5711]);
    expect(texts('Pride and Prejudice', ['Jane Austen'], 'en')).toEqual([1342]);
    expect(texts('Pride and Prejudice', ['Jane Austen'], 'fr')).toEqual([]);
  });

  it('préfère le roman à la pièce qui en est tirée', () => {
    expect(texts('Michel Strogoff', ['Jules Verne'], 'fr')).toEqual([7442]);
  });

  it('propose tous les tomes, dans l’ordre', () => {
    expect(texts('Les Misérables', ['Victor Hugo'], 'fr', ['135'])).toEqual([
      17489, 17493, 17494, 17518, 17519,
    ]);
  });

  it('propose les deux moitiés d’une œuvre distinguées par leur sous-titre', () => {
    expect(texts('Les Contemplations', ['Victor Hugo'], 'fr')).toEqual([29843, 29844]);
  });

  it('reconnaît un auteur par une autre graphie de son nom', () => {
    expect(texts('Crime and Punishment', ['Фёдор Достоевский'], 'en')).toEqual([]);
    expect(
      texts('Crime and Punishment', ['Фёдор Достоевский', 'Fyodor Dostoyevsky'], 'en'),
    ).toEqual([2554]);
  });

  it('refuse un livre de même titre mais d’un autre auteur', () => {
    expect(texts('Germinal', ['Jeanne Dupont'], 'fr')).toEqual([]);
  });

  it('ne confond pas un nom de famille avec un prénom, ni deux auteurs de même nom', () => {
    expect(texts('Poems', ['Thomas Gray'], 'en')).toEqual([]);
    expect(texts('Poems', ['Dylan Thomas'], 'en')).toEqual([]);
    expect(texts('Poems', ['Edward Thomas'], 'en')).toEqual([22423]);
    const dante = ['Dante Gabriel Rossetti', 'Gabriel Charles Dante Rossetti'];
    expect(texts('Poems', dante, 'en')).toEqual([]);
    expect(texts('Poems', ['Christina Georgina Rossetti'], 'en')).toEqual([19188]);
  });

  it('accepte un nom de famille seul quand aucun prénom n’est connu', () => {
    expect(texts('Les malheurs de Sophie', ['Comtesse de Ségur'], 'fr')).toEqual([15058]);
  });

  it('suit le numéro connu d’Open Library quand plusieurs éditions existent', () => {
    expect(texts('Frankenstein', ['Mary Shelley'], 'en')).toEqual([84]);
    expect(texts('Frankenstein', ['Mary Shelley'], 'en', ['41445'])).toEqual([41445]);
  });

  it('ignore un fichier d’index abîmé', () => {
    const row: GutenbergRow = [1, 'fr', 0, 'Titre', ['auteur']];
    expect(rowsOf({ titre: [row, [2], null] }, 'titre')).toEqual([row]);
    expect(rowsOf('<!doctype html>', 'titre')).toEqual([]);
    expect(rowsOf({}, 'constructor')).toEqual([]);
  });
});
