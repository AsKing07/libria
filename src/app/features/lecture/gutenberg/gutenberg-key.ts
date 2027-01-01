/**
 * Clé de titre de l'index Project Gutenberg. Partagée par l'application et par
 * scripts/index-gutenberg.mjs : les deux doivent calculer exactement la même clé.
 * Node lit ce fichier tel quel, il n'utilise donc que des types effaçables et aucun import.
 */

/** Ligne de l'index : numéro Gutenberg, langue, tome (0 : texte entier), titre, noms des auteurs. */
export type GutenbergRow = [
  id: number,
  lang: string,
  volume: number,
  title: string,
  authors: string[],
];

/** Un fichier de l'index : les lignes rangées par clé de titre. */
export type GutenbergShard = Record<string, GutenbergRow[]>;

export const SHARD_COUNT = 64;

/** Sans accent ni ponctuation, en minuscules : « L'Œuvre » devient « l oeuvre ». */
export function normalizeText(value: string): string {
  return value
    .replace(/œ/gi, 'oe')
    .replace(/æ/gi, 'ae')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const VOLUME =
  /[,.\-— ]*\(?\b(?:tome|volume|vol|partie|part|livre|t)\b\.?\s*([ivxlc]+|\d+|premi[eè]re?|deuxi[eè]me|seconde?|troisi[eè]me|quatri[eè]me)\b.*$/i;
const ORDINALS: Readonly<Record<string, number>> = {
  premier: 1,
  premiere: 1,
  deuxieme: 2,
  second: 2,
  seconde: 2,
  troisieme: 3,
  quatrieme: 4,
};
const ROMAN: Readonly<Record<string, number>> = { i: 1, v: 5, x: 10, l: 50, c: 100 };

function volumeNumber(raw: string): number {
  const value = normalizeText(raw);
  if (/^\d+$/.test(value)) return Number(value);
  const ordinal = ORDINALS[value];
  if (ordinal) return ordinal;
  const digits = [...value].map((letter) => ROMAN[letter] ?? 0);
  return digits.reduce(
    (total, digit, index) => total + (digit < (digits[index + 1] ?? 0) ? -digit : digit),
    0,
  );
}

/** Numéro du tome écrit dans le titre, 0 si c'est un texte entier. */
export function titleVolume(title: string): number {
  const match = VOLUME.exec(firstLine(title));
  return match?.[1] ? volumeNumber(match[1]) : 0;
}

/** Le catalogue met souvent le sous-titre à la ligne. */
function firstLine(title: string): string {
  return title.trim().split(/\r?\n/)[0] ?? '';
}

/** Titre principal comparable : sans tome, sous-titre ni article de tête. Vide si rien n'est lisible. */
export function titleKey(title: string): string {
  const main = firstLine(title)
    .replace(VOLUME, '')
    .split(/\s*[:;([]|,\s+(?:ou|or)\s/i)[0];
  return normalizeText(main ?? '').replace(/^(?:le|la|les|l|un|une|the|a|an) /, '');
}

/** Fichier de l'index où se trouve une clé (FNV-1a sur 32 bits), de « 00 » à « 3f ». */
export function shardName(key: string): string {
  let hash = 2166136261;
  for (let index = 0; index < key.length; index += 1) {
    hash = Math.imul(hash ^ key.charCodeAt(index), 16777619);
  }
  return ((hash >>> 0) % SHARD_COUNT).toString(16).padStart(2, '0');
}
