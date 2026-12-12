// Génère src/environments/environment.generated.ts à partir des variables d'environnement
// (Vercel, CI) ou du fichier .env local. Ce fichier est ignoré par Git : aucune clé n'est commitée.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const fichierEnv = '.env';
const locales = {};
if (existsSync(fichierEnv)) {
  for (const ligne of readFileSync(fichierEnv, 'utf8').split(/\r?\n/)) {
    const m = ligne.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) locales[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

const lire = (nom) => process.env[nom] ?? locales[nom] ?? '';
const valeurs = {
  supabaseUrl: lire('SUPABASE_URL'),
  supabaseAnonKey: lire('SUPABASE_ANON_KEY'),
};

if (!valeurs.supabaseUrl || !valeurs.supabaseAnonKey) {
  console.warn('[env] SUPABASE_URL ou SUPABASE_ANON_KEY manquant : copie .env.example en .env et remplis-le.');
}

writeFileSync(
  'src/environments/environment.generated.ts',
  `// Fichier généré par scripts/generer-env.mjs. Ne pas modifier, ne pas commiter.\n` +
    `export const generatedEnv: { supabaseUrl: string; supabaseAnonKey: string } = ${JSON.stringify(valeurs, null, 2)};\n`,
);
