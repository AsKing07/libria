## Story

LIB-XX · titre de la story Jira

## Ce que fait cette PR

- 

## Comment tester

1. 

## Definition of Done

- [ ] Critères d’acceptation vérifiés par le PO de l’epic
- [ ] CI verte : lint (aucun `any`), tests unitaires, build
- [ ] Une règle métier = au moins un test unitaire
- [ ] Standalone, signals, control flow (`@if`, `@for`) ; pas de NgModule
- [ ] Tous les textes affichés sont dans `fr.json` et `en.json`
- [ ] Hors connexion : ça marche, ou un état hors ligne clair s’affiche
- [ ] L’accès respecte la matrice des niveaux (visiteur, gratuit, Premium, admin)
- [ ] Design : composants de `shared/ui` et variables de `styles.scss`, aucune couleur ni taille en dur
- [ ] Responsive mobile et desktop, utilisable au clavier
- [ ] Testé sur l’URL de prévisualisation Vercel
- [ ] README mis à jour si l’installation ou une fonctionnalité visible change
- [ ] Migration SQL ajoutée et `docs/modele-donnees.md` mis à jour si la base change
