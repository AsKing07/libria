# Libria

La bibliothèque sociale : lire et écouter des livres, les annoter, les découvrir en swipant et les partager en communauté, jusqu’à des salons de lecture en direct.

Projet Angular · M2 · B-School Coding Factory.

## Équipe

| Membre | Product Owner de |
|---|---|
| SONON Charbel | Socle & comptes, Annotations, Abonnement |
| BAOUZ Sabine | Catalogue & cartes, Découverte, Événements |
| SOUZA GOMES Dandara | Lecture & écoute, Salons de lecture, Engagement (bonus) |
| MABOMESI Loïc Vanel | Ma bibliothèque, Communautés, Quiz & classements |

Suivi : tableau Jira **LIB** sur bschool.atlassian.net. Règles de travail : [CONTRIBUTING.md](CONTRIBUTING.md).

## Architecture

Un seul dépôt, deux parties :

| Partie | Dossier | Rôle |
|---|---|---|
| **Front** | `src/` | Application Angular 22 (standalone, signals, control flow, zoneless), PWA, FR / EN |
| **Back** | `supabase/` | Supabase : base PostgreSQL et règles d’accès (RLS), authentification, temps réel, stockage, Edge Functions (webhook Stripe, jetons LiveKit) |

Modèle de données : [docs/modele-donnees.md](docs/modele-donnees.md).

```
src/app/
  core/        services transverses : supabase, access (niveaux), i18n, network
  shared/      composants réutilisables (bandeau hors connexion…)
  features/    une fonctionnalité = un dossier (catalogue, bibliotheque, lecture…)
public/i18n/   traductions fr.json et en.json
supabase/      configuration, migrations SQL, Edge Functions
e2e/           tests de bout en bout (Playwright)
docs/          modèle de données
```

## Installation

Prérequis : **Node.js 24.15 ou plus récent** (`node --version`) et Git.

```bash
git clone https://github.com/AsKing07/libria.git
cd libria
npm install
cp .env.example .env      # puis remplir les deux valeurs Supabase (Project Settings → API)
npm start                 # http://localhost:4200
```

Le fichier `.env` n’est jamais commité. `npm start`, `npm run build` et `npm test` génèrent `src/environments/environment.generated.ts` à partir de lui.

## Commandes

| Commande | Effet |
|---|---|
| `npm start` | Serveur de développement sur http://localhost:4200 |
| `npm run build` | Build de production dans `dist/libria/browser` (service worker inclus) |
| `npm test` | Tests unitaires Vitest en mode surveillance |
| `npm run test:ci` | Tests unitaires, une seule passe (CI) |
| `npm run lint` | ESLint : aucun `any`, standalone, OnPush, control flow |
| `npm run e2e` | Tests de bout en bout Playwright (première fois : `npx playwright install chromium`) |
| `npm run db:types` | Régénère les types TypeScript de la base (après `npx supabase link`) |

Le mode hors connexion (service worker) ne fonctionne qu’avec un build de production : `npm run build` puis `npx http-server dist/libria/browser -p 8080`.

## Base de données

1. Créer le projet sur supabase.com, puis copier l’URL et la clé `anon` dans `.env`.
2. Appliquer les migrations de `supabase/migrations/`, dans l’ordre : SQL Editor (coller puis Run), ou `npx supabase link --project-ref <ref>` puis `npx supabase db push`.
3. Régénérer les types : `npm run db:types`.

## Déploiement

Front sur **Vercel**, relié au dépôt GitHub. Chaque Pull Request reçoit une URL de prévisualisation ; chaque fusion dans `main` part en production. Variables à définir dans Vercel : `SUPABASE_URL`, `SUPABASE_ANON_KEY`.

## Versions

Une version par sprint, taguée sur `main` à la revue de sprint.

| Version | Sprint | Date | Contenu | En ligne |
|---|---|---|---|---|
| v0.1.0 | Sprint 1 · Fondations | 18 déc. 2026 | à venir | — |
