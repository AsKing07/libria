import { describe, expect, it } from 'vitest';
import { isCfi, readingPercent, swipeDirection } from './reading-progress';

describe('avancement', () => {
  it('pondère chaque chapitre par sa taille', () => {
    expect(readingPercent([100, 300], 0, 0)).toBe(0);
    expect(readingPercent([100, 300], 1, 0)).toBe(25);
    expect(readingPercent([100, 300], 1, 0.5)).toBe(62.5);
  });

  it('reste entre 0 et 100, même sans taille connue', () => {
    expect(readingPercent([], 0, 0)).toBe(0);
    expect(readingPercent([0, 0], 1, 1)).toBe(0);
    expect(readingPercent([10], 5, 1)).toBe(100);
  });
});

describe('adresse dans le livre', () => {
  it('accepte une adresse complète et refuse le reste', () => {
    expect(isCfi('epubcfi(/6/8!/4/2[id]/1:12)')).toBe(true);
    expect(isCfi('epubcfi(garbage)')).toBe(false);
    expect(isCfi(null)).toBe(false);
  });
});

describe('balayage', () => {
  it('tourne la page sur un geste horizontal franc', () => {
    expect(swipeDirection({ x: 200, y: 100 }, { x: 100, y: 110 })).toBe(1);
    expect(swipeDirection({ x: 100, y: 100 }, { x: 200, y: 110 })).toBe(-1);
  });

  it('ignore un appui ou un geste vertical', () => {
    expect(swipeDirection({ x: 100, y: 100 }, { x: 110, y: 100 })).toBe(0);
    expect(swipeDirection({ x: 100, y: 100 }, { x: 40, y: 300 })).toBe(0);
  });
});
