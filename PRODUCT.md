# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Jeunes adultes de 18 à 30 ans, étudiants et jeunes actifs. Ils lisent surtout sur téléphone, souvent dans les transports ou le soir, et aiment découvrir et partager leurs lectures en communauté. Leur besoin : trouver le prochain livre, le lire ou l’écouter, et en parler avec d’autres lecteurs.

## Product Purpose

Libria est une bibliothèque sociale. On y cherche des livres (sources ouvertes : Open Library, Google Books, Gutendex, LibriVox), on les lit ou on les écoute, on suit ses lectures, on les annote et on les partage. Réussir, c’est qu’un lecteur revienne parce que d’autres lecteurs y sont.

## Positioning

Lire ensemble. Le livre est un lieu social : annotations partagées dans les marges, salons de lecture en direct, groupes de lecture. Une bibliothèque en ligne classique s’arrête au catalogue ; Libria commence là où la lecture devient une conversation.

## Operating Context

- Projet d’école (M2, B-School Coding Factory), équipe de 4, livré en 4 sprints d’une semaine ; démo à chaque revue de sprint.
- Usage mobile d’abord, aussi sur ordinateur.
- Peut fonctionner hors connexion (PWA) : catalogue et livres déjà ouverts restent consultables.
- Français et anglais, choisis par l’utilisateur.

## Capabilities and Constraints

- Angular 22 (standalone, signals, control flow), TypeScript strict sans `any`, Supabase en back-end, déploiement Vercel.
- Niveaux d’accès : visiteur, gratuit, Premium, admin. Certaines fonctions sont réservées ou limitées par niveau (ex. 20 swipes par jour en gratuit).
- Fonctions prévues : comptes, catalogue et cartes, recherche, fiche livre, favoris, étagères, lecture EPUB et écoute audio, progression, annotations, découverte par swipe, groupes et messagerie, salons de lecture en direct, quiz et classements, événements, abonnement Premium, fil social (bonus).
- Les couvertures viennent d’API externes : qualité et présence variables, il faut un rendu sans couverture.

## Brand Commitments

- Le nom **Libria** est fixé. Aucun logo, aucune couleur ni typographie imposés (le bleu-vert du socle était provisoire).

## Evidence on Hand

- Fiches projet : `docs/fiche-projet.pdf`, `docs/fiche-projet-complete.pdf`. Modèle de données : `docs/modele-donnees.md`.
- Aucun témoignage, chiffre d’usage ni partenaire réel : ne pas en inventer.

## Product Principles

1. Le livre d’abord : l’interface s’efface devant la couverture et le texte.
2. Toujours voir les autres lecteurs : chaque écran rappelle qu’on lit en compagnie.
3. Rapide sur téléphone : une action principale par écran, atteignable au pouce.
4. Honnête sur les limites : niveaux, quotas et mode hors connexion sont dits clairement, jamais cachés.

## Accessibility & Inclusion

WCAG 2.1 AA visé : contrastes, navigation clavier complète, focus visible, textes alternatifs des couvertures, respect de `prefers-reduced-motion`. Deux langues (FR/EN) : prévoir des libellés de longueur variable.
