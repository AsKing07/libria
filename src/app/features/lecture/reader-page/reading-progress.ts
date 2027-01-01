/** Avancement dans un livre, calculé d'après la taille de ses chapitres (immédiat, même pour un gros livre). */

/** Pourcentage lu, de 0 à 100. `fraction` : avancement dans le chapitre courant, de 0 à 1. */
export function readingPercent(
  chapterSizes: readonly number[],
  chapter: number,
  fraction: number,
): number {
  const total = chapterSizes.reduce((sum, size) => sum + size, 0);
  if (!total) return 0;
  const before = chapterSizes.slice(0, chapter).reduce((sum, size) => sum + size, 0);
  const read = before + (chapterSizes[chapter] ?? 0) * fraction;
  return Math.min(100, Math.max(0, (read / total) * 100));
}

/** Adresse EPUB complète (CFI) : une adresse malformée bloque epub.js définitivement. */
export function isCfi(value: string | null): value is string {
  return value !== null && /^epubcfi\(\/6\/\d+(\[[^\]]*\])?!\/\d+[^()]*\)$/.test(value);
}

export interface SwipePoint {
  x: number;
  y: number;
}

/** Glissement horizontal franc : 1 page suivante, -1 page précédente, 0 rien. */
export function swipeDirection(from: SwipePoint, to: SwipePoint): -1 | 0 | 1 {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) < 50 || Math.abs(dx) < 1.5 * Math.abs(dy)) return 0;
  return dx < 0 ? 1 : -1;
}
