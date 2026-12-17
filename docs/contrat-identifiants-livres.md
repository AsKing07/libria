# Contrat des identifiants et métadonnées de livres

## Identifiant canonique

Les liens du catalogue vers une fiche détaillée utilisent uniquement un identifiant Open Library Work :

```text
/livre/OLxxxxW
```

Exemples :

- `/livre/OL45804W`
- URL Open Library : `https://openlibrary.org/works/OL45804W`

Le service accepte également `/works/OL45804W` et l’encodage URL `%2Fworks%2FOL45804W`, mais retourne toujours `OL45804W`.
Les identifiants Edition se terminant par `M` sont rejetés par la fiche. Ils ne doivent pas être transmis à un endpoint `/works/`.

## Contrat pour Loïc (LIB-18)

- Rechercher et transmettre uniquement les identifiants Work `OLxxxxW`.
- Construire les liens avec `/livre/:id`.
- Ne transmettre ni ISBN comme `source_id`, ni identifiant Edition `OLxxxxM`, sauf ajout ultérieur d’un contrat Edition explicitement distinct.
- Conserver la structure suivante :

```ts
interface SharedBookLink {
  source: 'openlibrary';
  sourceId: string; // OLxxxxW
}
```

## Contrat pour Dandara (LIB-27)

La fiche expose les métadonnées normalisées suivantes :

- `source`
- `sourceId`
- `title`
- `authors`
- `coverUrl`
- `description`
- `subjects`
- `publishedYear`
- `pageCount`
- `formats`

Pour la table Supabase `books`, la correspondance est :

| Métadonnée Libria | Colonne `books`  |
| ----------------- | ---------------- |
| `source`          | `source`         |
| `sourceId`        | `source_id`      |
| `title`           | `title`          |
| `authors`         | `authors`        |
| `coverUrl`        | `cover_url`      |
| `publishedYear`   | `published_year` |
| `description`     | `description`    |
| `subjects`        | `subjects`       |

Le livre est créé au premier usage. Dandara peut lire les métadonnées depuis `BookDetailService` et doit conserver le couple unique `(source, source_id)`.
Le bouton favori doit rester branché uniquement sur un service authentifié ; pour un visiteur, utiliser les mécanismes existants (`authGuard`, redirection de connexion et `AccessService`) sans vérifier les rôles directement dans le composant.

## Métadonnées partielles

- L’année vient de `first_publish_year` de la recherche Open Library (`search.json?q=key:/works/OLxxxxW`). À défaut, de `first_publish_date` du Work, qui est moins fiable (ex. _The Lord of the Rings_ y est daté de 2001).
- Le nombre de pages est indicatif et provient d’une Edition ; l’interface l’identifie comme tel.
- Les formats ebook et aperçu viennent de `ebook_access` et `has_fulltext` de la même recherche (`public` ou `borrowable` = ebook disponible). L’audio reste `unverified` jusqu’à l’intégration de LibriVox. Sans information, le format reste `unverified`.
- Les genres sont les sujets du Work, sans les sujets techniques (listes Open Library, accessibilité…), limités à 8.

## Extension des résultats de recherche (LIB-20)

Le service de recherche reste l’unique propriétaire des appels Search API, du filtrage et de la pagination. Pour alimenter les cartes, il demande en plus les champs Open Library `ebook_access`, `description` et `subject`.

```ts
interface CatalogueSearchItem {
  source: 'openlibrary';
  sourceId: string | null; // Work OLxxxxW validé, sinon null et aucune action liée à un identifiant
  resultKey: string; // Clé interne stable pour le rendu, jamais utilisée dans une URL ni persistée
  title: string;
  authors: readonly string[];
  coverUrl: string | null;
  year: number | null;
  description: string | null;
  subjects: readonly string[];
  ebookAvailability: 'available' | 'borrowable' | 'unavailable' | 'unverified';
}
```

- Une clé `key` qui n’est pas un Work canonique `OLxxxxW` laisse le résultat visible, mais sans lien vers `/livre/:id` et sans favori. `resultKey` n’est jamais transmis aux fonctionnalités LIB-19 ou LIB-27.
- Seul le champ `description` alimente le résumé de la carte. `first_sentence` n’est pas un résumé et n’est pas utilisé. Aucun appel de détail par carte n’est ajouté.
- `ebook_access: public` devient `available`, `borrowable` devient `borrowable`, `no_ebook` devient `unavailable`. `printdisabled` et les valeurs manquantes ou inconnues deviennent `unverified`; `has_fulltext` seul ne confirme pas l’accès.
- Le filtre ebook est appliqué à la requête Open Library (`ebook_access:public OR ebook_access:borrowable`), avant pagination. `subject` combine le genre avec la recherche textuelle; `numFound` demeure le compteur renvoyé pour l’ensemble ainsi filtré.
- En l’absence de recherche texte, la navigation conserve le parcours par genre déjà fourni par LIB-18 (Fantasy par défaut). Le sélecteur « tous les genres » est proposé durant une recherche, où retirer le genre ne nécessite pas de requête catalogue non documentée.
- La carte reçoit les propriétés partagées de `BookCardData`; la projection du bouton LIB-27 reçoit un `FavoriteBook` seulement quand `sourceId` est un Work canonique.
