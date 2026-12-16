# Favoris · LIB-27

## Contrat pour Loïc (LIB-34)

[FavoritesService](../src/app/features/favoris/favorites.service.ts) conserve les favoris du compte courant dans un signal partagé. La lecture démarre automatiquement une fois la session restaurée. L’ordre va du dernier ajout au plus ancien.

Exemple dans une classe Angular, en adaptant le chemin relatif du service.

```ts
import { computed, inject } from '@angular/core';
import { FavoritesService } from '../favoris/favorites.service';

// Dans la classe
private readonly favorites = inject(FavoritesService);
readonly subjects = computed(() => [
  ...new Set(this.favorites.books().flatMap(book => book.subjects ?? [])),
]);
```

- Attendre `restored()` et vérifier `loggedIn()`. Tant que `loading()` est vrai, la liste est provisoire. Si `failed()` est vrai, proposer `reload()`. Hors ligne, consulter `network.online()`.
- Lire `books()` dans un calcul réactif. La liste est réinitialisée si le compte change. Ne pas la recopier dans un cache persistant commun aux lecteurs.
- Chaque élément contient `id` (UUID de books), `source`, `sourceId`, `title`, `authors`, `coverUrl`, `year`, `description` et `subjects`. Les métadonnées peuvent être partielles, notamment après un ajout depuis le catalogue. Une liste de sujets vide est possible.
- Un favori ne signifie pas que le livre est lu. Pour exclure les livres déjà lus, consulter séparément les données de lecture prévues par LIB-28.

## Carte et fiche

La carte livre (`shared/ui`) ne connaît pas les favoris : c'est la page qui ajoute le bouton dans l'emplacement `actions` :

```html
<lib-book-card [book]="book" [link]="['/livre', book.sourceId]" coverAlt="…">
  <lib-favorite-button actions [book]="book" />
</lib-book-card>
```

Le livre doit porter `source: 'openlibrary'` et `sourceId: 'OL45804W'` ; avec un identifiant d'édition ou un ISBN, le service refuse l'ajout. La fiche réutilise le même bouton. Voir le [contrat de LIB-19](contrat-identifiants-livres.md).

Le bouton du visiteur ouvre la connexion et conserve la page de retour. Le lecteur confirme ensuite son choix. `isFavorite(book)` lit l’état local. `toggle(book)` renvoie une promesse de booléen et bloque les clics concurrents pendant l’écriture.

## Persistance et vérification

Le service cherche le livre par source et identifiant d’œuvre normalisé puis le crée au besoin. Il utilise son UUID interne pour la relation favorites. Le retrait cible le couple (user_id, book_id) et conserve le livre. Les règles RLS de la migration du sprint 1 doivent être actives.

Avec deux comptes de test autorisés, ajouter la même œuvre sur chacun puis la retirer du premier. Après rechargement, vérifier qu’elle reste sur le second. Contrôler également le changement de compte, le retour après connexion, la navigation clavier et le mode hors ligne. Les tests avec des données simulées ne valident pas les politiques de la base distante.
