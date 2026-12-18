/**
 * Matrice des niveaux d'accès de Libria.
 * Fonctions pures, sans Angular : c'est la règle métier, testée dans access.rules.spec.ts.
 *
 * Décision du 18/12 (LIB-25) : tous les livres restent gratuits, car ils sont du domaine public
 * (Project Gutenberg, LibriVox). Premium donne accès à ce qui coûte à Libria ou lui est propre :
 * animer un salon en direct, lire et écouter hors ligne, playlists et groupes privés illimités,
 * statistiques de lecture. Cette règle remplace l'aperçu de 10 % de la fiche projet.
 */

export const LEVELS = ['visitor', 'free', 'premium', 'admin'] as const;
export type Level = (typeof LEVELS)[number];

export type Feature =
  | 'catalogue'
  | 'reading'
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
  | 'readingStats'
  | 'eventsView'
  | 'eventsRegister'
  | 'challenges'
  | 'moderation';

/** Niveau minimal requis pour chaque fonctionnalité. Un niveau supérieur hérite de tout. */
export const MIN_LEVEL: Readonly<Record<Feature, Level>> = {
  catalogue: 'visitor',
  reading: 'visitor',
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
  groupsCreate: 'free',
  quizCreate: 'free',
  offlineDownload: 'premium',
  roomsHost: 'premium',
  readingStats: 'premium',
  moderation: 'admin',
};

/** Quotas journaliers ; une fonctionnalité absente de la table est illimitée. */
export const DAILY_QUOTA: Readonly<Partial<Record<Feature, Partial<Record<Level, number>>>>> = {
  match: { free: 20 },
};

/** Éléments dont le nombre total est plafonné pour un compte gratuit. */
export type Limited = 'playlists' | 'privateGroups';

/** Nombre maximal par niveau ; un niveau absent de la table est illimité. */
export const MAX_OWNED: Readonly<Record<Limited, Partial<Record<Level, number>>>> = {
  playlists: { free: 3 },
  privateGroups: { free: 1 },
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

/** Nombre d'éléments que l'on peut encore créer : 0 pour un visiteur, Infinity si illimité. */
export function remainingSlots(level: Level, item: Limited, owned: number): number {
  if (level === 'visitor') return 0;
  const max = MAX_OWNED[item][level];
  if (max === undefined) return Number.POSITIVE_INFINITY;
  return Math.max(0, max - Math.max(0, owned));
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
