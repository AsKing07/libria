---
name: Libria
description: Bibliothèque sociale où l'on voit les traces des autres lecteurs.
colors:
  paper: "#f3f3f0"
  surface: "#ffffff"
  surface-sunk: "#e9e9e4"
  ink: "#17171a"
  ink-soft: "#4e4e55"
  line: "#dcdcd6"
  action: "#3b2fd9"
  action-hover: "#2f24b8"
  action-soft: "#ecebf9"
  on-action: "#ffffff"
  mark-others: "#e6f37a"
  mark-mine: "#ffc9dc"
  danger: "#b3261e"
  danger-soft: "#fbe9e7"
  success: "#1e7a46"
  success-soft: "#e4f3ea"
  warning: "#7a4f00"
  warning-soft: "#fdf0d2"
typography:
  display:
    fontFamily: "'Figtree Variable', system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: "-0.015em"
  headline:
    fontFamily: "'Figtree Variable', system-ui, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  title:
    fontFamily: "'Figtree Variable', system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: "-0.015em"
  body:
    fontFamily: "'Figtree Variable', system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  body-sm:
    fontFamily: "'Figtree Variable', system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "'Figtree Variable', system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 700
    lineHeight: 1
  meta:
    fontFamily: "'Figtree Variable', system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 600
    lineHeight: 1.4
  reading:
    fontFamily: "'Source Serif 4 Variable', Georgia, serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.6
rounded:
  sm: "10px"
  md: "16px"
  lg: "20px"
  pill: "999px"
spacing:
  "1": "0.25rem"
  "2": "0.5rem"
  "3": "0.75rem"
  "4": "1rem"
  "5": "1.25rem"
  "6": "1.5rem"
  "8": "2rem"
  "12": "3rem"
components:
  button-primary:
    backgroundColor: "{colors.action}"
    textColor: "{colors.on-action}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0 1.25rem"
    height: "2.75rem"
  button-primary-hover:
    backgroundColor: "{colors.action-hover}"
  button-secondary:
    backgroundColor: "{colors.action-soft}"
    textColor: "{colors.action}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0 1.25rem"
    height: "2.75rem"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.action}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0 0.75rem"
    height: "2.75rem"
  button-ghost-hover:
    backgroundColor: "{colors.action-soft}"
  button-danger:
    backgroundColor: "{colors.danger-soft}"
    textColor: "{colors.danger}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0 1.25rem"
    height: "2.75rem"
  field-input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "0.75rem 1rem"
    height: "2.75rem"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "1rem"
  trace-card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.reading}"
    rounded: "{rounded.lg}"
    padding: "1.25rem"
  tab-bar:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink-soft}"
    rounded: "{rounded.lg}"
    height: "4.5rem"
  tab-bar-active:
    backgroundColor: "{colors.action-soft}"
    textColor: "{colors.action}"
  offline-banner:
    backgroundColor: "{colors.warning-soft}"
    textColor: "{colors.warning}"
    typography: "{typography.body-sm}"
    padding: "0.75rem 1rem"
---

# Design System: Libria

> À lire avant de coder un écran. Les valeurs de référence sont dans `src/styles.scss` (variables CSS) ; le catalogue vivant de tous les composants et de leurs états est sur la route **`/design`** (en développement, `ng serve`). Ce fichier explique quand et pourquoi utiliser chaque valeur.

## Overview

**Creative North Star : « Les marges partagées »**

Libria montre que l'on lit en compagnie : les passages surlignés par les autres lecteurs, leurs avatars et leur nombre sont présents sur chaque écran. Tout le reste s'efface. Le fond est un gris papier neutre, les contenus sont posés sur des cartes blanches bien arrondies, la navigation est une barre d'onglets en bas de l'écran, au pouce. C'est une appli tactile, chaleureuse et simple, pensée d'abord pour le téléphone.

La couleur est sobre parce qu'elle a un sens. Une seule couleur dit « on peut cliquer ici » (bleu-violet), deux couleurs de surligneur disent « qui a laissé cette trace » (lime pour les autres, rose pour moi), trois couleurs disent un état (rouge, vert, ambre). Rien d'autre n'est coloré, sauf les couvertures de livres, qui sont le seul contenu coloré libre de l'appli.

Deux polices : Figtree pour toute l'interface, Source Serif 4 uniquement pour le texte des livres (citations, passages, lecture). Quand on voit du serif, on lit un livre.

**Key Characteristics :**
- Fond papier gris neutre, cartes blanches arrondies à 20 px, presque pas d'ombres.
- Couleur = signification, jamais décoration.
- Le surlignage (`<mark libMark>`) est la signature visuelle de Libria.
- Mobile d'abord : cibles tactiles de 44 px, barre d'onglets en bas, une action principale par écran.
- Bilingue FR/EN, utilisable hors connexion, accessible (WCAG 2.1 AA).

**Une base qui évolue.** Ce système est le point de départ du sprint 1, pas une maquette figée. Écrans, menus et composants peuvent s'ajouter ou changer ; chaque changement passe par une PR qui met à jour `shared/ui`, la page `/design` et ce fichier ensemble.

## Colors

Une palette neutre (papier, blanc, encre) et quelques couleurs qui portent chacune un seul sens.

### Primary
- **Encre bleu-violet** (`--action`) : la seule couleur de ce qui se clique. Bouton principal, liens, onglet actif, contour de focus, curseur de saisie. Survol : **Encre profonde** (`--action-hover`). Texte posé dessus : `--on-action` (blanc).
- **Voile bleu-violet** (`--action-soft`) : fond des actions secondaires et des éléments sélectionnés (bouton secondaire, onglet actif, langue choisie, halo de focus des champs).

### Secondary
- **Surligneur lime** (`--mark-others`) : les traces des **autres lecteurs** (passages surlignés, compteur « 48 notes » sur une carte livre). Sert à ça et à rien d'autre.

### Tertiary
- **Surligneur rose** (`--mark-mine`) : **mes** traces (mes surlignages). C'est aussi la couleur de la sélection de texte (`::selection`), parce que sélectionner, c'est déjà « marquer pour moi ».

### États
- **Rouge** (`--danger` / `--danger-soft`) : erreur, action destructrice. Texte rouge sur fond rouge pâle.
- **Vert** (`--success` / `--success-soft`) : réussite confirmée.
- **Ambre** (`--warning` / `--warning-soft`) : avertissement, notamment le bandeau hors connexion.

Chaque état existe en paire : la couleur forte pour le texte et l'icône, la version `-soft` pour le fond. Les couples ont été choisis pour un contraste AA.

### Neutral
- **Gris papier** (`--paper`) : fond de l'application.
- **Blanc carte** (`--surface`) : cartes, champs, barre d'onglets, sélecteur de langue.
- **Gris creux** (`--surface-sunk`) : zones en creux, squelettes de chargement, avatars sans photo, champ désactivé, couverture absente.
- **Encre** (`--ink`) : texte principal.
- **Encre douce** (`--ink-soft`) : texte secondaire, méta, icônes d'état vide, onglets inactifs (contraste AA sur papier et sur blanc).
- **Trait** (`--line`) : séparateurs et contours.
- **Voile** (`--veil`) : fond assombri derrière un panneau ouvert (`<dialog>`).

### Named Rules
**La règle « la couleur signifie ».** Avant de colorer quelque chose, dire à voix haute ce que la couleur signifie. Bleu-violet = cliquable. Lime = autres lecteurs. Rose = moi. Rouge / vert / ambre = état. Si la réponse est « c'est plus joli », pas de couleur : on reste en encre, encre douce, papier et blanc.

**La règle des couvertures libres.** Les couvertures de livres sont le seul contenu coloré libre. On ne leur ajoute ni filtre ni teinte, et on ne copie pas leurs couleurs dans l'interface.

**La règle « jamais en dur ».** Aucune couleur, taille de texte, espacement ou rayon écrit en dur dans un composant : on utilise les variables de `src/styles.scss` (`var(--action)`, `var(--text-sm)`, `var(--space-4)`, `var(--radius-lg)`…). Il manque une valeur ? On l'ajoute dans `styles.scss` (et dans ce fichier) après accord de l'équipe, on ne l'invente pas dans un composant.

## Typography

**Police d'interface :** Figtree Variable (repli `system-ui, sans-serif`), variable `--font-ui`.
**Police de lecture :** Source Serif 4 Variable (repli `Georgia, serif`), variable `--font-read`.

Les deux polices sont **auto-hébergées** via les paquets `@fontsource-variable/figtree` et `@fontsource-variable/source-serif-4`, chargés dans `angular.json` (`styles`). Pas de Google Fonts, pas de lien externe : elles marchent hors connexion.

**Caractère :** Figtree est ronde, amicale et très lisible en petit, sur téléphone. Source Serif 4 apporte le livre : on la voit uniquement quand on lit le texte d'un auteur.

### Hierarchy
- **Titre principal** (800, `--text-2xl` 28 px, interligne 1.2, -0.015em) : le `h1` de l'écran, un seul par page (via `lib-page-header`).
- **Titre de page** (800, `--text-xl` 22 px) : le nom « Libria » dans l'en-tête, grands titres secondaires.
- **Titre de section** (800, `--text-lg` 18 px) : les `h2`.
- **Texte courant** (400, `--text-md` 16 px, interligne 1.5) : texte par défaut du `body`.
- **Texte secondaire** (400, `--text-sm` 14 px) : auteurs, sous-titres, compte de lecteurs, en `--ink-soft`.
- **Libellé** (700, `--text-sm` 14 px, interligne 1) : boutons, libellés de champs.
- **Méta** (600-700, `--text-xs` 13 px) : messages d'aide et d'erreur, badges, onglets, ligne de contexte d'une carte.
- **Lecture** (Source Serif 4, 400, `--text-lg` 18 px, interligne 1.6) : citations et passages de livres (`lib-trace-card`), titre d'une couverture de secours.

Les titres utilisent `text-wrap: balance`, les paragraphes `text-wrap: pretty`. Les chiffres des compteurs prennent la classe `.num` (chiffres alignés).

### Named Rules
**La règle du serif = livre.** Source Serif 4 est réservée au texte des livres. Un bouton, un titre d'écran ou un message d'erreur en serif est une erreur.

**La règle FR/EN.** Chaque libellé existe en français et en anglais, de longueurs différentes (le français est souvent 20 à 30 % plus long). On ne fixe jamais une largeur sur du texte ; les boutons et onglets doivent supporter le libellé le plus long, et les onglets coupent avec des points de suspension plutôt que de déborder. Tester chaque écran dans les deux langues (bouton FR/EN en haut à droite).

## Layout

- **Mobile d'abord.** Sur téléphone, une colonne, marge intérieure `--space-4` (16 px) ; `--space-8` (32 px) à partir de 60rem.
- **Trois largeurs de contenu.** `main` prend la plus large ; chaque page se resserre sur son `:host` selon ce qu'elle montre :

  | Variable | Largeur | Pour |
  |---|---|---|
  | `--content-wide` | 72rem (1152 px) | Grilles de cartes : catalogue, découverte, bibliothèque |
  | `--content-narrow` | 46rem (736 px) | Texte : fiche livre, lecture, profil, pages simples |
  | `--content-form` | 30rem (480 px) | Formulaires courts : inscription, connexion |

  ```scss
  :host {
    display: block;
    max-width: var(--content-form);
    margin-inline: auto;
  }
  ```
  Un texte ne s'étire jamais sur toute la largeur large : dans une page large, les paragraphes et champs restent à `--content-narrow`.
- **Rythme de 4 px** : `--space-1` (4) à `--space-12` (48). Écart courant entre cartes : `--space-3` ; marge intérieure d'une carte : `--space-4` (carte livre) ou `--space-5` (trace) ; écart avant une nouvelle section : `--space-6`.
- **Structure de l'appli (`app.html`)** : lien d'évitement « aller au contenu », bandeau hors connexion, en-tête (« Libria » à gauche, sélecteur FR/EN à droite), contenu, barre d'onglets.
- **Barre d'onglets en bas** sur téléphone (5 entrées, hauteur `--nav-height` 4.5rem, marge de sécurité iOS incluse). **À partir de 60rem (960 px)**, elle devient un **rail vertical à gauche** de 6rem de large.
- **Cibles tactiles** : tout ce qui se touche fait au moins `--tap` (44 px) de haut et de large (boutons, champs, onglets, retour, langues).

### Named Rules
**La règle du pouce.** Une seule action principale par écran (bouton `primary`), placée là où le pouce l'atteint. Les autres actions sont `secondary` ou `ghost`.

## Elevation & Depth

Libria est plat : la profondeur vient du contraste entre le fond papier gris et les cartes blanches, pas des ombres. Les séparations sont des traits fins en `--line` (la barre d'onglets a un trait d'1 px au-dessus, ou à droite en mode rail).

### Shadow Vocabulary
- **Relief de couverture** (`--shadow-raise`) : uniquement sous les couvertures de livres (`lib-book-cover`), pour qu'elles se lisent comme des objets posés.
- **Halo de focus des champs** (`0 0 0 3px var(--action-soft)`) : état de focus des champs, ce n'est pas une ombre de profondeur.

### Named Rules
**La règle du plat.** Les cartes n'ont pas d'ombre. Seule la couverture d'un livre a du relief.

## Shapes

Formes douces et généreuses, cohérentes avec une appli tactile.
- **Grand rayon** (`--radius-lg`, 20 px) : toutes les cartes (livre, trace, état vide, erreur, squelette), haut de la barre d'onglets.
- **Rayon moyen** (`--radius-md`, 16 px) : champs de saisie, zone d'un onglet.
- **Petit rayon** (`--radius-sm`, 10 px) : couvertures de livres.
- **Pilule** (`--radius-pill`) : boutons, sélecteur de langue, bouton retour rond, badges, pastille de l'onglet actif.
- **Cercle** : avatars.
- Couvertures toujours au format 2:3.
- Icônes : tracés Lucide, trait de 2 px, bouts arrondis, dessinées en SVG dans `lib-icon` (pas de police d'icônes, pas d'emoji).

## Components

Tous les composants partagés sont dans `src/app/shared/ui/` et s'importent depuis le baril : `import { Button, BookCard } from '../../shared/ui';`. Chacun est visible avec tous ses états sur `/design`.

**Créer un nouveau composant partagé :** le mettre dans `shared/ui/`, l'exporter dans `shared/ui/index.ts`, utiliser uniquement les variables de `styles.scss`, et **ajouter sa section sur la page `/design`** (`src/app/features/design/`) avec ses états (normal, vide, erreur, chargement, désactivé selon le cas). Un composant absent de `/design` n'est pas fini.

### Quel composant pour quoi
- **Bouton** (`libButton`) : toute action. Sur un vrai `<button>` ou `<a>`. `<button libButton type="button" (click)="save()">Ajouter aux favoris</button>`
- **Champ** (`lib-field`) : tout champ de formulaire avec libellé, aide et erreur. `<lib-field label="E-mail" inputId="email" [error]="err()"><input id="email" aria-describedby="email-msg" /></lib-field>`
- **Carte livre** (`lib-book-card`) : un livre dans une liste. `<lib-book-card [book]="b" [link]="['/livre', b.id]" coverAlt="Couverture de …" />`
- **Couverture** (`lib-book-cover`) : une couverture seule, avec repli typographique si l'image manque. `<lib-book-cover [src]="url" [title]="titre" alt="Couverture de …" [width]="120" />`
- **Surlignage** (`libMark`) : une trace de lecteur dans un texte. `<mark libMark>autres</mark>` / `<mark libMark owner="mine">moi</mark>`
- **Trace de lecture** (`lib-trace-card`) : un passage surligné + ses lecteurs + le livre. `<lib-trace-card [readers]="r" readersLabel="…" book="…">« … <mark libMark>…</mark> »</lib-trace-card>`
- **Pile de lecteurs** (`lib-reader-stack`) : avatars superposés + phrase de compte. `<lib-reader-stack [readers]="r" label="@lina et 212 lecteurs" />`
- **Lecture (LIB-23)** — `lib-read-links` (dans `features/lecture`) : boutons « Lire » ou « Reprendre » de la fiche. Le lecteur est une page plein écran : la route porte `data: { immersive: true }`, qui masque l'en-tête et les onglets. Le mode sombre est la classe globale `.theme-night`, qui redéfinit les variables de couleur ; les composants partagés suivent sans changement.
- **Favoris (LIB-27)** — `lib-favorite-button` (dans `features/favoris`, pas dans `shared/ui`) : la page le place dans l'emplacement `actions` de la carte, `<lib-favorite-button actions [book]="b" />`. Le bouton secondaire ajoute le livre et le bouton principal le retire. Le texte et `aria-pressed` indiquent l’état. Le titre reste un lien indépendant. Sur la fiche, le même bouton. Exemple interactif dans les cartes de `/design`.
- **En-tête de page** (`lib-page-header`) : le `h1` de l'écran, retour optionnel, actions. `<lib-page-header title="Mes favoris" [back]="['/']" backLabel="Retour" />`
- **Icône** (`lib-icon`) : une icône Lucide ; seule, elle reçoit un `label`. `<lib-icon name="heart" [size]="16" />`
- **État vide** (`lib-empty-state`) : rien à afficher ; dit pourquoi et propose une action. `<lib-empty-state icon="heart" title="Aucun favori" text="…"><a libButton routerLink="/">Chercher un livre</a></lib-empty-state>`
- **Erreur** (`lib-error-state`) : un chargement a échoué ; dit quoi et propose de réessayer. `<lib-error-state message="…" retryLabel="Réessayer" (retry)="load()" />`
- **Chargement** (`lib-loading-cards`) : squelettes de cartes pendant l'attente. `<lib-loading-cards [count]="3" label="Chargement des livres" />`
- **Bandeau hors connexion** (`lib-offline-banner`) : déjà posé une fois dans `app.html`, ne pas le dupliquer.

### Buttons
- **Forme :** pilule (`--radius-pill`), hauteur minimale 44 px (`--tap`), libellé 700 en 14 px.
- **Primary :** fond bleu-violet, texte blanc. **Un seul par écran.** Survol : bleu-violet plus profond.
- **Secondary :** fond voile bleu-violet, texte bleu-violet. Toutes les autres actions.
- **Ghost :** transparent, texte bleu-violet, voile au survol. Actions discrètes (Annuler, Trier).
- **Danger :** fond rouge pâle, texte rouge. Actions destructrices.
- **États :** léger enfoncement au clic (`scale(0.97)`) ; `disabled` à 55 % d'opacité ; `[loading]="true"` affiche un indicateur rotatif et bloque le bouton ; `[block]="true"` prend toute la largeur (formulaires sur mobile). Icône dans un bouton : `<lib-icon [size]="16" />` avant le texte.

### Cards / Containers
- **Coins :** 20 px (`--radius-lg`).
- **Fond :** blanc (`--surface`) sur le papier gris. États : vide sur blanc, erreur sur rouge pâle.
- **Ombre :** aucune (voir Elevation & Depth).
- **Bordure :** aucune.
- **Marge intérieure :** 16 px (`--space-4`) ; 20 px pour la trace de lecture.
- **Carte livre :** toujours le même mobilier : couverture 72 px, titre (lien), auteurs · année, une ligne de contexte (`[context]`), actions (`[actions]`). Le nombre de notes des autres lecteurs s'affiche en surligneur lime : `<p context><mark libMark class="num">48 notes</mark> dans les marges</p>`.

### Inputs / Fields
- **Style :** fond blanc, trait 1.5 px `--line`, coins 16 px, hauteur 44 px, libellé 700 au-dessus.
- **Focus :** bordure bleu-violet + halo voile bleu-violet de 3 px.
- **Erreur :** bordure rouge, message rouge en gras sous le champ, annoncé aux lecteurs d'écran (`role="alert"`). Le message d'erreur est déjà traduit.
- **Désactivé :** fond gris creux, sans bordure, texte encre douce.
- Le champ projeté doit avoir `id = inputId` et `aria-describedby = inputId + '-msg'`.

### Navigation
- **Barre d'onglets** (5 entrées) : icône 22 px + libellé court en méta. Inactif : encre douce. Actif : texte bleu-violet en 800 et pastille voile bleu-violet derrière l'icône. Survol : pastille gris creux. En bas sur téléphone, rail à gauche dès 60rem.
- **Sélecteur de langue** : jusqu'à 3 langues, pilule blanche de boutons de 44 px (la langue active prend le voile bleu-violet, `aria-pressed`) ; à partir de 4, il devient automatiquement une liste déroulante qui affiche chaque langue dans sa propre langue (« Français », « Español »…). Pour ajouter une langue : l'ajouter à `environment.locales` et créer `public/i18n/<code>.json`.
- **Focus clavier** partout : contour bleu-violet de 3 px, décalé de 2 px.

### Trace de lecture (composant signature)
Le passage du livre en Source Serif 18 px, le surlignage qui se dessine de gauche à droite en 600 ms (désactivé si `prefers-reduced-motion`), puis la pile d'avatars des lecteurs et le titre du livre en gras. Les avatars sans photo affichent une initiale sur fond gris creux : jamais de couleur décorative attribuée à un lecteur.

### États hors connexion et chargement
Libria est une PWA. Chaque écran qui charge des données prévoit ses quatre états : **chargement** (`lib-loading-cards`), **vide** (`lib-empty-state`), **erreur** (`lib-error-state` avec « Réessayer ») et **hors connexion**. Hors connexion, le bandeau ambre global s'affiche en haut ; l'écran montre ce qui reste disponible (livres déjà ouverts) et dit clairement ce qui ne l'est pas, plutôt que de rester vide ou de tourner sans fin.

## Do's and Don'ts

### Do:
- **Do** utiliser les variables de `src/styles.scss` pour toute couleur, taille de texte, espacement, rayon, ombre et durée.
- **Do** réserver le bleu-violet (`--action`) à ce qui se clique, le lime (`--mark-others`) aux traces des autres lecteurs, le rose (`--mark-mine`) à mes traces.
- **Do** mettre un seul bouton `primary` par écran ; les autres actions en `secondary` ou `ghost`.
- **Do** donner au moins 44 px (`--tap`) à toute cible tactile.
- **Do** utiliser Figtree pour l'interface et Source Serif 4 uniquement pour le texte des livres. Exception : dans le lecteur d'ebooks, les polices de l'application n'entrent pas dans l'iframe du livre ; le texte prend le repli Georgia, serif.
- **Do** passer par les composants de `shared/ui` avant d'écrire du style, et ajouter tout nouveau composant partagé sur `/design`.
- **Do** prévoir les états chargement, vide, erreur et hors connexion de chaque écran.
- **Do** tester chaque écran en FR et en EN et laisser les libellés prendre la place dont ils ont besoin.
- **Do** donner un texte alternatif traduit à chaque couverture et un `label` à chaque icône seule.

### Don't:
- **Don't** écrire une couleur hexadécimale, une taille en px ou un rayon en dur dans un composant.
- **Don't** utiliser une couleur pour décorer : pas de fond coloré « pour égayer », pas de couleur par catégorie, pas de couleur attribuée à un avatar.
- **Don't** utiliser le lime ou le rose pour autre chose que des traces de lecture.
- **Don't** mettre d'ombre sur les cartes ; seule la couverture a du relief.
- **Don't** utiliser Source Serif 4 pour l'interface, ni une police chargée depuis un CDN.
- **Don't** utiliser d'emoji ou de caractères comme icônes ; ajouter le tracé Lucide dans `lib-icon`.
- **Don't** fixer la largeur d'un texte ou d'un bouton sur la longueur du libellé français.
- **Don't** poser de petit sur-titre (étiquette en capitales au-dessus d'un titre) : le titre suffit.
