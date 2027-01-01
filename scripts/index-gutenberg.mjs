// Génère public/gutenberg/index/*.json : les textes français et anglais de Project Gutenberg que
// l'on peut proposer en France. À relancer chaque mois de janvier (le domaine public avance d'un an)
// ou pour prendre les nouveautés : npm run index:gutenberg
// Un catalogue déjà téléchargé peut être donné : npm run index:gutenberg -- chemin/pg_catalog.csv.gz
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import {
  SHARD_COUNT,
  normalizeText,
  shardName,
  titleKey,
  titleVolume,
} from '../src/app/features/lecture/gutenberg/gutenberg-key.ts';

const CATALOGUE = 'https://www.gutenberg.org/cache/epub/feeds/pg_catalog.csv.gz';
const DOSSIER = 'public/gutenberg/index';
// France : 70 ans après l'année de la mort du dernier auteur, traducteur ou illustrateur.
const DERNIERE_ANNEE = new Date().getFullYear() - 71;
// Ces mots désignent une adaptation où qu'ils soient ; les suivants seulement dans le sous-titre
// (« Michel Strogoff: Pièce à grand spectacle », mais pas « Le Fantôme de l'Opéra »).
const ADAPTATION =
  /\b(libretto|retold|adapted|abridged|simplified|words of one syllable)\b|\babr[eé]g[eé]/i;
const SOUS_TITRE_ADAPTATION =
  /[:;(\n].*\b(pi[eè]ce|op[eé]ra|drama|play in|adaptation|for children)\b/is;

/** Lecteur CSV : guillemets doublés et retours à la ligne dans les champs. */
function lireCsv(texte) {
  const lignes = [];
  let ligne = [];
  let champ = '';
  let entreGuillemets = false;
  for (let i = 0; i < texte.length; i += 1) {
    const c = texte[i];
    if (entreGuillemets) {
      if (c !== '"') champ += c;
      else if (texte[i + 1] === '"') {
        champ += '"';
        i += 1;
      } else entreGuillemets = false;
    } else if (c === '"') entreGuillemets = true;
    else if (c === ',' || c === '\n') {
      ligne.push(champ);
      champ = '';
      if (c === '\n') {
        lignes.push(ligne);
        ligne = [];
      }
    } else if (c !== '\r') champ += c;
  }
  return lignes;
}

/** Nom de famille puis initiale du prénom (« hugo|v »), qui change moins que lui d'une langue à l'autre. */
function nomCourt(personne) {
  const [famille, prenom = ''] = personne.split(',').map(normalizeText);
  return /^[a-z]/.test(prenom) ? `${famille}|${prenom[0]}` : famille;
}

/** « Hugo, Victor, 1802-1885; Hapgood, Isabel Florence, 1850-1928 [Translator] » */
function lirePersonnes(champ) {
  return champ
    .split(';')
    .map((personne) => personne.trim())
    .filter(Boolean)
    .map((personne) => ({
      nom: nomCourt(personne),
      role: /\[.+\]/.test(personne),
      // Avant notre ère : domaine public. Date inconnue : on ne propose pas le texte.
      mort: /BCE/.test(personne)
        ? 0
        : Number(/\d{3,4}\??\s*-\s*(\d{3,4})/.exec(personne)?.[1] ?? NaN),
    }));
}

const estAdaptation = (titre) => ADAPTATION.test(titre) || SOUS_TITRE_ADAPTATION.test(titre);

const local = process.argv[2];
let octets;
if (local) octets = readFileSync(local);
else {
  const reponse = await fetch(CATALOGUE);
  if (!reponse.ok) throw new Error(`Catalogue Gutenberg : HTTP ${reponse.status}`);
  octets = Buffer.from(await reponse.arrayBuffer());
}
const [entete, ...lignes] = lireCsv(gunzipSync(octets).toString('utf8'));
if (entete.slice(0, 6).join() !== 'Text#,Type,Issued,Title,Language,Authors') {
  throw new Error(`Colonnes inattendues : ${entete.join()}`);
}

const fichiers = new Map();
let gardes = 0;
for (const [id, type, , titre, langue, auteurs] of lignes) {
  if (type !== 'Text' || (langue !== 'fr' && langue !== 'en') || estAdaptation(titre)) continue;
  const personnes = lirePersonnes(auteurs);
  if (!personnes.length || !personnes.every((personne) => personne.mort <= DERNIERE_ANNEE))
    continue;
  const noms = personnes
    .filter((personne) => !personne.role && personne.nom)
    .map((personne) => personne.nom);
  const cle = titleKey(titre);
  if (!cle || !noms.length) continue;

  const nom = shardName(cle);
  const fichier = fichiers.get(nom) ?? {};
  fichiers.set(nom, fichier);
  const titreCourt = titre
    .trim()
    .replace(/\s*\r?\n\s*/g, ' : ')
    .replace(/\s+/g, ' ');
  (Object.hasOwn(fichier, cle) ? fichier[cle] : (fichier[cle] = [])).push([
    Number(id),
    langue,
    titleVolume(titre),
    titreCourt.length > 120 ? `${titreCourt.slice(0, 119)}…` : titreCourt,
    noms,
  ]);
  gardes += 1;
}

if (gardes < 30_000 || fichiers.size !== SHARD_COUNT) {
  throw new Error(`Index anormal : ${gardes} textes, ${fichiers.size} fichiers. Rien n'est écrit.`);
}
rmSync(DOSSIER, { recursive: true, force: true });
mkdirSync(DOSSIER, { recursive: true });
for (const [nom, contenu] of fichiers)
  writeFileSync(`${DOSSIER}/${nom}.json`, JSON.stringify(contenu));
console.log(
  `[gutenberg] ${gardes} textes dans ${fichiers.size} fichiers (morts avant ${DERNIERE_ANNEE + 1}).`,
);
