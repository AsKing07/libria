/** Contrôle et conversion des numéros ISBN. Seul un ISBN-13 valide sert à construire un lien. */

const clean = (value: string): string => value.replace(/[\s\-\u2010-\u2015]/g, '').toUpperCase();

/** Somme pondérée 1, 3, 1, 3… : base de la clé de contrôle d'un ISBN-13. */
const weightedSum = (digits: string): number =>
  [...digits].reduce((sum, digit, index) => sum + Number(digit) * (index % 2 ? 3 : 1), 0);

function isIsbn13(value: string): boolean {
  return /^97[89]\d{10}$/.test(value) && weightedSum(value) % 10 === 0;
}

function isIsbn10(value: string): boolean {
  if (!/^\d{9}[\dX]$/.test(value)) return false;
  const sum = [...value].reduce(
    (total, char, index) => total + (char === 'X' ? 10 : Number(char)) * (10 - index),
    0,
  );
  return sum % 11 === 0;
}

/** ISBN-13 sans tirets, converti depuis un ISBN-10 si besoin. null si la clé de contrôle est fausse. */
export function toIsbn13(raw: string): string | null {
  const value = clean(raw);
  if (isIsbn13(value)) return value;
  if (!isIsbn10(value)) return null;
  const body = '978' + value.slice(0, 9);
  return body + String((10 - (weightedSum(body) % 10)) % 10);
}

/** Zone linguistique de l'ISBN : 978-2 et 979-10 pour le français, 978-0 et 978-1 pour l'anglais. */
const LANGUAGE_PREFIX: Readonly<Record<string, RegExp>> = {
  fr: /^(9782|97910)/,
  en: /^(9780|9781)/,
};

export function isIsbnOfLanguage(isbn: string, locale: string): boolean {
  return LANGUAGE_PREFIX[locale]?.test(isbn) ?? false;
}
