# Libria

La bibliothèque sociale : lire et écouter des livres, les annoter, les découvrir en swipant et les partager en communauté, jusqu’à des salons de lecture en direct.

Projet Angular · M2 · B-School Coding Factory · Sprint 1 du 10 au **18 décembre 2026**.

> **Tu arrives sur le projet ?** Suis ce README **dans l’ordre**, de l’étape 1 à l’étape 7. Compte environ 30 minutes. À la fin, l’application tourne sur ton poste et tu sais comment livrer ta première story.

## Les documents du projet

| Document                                                                                              | Lien                                                                                                    |
| ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Fiche projet (1 page, celle rendue au prof)                                                           | [docs/fiche-projet.pdf](docs/fiche-projet.pdf)                                                          |
| **Fiche projet complète** (niveaux d’accès, valeur des fonctionnalités, versions, Definition of Done) | [docs/fiche-projet-complete.pdf](docs/fiche-projet-complete.pdf)                                        |
| **Modèle de données** (diagramme, tables par sprint, règles)                                          | [docs/modele-donnees.md](docs/modele-donnees.md)                                                        |
| **Design** (couleurs, typo, composants, règles)                                                       | [DESIGN.md](DESIGN.md) · page http://localhost:4200/design en local                                     |
| Règles de travail (branches, commits, PR, tests)                                                      | [CONTRIBUTING.md](CONTRIBUTING.md)                                                                      |
| Tableau Jira (stories, sprints)                                                                       | [bschool.atlassian.net · projet LIB](https://bschool.atlassian.net/jira/software/projects/LIB/boards/6) |
| Dashboard de l’équipe                                                                                 | [Libria · Tableau Scrum](https://claude.ai/artifact/CwBifRD4fKi5gAGzyWwUG4)                             |

---

## Étape 1 · Accepter les invitations (5 min)

Tu as reçu trois invitations par e-mail. Accepte-les toutes :

1. **GitHub** : le dépôt `AsKing07/libria`. Sans ça, tu ne peux pas cloner.
2. **Jira** : le site `bschool.atlassian.net`, projet **LIB**.
3. **Supabase** : l’organisation **BSchool Charbel**, qui contient le projet **Libria** (notre back-end).

Pas reçu une invitation ? Envoie à Charbel l’adresse e-mail de ton compte (et ton pseudo GitHub).

## Étape 2 · Installer les outils (10 min, une seule fois)

1. **Node.js 24.15 ou plus récent** (la version LTS actuelle convient).
   - Windows : `winget install OpenJS.NodeJS.LTS`, ou l’installeur de https://nodejs.org
   - Vérifie dans un **nouveau** terminal : `node --version` doit afficher `v24.15` ou plus (par exemple `v26.15.0`).
2. **Git** : `git --version` doit répondre. Sinon : https://git-scm.com
3. **VS Code** (conseillé), avec l’extension **Angular Language Service** : VS Code la propose à l’ouverture du projet.

## Étape 3 · Récupérer le projet (5 min)

Dans un terminal, dans le dossier où tu ranges tes projets :

```bash
git clone https://github.com/AsKing07/libria.git
cd libria
npm install
```

`npm install` prend une à deux minutes. Les avertissements `npm warn` sont normaux.

## Étape 4 · Brancher Supabase (5 min)

L’application lit l’adresse de Supabase et sa clé publique dans un fichier `.env`, **qui reste sur ton poste et n’est jamais commité**.

1. Crée le fichier à partir du modèle :
   - Windows (PowerShell) : `Copy-Item .env.example .env`
   - macOS / Linux : `cp .env.example .env`
2. Ouvre https://supabase.com/dashboard, projet **Libria** → **Project Settings** → **API Keys**.
3. Copie la clé **Publishable** (elle commence par `sb_publishable_`).
4. Colle-la dans `.env` après `SUPABASE_ANON_KEY=`. L’URL est déjà remplie. Résultat :
   ```
   SUPABASE_URL=https://gdjezdxsgawarexvgqsk.supabase.co
   SUPABASE_ANON_KEY=sb_publishable_…
   ```

Ne copie jamais la clé `secret` / `service_role` : elle donne tous les droits sur la base.

## Étape 5 · Lancer l’application (2 min)

```bash
npm start
```

Ouvre http://localhost:4200. Tu dois voir **« Que lisez-vous aujourd’hui ? »** et deux boutons **FR / EN** en haut à droite : clique sur EN, le texte passe en anglais.

Vérifie aussi que tout est vert chez toi avant de coder :

```bash
npm run lint
npm run test:ci
```

Si l’une de ces étapes échoue, regarde [Problèmes fréquents](#problèmes-fréquents) avant de demander de l’aide.

### Tester les favoris (LIB-27)

Ouvre [une fiche](http://localhost:4200/livre/OL45804W). Le cœur invite le visiteur à se connecter.
Une fois connecté, ajoute le livre, puis ouvre **Bibliothèque → Mes favoris** et recharge la page.
Le titre rouvre la fiche. Retire le livre avec le cœur de sa carte et vérifie la liste vide si c’était le dernier.
Voir le [contrat des favoris](docs/contrat-favoris.md) pour les identifiants et les tests entre comptes.

## Étape 6 · Comprendre le projet en 5 minutes

**Un seul dépôt, deux parties :**

| Partie | Dossier     | Rôle                                                                                                       |
| ------ | ----------- | ---------------------------------------------------------------------------------------------------------- |
| Front  | `src/`      | Application Angular 22 (standalone, signals, control flow), installable (PWA), en français et en anglais   |
| Back   | `supabase/` | Supabase : base PostgreSQL et règles d’accès (RLS), authentification, temps réel, stockage, Edge Functions |

**Où mettre ton code :**

```
src/app/
  core/          services communs à toute l'appli (ne pas dupliquer)
    access/        niveaux d'accès : AccessService, featureGuard, access.rules.ts (+ tests)
    supabase/      client Supabase chargé à la demande (`const supabase = await inject(SUPABASE)();`) et types de la base
    i18n/          langue (LanguageService) et chargement des traductions
    network/       état en ligne / hors ligne (OnlineService)
  shared/ui/     LA base visuelle : Button, Field, BookCard, EmptyState, ErrorState, LoadingCards, PageHeader, Mark, Icon
  features/      UNE FONCTIONNALITÉ = UN DOSSIER (catalogue/, auth/, bibliotheque/…)
  app.routes.ts  une route par fonctionnalité, chargée à la demande
public/i18n/     fr.json et en.json : TOUS les textes affichés
supabase/migrations/  scripts SQL de la base, un par changement
docs/            fiches projet et modèle de données
e2e/             tests de bout en bout (Playwright)
```

**Les 8 règles qui font échouer la CI ou la relecture :**

1. **Aucun `any`.** Une réponse d’API arrive en `unknown`, puis passe par une garde de type.
2. **Composants standalone, signals et `@if` / `@for`**. Pas de NgModule, pas de `*ngIf` / `*ngFor`.
3. **Aucun texte en dur** dans un template : ajoute la clé dans `fr.json` **et** `en.json`, puis utilise `{{ 'ma.cle' | transloco }}`.
4. **Les droits passent par `AccessService` / `featureGuard`**, jamais par un test de rôle écrit à la main.
5. **Tests unitaires sur la logique métier uniquement** (services, fonctions pures, validateurs) : au moins un test par règle de ta story.
6. **La base ne change que par une nouvelle migration** dans `supabase/migrations/`, avec la mise à jour de [docs/modele-donnees.md](docs/modele-donnees.md).
7. **Le design passe par la base commune** : composants de `src/app/shared/ui` et variables de `src/styles.scss`. Aucune couleur, taille ou rayon en dur. Avant de créer un composant, regarde la page http://localhost:4200/design ; règles dans [DESIGN.md](DESIGN.md). Cette base est un point de départ, pas un plan figé : un écran, un menu ou un composant peut s'ajouter ou changer, mais par une PR qui met aussi à jour `shared/ui`, la page `/design` et [DESIGN.md](DESIGN.md).
8. **Une page = un dossier, trois fichiers.** Chaque page de `src/app/features` a son `.ts`, son `.html` et son `.scss` séparés (exemple : `features/auth/login/login-page.ts`, `.html`, `.scss`). `ng generate component` le fait déjà ; ESLint refuse un `template:` ou des `styles:` écrits dans le `.ts` d'une page. Seuls les petits composants de `shared/ui` gardent tout dans un fichier.

Le détail est dans [CONTRIBUTING.md](CONTRIBUTING.md) ; les niveaux (visiteur, gratuit, Premium, admin) dans la [fiche projet complète](docs/fiche-projet-complete.pdf).

## Étape 7 · Livrer ta story, pas à pas

Exemple avec LIB-18 « Recherche de livres ». Remplace la clé et le titre par les tiens.

1. **Jira** : ouvre ta story, relis ses critères d’acceptation et regarde la section **Tickets liés** : si un ticket « est bloqué par » n’est pas **Terminé**, ne commence pas seul (voir [Dépendances entre tickets](#dépendances-entre-tickets)). Sinon, passe-la **En cours**.
2. **Crée ta branche** depuis `main` à jour :
   ```bash
   git switch main
   git pull
   git switch -c feature/LIB-18-recherche-livres
   ```
3. **Code** dans `src/app/features/<ta-fonctionnalite>/`. Lance `npm start` pour voir le résultat.
4. **Vérifie** avant chaque push :
   ```bash
   npm run lint
   npm run test:ci
   npm run build
   ```
5. **Commite** petit et souvent :
   ```bash
   git add -A
   git commit -m "feat(catalogue): recherche avec debounce"
   ```
6. **Pousse** ta branche :
   ```bash
   git push -u origin feature/LIB-18-recherche-livres
   ```
7. **Ouvre la Pull Request** sur GitHub (bouton « Compare & pull request »), titre `LIB-18 Recherche de livres`. Coche la checklist du modèle de PR.
8. **Jira** : passe la story **En revue** et demande une relecture à un membre de l’équipe.
9. Le **PO de l’epic** vérifie les critères d’acceptation. Corrige si besoin (nouveaux commits sur la même branche).
10. **CI verte + une approbation** → fusion (« Squash and merge »). Passe la story **Terminé** dans Jira.

Jamais de commit direct sur `main` : la branche est protégée (Pull Request, CI verte et une approbation obligatoires).

### Qui fait quoi au sprint 1

| Story  | Titre                               | Développeur·se | Bloquée par            |
| ------ | ----------------------------------- | -------------- | ---------------------- |
| LIB-13 | Socle technique + design system     | Charbel        | —                      |
| LIB-14 | Inscription                         | Charbel        | LIB-13                 |
| LIB-15 | Connexion et déconnexion            | Charbel        | LIB-13                 |
| LIB-18 | Consultation et recherche de livres | Loïc           | LIB-13                 |
| LIB-19 | Fiche livre                         | Sabine         | LIB-13                 |
| LIB-20 | Cartes dynamiques du catalogue      | Sabine         | LIB-13, LIB-18         |
| LIB-27 | Favoris                             | Dandara        | LIB-13, LIB-15, LIB-19 |

Jira fait foi : si l’affectation change, c’est le tableau Jira qui compte.

### Dépendances entre tickets

Dans Jira, chaque story affiche dans **Tickets liés** les tickets qu’elle **bloque** et ceux par qui elle **est bloquée**.

- **Avant de commencer** : si un ticket « est bloqué par » n’est pas **Terminé**, parle à son auteur·rice. Souvent, vous pouvez avancer en parallèle en vous mettant d’accord sur l’interface (le service, le modèle de données, la route) et en simulant le reste.
- **Bloqué en cours de route** (attente d’une réponse, d’une revue, d’un accès) : mets un **drapeau** sur la story (menu « … » → _Ajouter un indicateur_) avec un commentaire qui dit ce qui bloque, et préviens l’équipe. Le drapeau rend la carte orange sur le tableau.
- **Voir tout ce qui bloque** : recherche Jira `project = LIB AND issueLinkType = "is blocked by" AND statusCategory != Done`.
- **Ton ticket bloque les autres ?** Il passe en priorité : livre-le d’abord, en petites PR si besoin.

Objectif du sprint : _un visiteur crée un compte, cherche un livre, ouvre sa fiche et le met en favori._

---

## Référence

### Commandes

| Commande                  | Effet                                                                                       |
| ------------------------- | ------------------------------------------------------------------------------------------- |
| `npm start`               | Serveur de développement sur http://localhost:4200                                          |
| `npm run lint`            | ESLint : aucun `any`, standalone, OnPush, control flow                                      |
| `npm test`                | Tests unitaires Vitest, relancés à chaque modification                                      |
| `npm run test:ci`         | Tests unitaires, une seule passe (comme la CI)                                              |
| `npm run build`           | Build de production dans `dist/libria/browser`                                              |
| `npm run e2e`             | Tests de bout en bout (la première fois : `npx playwright install chromium`)                |
| `npm run index:gutenberg` | Régénère `public/gutenberg/index` (livres lisibles dans Libria), une fois par an environ    |
| `npm run db:types`        | Régénère les types de la base après une migration (la première fois : `npx supabase login`) |

### Équipe et Product Owners

| Membre              | Product Owner de                                        |
| ------------------- | ------------------------------------------------------- |
| SONON Charbel       | Socle & comptes, Annotations, Abonnement                |
| BAOUZ Sabine        | Catalogue & cartes, Découverte, Événements              |
| SOUZA GOMES Dandara | Lecture & écoute, Salons de lecture, Engagement (bonus) |
| MABOMESI Loïc Vanel | Ma bibliothèque, Communautés, Quiz & classements        |

### Base de données

- Projet Supabase **Libria**, organisation **BSchool Charbel**.
- Tables du sprint 1 : `profiles`, `books`, `favorites`. Le modèle complet et les tables à venir : [docs/modele-donnees.md](docs/modele-donnees.md).
- Ajouter une table : nouveau fichier `supabase/migrations/AAAAMMJJHHMMSS_description.sql`, appliqué dans Supabase (SQL Editor → coller → Run), puis `npm run db:types`. On ne modifie jamais une migration déjà appliquée.

### Lecteur d'ebooks (LIB-23)

- Les textes viennent de [Project Gutenberg](https://www.gutenberg.org) (français et anglais, libres de droits en France). `public/gutenberg/index` dit quel texte correspond à quel livre ; il se régénère avec `npm run index:gutenberg` et ne se modifie pas à la main.
- Gutenberg n'autorise pas les appels directs depuis un autre site : `/gutenberg/<n°>.epub` passe par une réécriture, dans `vercel.json` en ligne et `proxy.conf.json` en local. Les deux doivent rester identiques.
- Tout ce qui touche à epub.js est dans `features/lecture/reader-page/epub-engine.ts`. Sa version est figée : toute mise à jour se teste à la main (reprise, taille du texte, rotation).
- La position et les réglages restent sur l'appareil (`localStorage`). La synchronisation entre appareils est LIB-26.
- La mention « Project Gutenberg » et le lien vers sa licence sont obligatoires : ne pas les retirer.

### Mode hors connexion

Le service worker ne tourne qu’en build de production. Pour le tester :

```bash
npm run build
npx http-server dist/libria/browser -p 8080
```

Puis http://localhost:8080 → DevTools → onglet Network → **Offline**.

### Déploiement

Front sur **Vercel**, relié au dépôt :

- **Production** : https://libria-rosy.vercel.app, mise à jour à chaque fusion dans `main`.
- **Prévisualisation** : chaque Pull Request reçoit sa propre URL ; le bot Vercel la poste dans la PR. Teste-la avant de demander la relecture.
- Les variables `SUPABASE_URL` et `SUPABASE_ANON_KEY` sont réglées dans Vercel (Settings → Environment Variables) : rien à faire de ton côté.

### Problèmes fréquents

| Symptôme                                             | Solution                                                                                                            |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `The Angular CLI requires a minimum Node.js version` | Node trop ancien : refais l’étape 2, puis ouvre un **nouveau** terminal.                                            |
| `[env] SUPABASE_URL ou SUPABASE_ANON_KEY manquant`   | Le fichier `.env` manque ou est vide : refais l’étape 4.                                                            |
| `Cannot find module './environment.generated'`       | Lance la commande via `npm` (`npm start`, `npm test`…) et non `ng` directement : c’est `npm` qui génère ce fichier. |
| Erreur de lint `Unexpected any`                      | Remplace `any` par un vrai type, ou par `unknown` puis une garde de type.                                           |
| `git push` refusé sur `main`                         | Normal : `main` est protégée. Pousse ta branche `feature/…` et ouvre une PR.                                        |
| Les traductions affichent la clé (`catalogue.title`) | La clé manque dans `public/i18n/fr.json` ou `en.json`.                                                              |

## Versions

Une version par sprint, taguée sur `main` à la revue de sprint.

| Version | Sprint                | Date         | Contenu | En ligne |
| ------- | --------------------- | ------------ | ------- | -------- |
| v0.1.0  | Sprint 1 · Fondations | 18 déc. 2026 | à venir | —        |
