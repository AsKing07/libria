import { describe, expect, it } from 'vitest';
import { canAccess, levelOf, remainingSlots, remainingToday } from './access.rules';

describe('niveau d’un utilisateur', () => {
  it('un visiteur non connecté est « visitor »', () => {
    expect(levelOf(null)).toBe('visitor');
  });

  it('le rôle admin l’emporte sur l’offre', () => {
    expect(levelOf({ role: 'admin', plan: 'free' })).toBe('admin');
  });

  it('l’offre décide du niveau d’un utilisateur', () => {
    expect(levelOf({ role: 'user', plan: 'free' })).toBe('free');
    expect(levelOf({ role: 'user', plan: 'premium' })).toBe('premium');
  });
});

describe('accès aux fonctionnalités', () => {
  it('un visiteur voit le catalogue et lit les livres, pas la bibliothèque', () => {
    expect(canAccess('visitor', 'catalogue')).toBe(true);
    expect(canAccess('visitor', 'reading')).toBe(true);
    expect(canAccess('visitor', 'library')).toBe(false);
  });

  it('un compte gratuit propose des quiz et crée des groupes', () => {
    expect(canAccess('free', 'quizCreate')).toBe(true);
    expect(canAccess('free', 'groupsCreate')).toBe(true);
    expect(canAccess('visitor', 'quizCreate')).toBe(false);
  });

  it('le hors ligne, les salons en direct et les statistiques sont réservés au Premium', () => {
    for (const feature of ['offlineDownload', 'roomsHost', 'readingStats'] as const) {
      expect(canAccess('free', feature)).toBe(false);
      expect(canAccess('premium', feature)).toBe(true);
    }
  });

  it('un niveau supérieur hérite de tout ce qu’ont les niveaux inférieurs', () => {
    expect(canAccess('admin', 'roomsHost')).toBe(true);
    expect(canAccess('premium', 'quizPlay')).toBe(true);
  });

  it('seul un admin modère', () => {
    expect(canAccess('premium', 'moderation')).toBe(false);
    expect(canAccess('admin', 'moderation')).toBe(true);
  });
});

describe('playlists et groupes privés', () => {
  it('un compte gratuit a 3 playlists et 1 groupe privé', () => {
    expect(remainingSlots('free', 'playlists', 1)).toBe(2);
    expect(remainingSlots('free', 'playlists', 5)).toBe(0);
    expect(remainingSlots('free', 'privateGroups', 0)).toBe(1);
  });

  it('Premium est illimité, un visiteur ne crée rien', () => {
    expect(remainingSlots('premium', 'playlists', 40)).toBe(Number.POSITIVE_INFINITY);
    expect(remainingSlots('visitor', 'privateGroups', 0)).toBe(0);
  });
});

describe('quota de Match par jour', () => {
  it('un lecteur gratuit a 20 swipes par jour', () => {
    expect(remainingToday('free', 'match', 0)).toBe(20);
    expect(remainingToday('free', 'match', 15)).toBe(5);
  });

  it('le quota ne descend jamais sous zéro', () => {
    expect(remainingToday('free', 'match', 25)).toBe(0);
  });

  it('Premium est illimité, un visiteur n’a aucun swipe', () => {
    expect(remainingToday('premium', 'match', 500)).toBe(Number.POSITIVE_INFINITY);
    expect(remainingToday('visitor', 'match', 0)).toBe(0);
  });
});
