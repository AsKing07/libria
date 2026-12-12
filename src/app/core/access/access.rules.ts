/**
 * Matrice des niveaux d'accès de Libria (fiche produit, section « Fonctionnalités par niveau »).
 * Fonctions pures, sans Angular : c'est la règle métier, testée dans access.rules.spec.ts.
 */

export const LEVELS = ['visitor', 'free', 'premium', 'admin'] as const;
export type Level = (typeof LEVELS)[number];

export type Feature =
  | 'catalogue'
  | 'preview'
  | 'fullReading'
  | 'library'
  | 'offlineApp'
  | 'offlineDownload'
  | 'annotationsRead'
  | 'annotationsWrite'
  | 'match'
  | 'groupsJoin'
  | 'groupsCreate'
  | 'roomsListen'
  | 'roomsHost'
  | 'quizPlay'
  | 'quizCreate'
  | 'eventsView'
  | 'eventsRegister'
  | 'challenges'
  | 'moderation';

/** Niveau minimal requis pour chaque fonctionnalité. Un niveau supérieur hérite de tout. */
export const MIN_LEVEL: Readonly<Record<Feature, Level>> = {
  catalogue: 'visitor',
  preview: 'visitor',
  annotationsRead: 'visitor',
  eventsView: 'visitor',
  library: 'free',
  offlineApp: 'free',
  annotationsWrite: 'free',
  match: 'free',
  groupsJoin: 'free',
  roomsListen: 'free',
  quizPlay: 'free',
  eventsRegister: 'free',
  challenges: 'free',
  fullReading: 'premium',
  offlineDownload: 'premium',
  groupsCreate: 'premium',
  roomsHost: 'premium',
  quizCreate: 'premium',
  moderation: 'admin',
};

/** Quotas journaliers ; une fonctionnalité absente de la table est illimitée. */
export const DAILY_QUOTA: Readonly<Partial<Record<Feature, Partial<Record<Level, number>>>>> = {
  match: { free: 20 },
};

export const rank = (level: Level): number => LEVELS.indexOf(level);

export function canAccess(level: Level, feature: Feature): boolean {
  return rank(level) >= rank(MIN_LEVEL[feature]);
}

/** Nombre d'utilisations restantes aujourd'hui : 0 si interdit, Infinity si illimité. */
export function remainingToday(level: Level, feature: Feature, usedToday: number): number {
  if (!canAccess(level, feature)) return 0;
  const quota = DAILY_QUOTA[feature]?.[level];
  if (quota === undefined) return Number.POSITIVE_INFINITY;
  return Math.max(0, quota - Math.max(0, usedToday));
}

/** Champs du profil utiles au calcul du niveau (colonnes text de la table profiles, valeurs bornées par des CHECK). */
export interface LevelSource {
  role: string;
  plan: string;
}

export function levelOf(profile: LevelSource | null): Level {
  if (!profile) return 'visitor';
  if (profile.role === 'admin') return 'admin';
  return profile.plan === 'premium' ? 'premium' : 'free';
}
