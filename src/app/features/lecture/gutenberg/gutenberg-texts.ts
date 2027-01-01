import { normalizeText, type GutenbergRow, type GutenbergShard } from './gutenberg-key';

/** Un texte de Project Gutenberg que l'on peut ouvrir dans le lecteur. */
export interface GutenbergText {
  id: number;
  /** 0 : texte entier. */
  volume: number;
  title: string;
}

function isRow(value: unknown): value is GutenbergRow {
  return (
    Array.isArray(value) &&
    typeof value[0] === 'number' &&
    typeof value[1] === 'string' &&
    typeof value[2] === 'number' &&
    typeof value[3] === 'string' &&
    Array.isArray(value[4]) &&
    value[4].every((name: unknown) => typeof name === 'string')
  );
}

/** Lignes d'une clé de titre dans un fichier de l'index ; vide si le contenu est inattendu. */
export function rowsOf(shard: unknown, key: string): readonly GutenbergRow[] {
  if (typeof shard !== 'object' || shard === null || !key || !Object.hasOwn(shard, key)) return [];
  const rows: unknown = (shard as GutenbergShard)[key];
  return Array.isArray(rows) ? rows.filter(isRow) : [];
}

const subtitle = (title: string): string => normalizeText(/[:;(]\s*(.+)$/.exec(title)?.[1] ?? '');

/** Garde le premier texte de chaque groupe ; les lignes sont déjà rangées par préférence. */
function firstOfEach(
  rows: readonly GutenbergRow[],
  group: (row: GutenbergRow) => unknown,
): GutenbergRow[] {
  const seen = new Set<unknown>();
  return rows.filter((row) => {
    const key = group(row);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Mots qui accompagnent un nom de famille sans être un prénom : « comtesse de Ségur ». */
const NOT_A_FIRST_NAME =
  /^(?:de|du|des|d|la|le|von|van|comte|comtesse|marquis|marquise|baron|baronne|madame|mme|mrs|mr|lord|lady|sir|dr|saint)$/;

/**
 * L'auteur du catalogue (« gray|t ») est-il celui du livre ? Le nom de famille doit y être, et un
 * autre mot du même nom doit commencer par l'initiale : Thomas Gray n'est pas Edward Thomas.
 * Le premier nom qui donne un prénom décide : un auteur a parfois des dizaines d'autres graphies.
 * Le nom de famille seul ne suffit que si aucun ne donne de prénom (« comtesse de Ségur »).
 */
function isAuthor(author: string, names: readonly string[]): boolean {
  const [family = '', initial] = author.split('|');
  const firstNames = names
    .filter((name) => ` ${name} `.includes(` ${family} `))
    .map((name) =>
      ` ${name} `
        .replace(` ${family} `, ' ')
        .split(' ')
        .filter((word) => word && !NOT_A_FIRST_NAME.test(word)),
    );
  if (!firstNames.length) return false;
  const known = firstNames.find((words) => words.length);
  return !initial || !known || known.some((word) => word.startsWith(initial));
}

/**
 * Textes à proposer pour un livre, parmi les lignes qui portent son titre.
 * L'auteur doit être reconnu : jamais le titre seul (deux livres peuvent
 * avoir le même). Plusieurs textes ne sortent que s'ils se complètent : tomes, ou parties que
 * seul leur sous-titre distingue (« Les Contemplations »).
 */
export function chooseTexts(
  rows: readonly GutenbergRow[],
  book: { authors: readonly string[]; gutenbergIds: readonly string[] },
  lang: string,
): readonly GutenbergText[] {
  const authors = book.authors.map(normalizeText);
  const preferred = new Set(book.gutenbergIds);
  const matching = rows
    .filter(
      ([, rowLang, , , names]) => rowLang === lang && names.some((name) => isAuthor(name, authors)),
    )
    // D'abord les numéros connus d'Open Library, puis le plus ancien : c'est l'édition de référence.
    .sort(
      (a, b) =>
        Number(preferred.has(String(b[0]))) - Number(preferred.has(String(a[0]))) || a[0] - b[0],
    );

  const whole = matching.filter(([, , volume]) => volume === 0);
  let chosen: GutenbergRow[];
  if (whole.length) {
    const parts = firstOfEach(whole, (row) => subtitle(row[3]));
    const complementary = parts.length > 1 && parts.every((row) => subtitle(row[3]) !== '');
    chosen = complementary ? parts.sort((a, b) => a[0] - b[0]) : whole.slice(0, 1);
  } else {
    chosen = firstOfEach(matching, (row) => row[2]).sort((a, b) => a[2] - b[2]);
  }
  return chosen.map(([id, , volume, title]) => ({ id, volume, title }));
}
