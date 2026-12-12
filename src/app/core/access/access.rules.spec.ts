import { describe, expect, it } from 'vitest';
import { canAccess, levelOf, remainingToday } from './access.rules';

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
  it('un visiteur voit le catalogue et l’aperçu, pas la bibliothèque', () => {
    expect(canAccess('visitor', 'catalogue')).toBe(true);
    expect(canAccess('visitor', 'preview')).toBe(true);
    expect(canAccess('visitor', 'library')).toBe(false);
  });

  it('la lecture complète et le téléchargement hors connexion sont réservés au Premium', () => {
    expect(canAccess('free', 'fullReading')).toBe(false);
    expect(canAccess('free', 'offlineDownload')).toBe(false);
    expect(canAccess('premium', 'fullReading')).toBe(true);
    expect(canAccess('premium', 'offlineDownload')).toBe(true);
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
