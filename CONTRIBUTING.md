# Travailler sur Libria

## Le cycle d’une story

1. Dans Jira, prends une story du sprint en cours et passe-la **En cours**. Au plus deux stories en cours par personne.
2. Crée ta branche depuis `main` à jour :
   ```bash
   git switch main
   git pull
   git switch -c feature/LIB-18-recherche-livres
   ```
3. Commite petit et souvent, en suivant le format ci-dessous.
4. Pousse ta branche et ouvre une Pull Request vers `main`. Le titre de la PR commence par la clé Jira : `LIB-18 Recherche de livres`. Remplis la checklist du modèle de PR.
5. Passe la story **En revue** dans Jira et demande une relecture à un membre de l’équipe.
6. Le PO de l’epic vérifie les critères d’acceptation sur l’URL de prévisualisation Vercel.
7. CI verte et une approbation : fusion (squash) dans `main`. Passe la story **Terminé**.

Jamais de commit direct sur `main`.

## Nommage

| Quoi | Format | Exemple |
|---|---|---|
| Branche | `feature/LIB-xx-description-courte` | `feature/LIB-27-favoris` |
| Branche de correction | `fix/LIB-xx-description` | `fix/LIB-15-session-perdue` |
| Commit | `type(portée): message` | `feat(catalogue): recherche avec debounce` |
| PR | `LIB-xx Titre de la story` | `LIB-27 Favoris` |

Types de commit : `feat`, `fix`, `refactor`, `test`, `docs`, `chore`, `style`.

## Règles de code

- **Angular 22** : composants standalone uniquement, état en signals (`signal`, `computed`, `input()`, `output()`), control flow `@if` / `@for` (avec `track`) / `@switch` / `@defer`. Pas de NgModule, pas de `*ngIf`.
- **Aucun `any`** : la CI échoue. Les réponses d’API arrivent en `unknown` et passent par une garde de type.
- **Aucun texte en dur** dans les templates : tout passe par les fichiers de traduction `public/i18n/fr.json` et `en.json`.
- **Une fonctionnalité = un dossier** dans `src/app/features/`, **une page = un sous-dossier** avec ses trois fichiers séparés : `ma-page.ts`, `ma-page.html`, `ma-page.scss` (ESLint refuse `template:` et `styles:` dans le `.ts` d’Ne page). Un style partagé entre pages d’Ne même fonctionnalité va dans un partiel `_nom.scss` inclus avec `@use` (exemple : `features/auth/_auth-form.scss`).
- **Accès par niveau** : utilise `AccessService` et `featureGuard`, jamais un test de rôle écrit à la main dans un composant.
- **Supabase** : `const supabase = await inject(SUPABASE)();` (le client se charge à la demande pour garder l’appli légère). N’importe jamais `@supabase/supabase-js` directement, sauf en `import type`. Pour l’utilisateur connecté, lis `CurrentUserStore` ; pour la connexion, passe par `AuthService`.
- **Clés et secrets** : jamais dans le dépôt. Seule la clé publique (`anon`) de Supabase va dans `src/environments/`.

## Tests

- **Unitaires (Vitest)** : uniquement la logique métier (services, fonctions pures, gardes, validateurs). Au moins un test par règle métier de la story. Pas de test de rendu de composant.
- **E2E (Playwright)** : seulement les parcours critiques, listés dans `e2e/`.

## Base de données

- Toute modification de la base passe par une **nouvelle** migration dans `supabase/migrations/` (on ne modifie jamais une migration déjà appliquée).
- Mets à jour `docs/modele-donnees.md` dans la même PR.
- Régénère les types : `npm run db:types`.

## Fin de sprint

À la revue de sprint, sur `main` : tag `vX.Y.0`, GitHub Release listant les stories livrées, ligne ajoutée dans la section « Versions » du README avec le lien de déploiement.
