import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { ReadingStore, parsePosition, parsePrefs, type ReadingPosition } from './reading.store';

const position: ReadingPosition = {
  cfi: 'epubcfi(/6/8!/4/2/1:0)',
  spineIndex: 3,
  fraction: 0.5,
  percent: 42.3,
  modified: '2026-11-07',
};

describe('position de lecture', () => {
  beforeEach(() => localStorage.clear());

  it('reprend la position de chaque texte séparément', () => {
    const store = TestBed.inject(ReadingStore);
    store.savePosition(1342, position);
    expect(store.position(1342)).toEqual(position);
    expect(store.position(14155)).toBeNull();
    store.forgetPosition(1342);
    expect(store.position(1342)).toBeNull();
  });

  it('ignore une position abîmée', () => {
    expect(parsePosition({ ...position, spineIndex: -1 })).toBeNull();
    expect(parsePosition({ ...position, percent: '42' })).toBeNull();
    expect(parsePosition(null)).toBeNull();
    localStorage.setItem('libria.lecture.position.1342', '{');
    expect(TestBed.inject(ReadingStore).position(1342)).toBeNull();
  });
});

describe('réglages de lecture', () => {
  it('suit le thème du système tant que le lecteur n’a rien choisi', () => {
    expect(parsePrefs(null, true)).toEqual({ fontSize: 100, night: true });
    expect(parsePrefs({ fontSize: 140, night: false }, true)).toEqual({
      fontSize: 140,
      night: false,
    });
  });

  it('refuse une taille hors limites', () => {
    expect(parsePrefs({ fontSize: 5000 }, false).fontSize).toBe(100);
  });
});
