import { Injectable, signal } from '@angular/core';

/** Dernière position lue. `cfi` est l'adresse exacte dans l'EPUB ; le reste sert si elle est périmée. */
export interface ReadingPosition {
  cfi: string | null;
  /** Numéro du chapitre (fichier de l'EPUB), puis avancement dans ce chapitre, de 0 à 1. */
  spineIndex: number;
  fraction: number;
  /** Avancement dans le livre, de 0 à 100. */
  percent: number;
  /** Date de l'édition : Gutenberg régénère ses fichiers, une adresse exacte peut alors changer. */
  modified: string | null;
}

export interface ReaderPrefs {
  /** Taille du texte en pourcentage. */
  fontSize: number;
  night: boolean;
}

export const FONT_SIZES = { min: 80, max: 200, step: 10 } as const;

const PREFS_KEY = 'libria.lecture.reglages';
const positionKey = (id: number): string => `libria.lecture.position.${id}`;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;
const isNumber = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && value >= min && value <= max;

function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') as unknown;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Stockage plein ou refusé : la lecture continue, sans reprise.
  }
}

export function parsePosition(value: unknown): ReadingPosition | null {
  if (!isRecord(value)) return null;
  const { cfi, spineIndex, fraction, percent, modified } = value;
  if (!isNumber(spineIndex, 0, 1e5) || !Number.isInteger(spineIndex)) return null;
  if (!isNumber(fraction, 0, 1) || !isNumber(percent, 0, 100)) return null;
  return {
    cfi: typeof cfi === 'string' ? cfi : null,
    spineIndex,
    fraction,
    percent,
    modified: typeof modified === 'string' ? modified : null,
  };
}

export function parsePrefs(value: unknown, systemNight: boolean): ReaderPrefs {
  const prefs = isRecord(value) ? value : {};
  const { fontSize, night } = prefs;
  return {
    fontSize: isNumber(fontSize, FONT_SIZES.min, FONT_SIZES.max) ? fontSize : 100,
    night: typeof night === 'boolean' ? night : systemNight,
  };
}

/**
 * Position et réglages de lecture, gardés sur l'appareil (LIB-23).
 * La synchronisation entre appareils (LIB-26) se branchera ici.
 */
@Injectable({ providedIn: 'root' })
export class ReadingStore {
  private readonly _prefs = signal(
    parsePrefs(
      read(PREFS_KEY),
      typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches,
    ),
  );
  readonly prefs = this._prefs.asReadonly();

  setPrefs(change: Partial<ReaderPrefs>): void {
    this._prefs.update((prefs) => ({ ...prefs, ...change }));
    write(PREFS_KEY, this._prefs());
  }

  position(id: number): ReadingPosition | null {
    return parsePosition(read(positionKey(id)));
  }

  savePosition(id: number, position: ReadingPosition): void {
    write(positionKey(id), position);
  }

  forgetPosition(id: number): void {
    try {
      localStorage.removeItem(positionKey(id));
    } catch {
      // Stockage refusé : il n'y avait rien à oublier.
    }
  }
}
