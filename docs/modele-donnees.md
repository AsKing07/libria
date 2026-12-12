# Modèle de données Libria

Base : **Supabase** (PostgreSQL). Les comptes sont gérés par Supabase Auth (`auth.users`) ; tout le reste vit dans le schéma `public`.

- **Ce document** décrit le modèle **complet** (les 12 epics). Il se modifie par Pull Request, comme le code.
- **Les tables réelles** sont créées sprint par sprint par les migrations de `supabase/migrations/`. On ne crée une table que quand une story en a besoin.
- Après chaque migration : `npm run db:types` (après `npx supabase login`) régénère `src/app/core/supabase/database.types.ts`, ce qui garde le code sans `any`.

## Principes

1. **Les livres viennent des API.** On ne recopie pas les catalogues (Open Library, Google Books, Gutendex, LibriVox). Une ligne `books` est créée **au premier usage** (favori, lecture, annotation…) et garde l’identifiant d’origine (`source` + `source_id`).
2. **Sécurité par RLS.** Chaque table a ses règles Row Level Security dans la migration qui la crée. Par défaut : je lis ce qui est public ou à moi, je n’écris que ce qui est à moi.
3. **Le rôle et l’offre ne se modifient pas depuis le front.** `profiles.role` et `profiles.plan` ne sont modifiables que par un admin ou par le webhook Stripe (Edge Function).
4. **Les bonnes réponses des quiz ne sortent jamais vers le navigateur.** Le score est calculé côté serveur par une fonction SQL.
5. **Noms en anglais, `snake_case`**, clés primaires `uuid`, dates en `timestamptz`.

## Diagramme

GitHub affiche ce diagramme directement.

```mermaid
erDiagram
    profiles ||--o{ favorites : "a"
    books ||--o{ favorites : "est mis en"
    profiles ||--o{ shelves : "range dans"
    shelves ||--o{ shelf_books : "contient"
    books ||--o{ shelf_books : "est rangé"
    profiles ||--o{ playlists : "crée"
    playlists ||--o{ playlist_items : "contient"
    books ||--o{ playlist_items : "figure dans"
    profiles ||--o{ reading_progress : "avance"
    books ||--o{ reading_progress : "est lu"

    profiles ||--o{ annotations : "écrit"
    books ||--o{ annotations : "est annoté"
    annotations ||--o{ annotation_votes : "reçoit"
    profiles ||--o{ annotation_votes : "vote"
    profiles ||--o{ reports : "signale"

    profiles ||--o{ swipes : "swipe"
    books ||--o{ swipes : "est swipé"

    profiles ||--o{ reading_groups : "possède"
    reading_groups ||--o{ group_members : "réunit"
    profiles ||--o{ group_members : "rejoint"
    reading_groups ||--o{ messages : "contient"
    profiles ||--o{ messages : "envoie"

    profiles ||--o{ reading_rooms : "anime"
    books ||--o{ reading_rooms : "est lu en salon"
    reading_rooms ||--o{ room_messages : "contient"

    books ||--o{ quizzes : "a"
    profiles ||--o{ quizzes : "crée"
    quizzes ||--o{ quiz_questions : "contient"
    quiz_questions ||--o{ quiz_options : "propose"
    quizzes ||--o{ quiz_attempts : "est tenté"
    profiles ||--o{ quiz_attempts : "tente"

    profiles ||--o| subscriptions : "souscrit"
    events ||--o{ event_registrations : "reçoit"
    profiles ||--o{ event_registrations : "s'inscrit"

    challenges }o--|| badges : "débloque"
    profiles ||--o{ user_badges : "gagne"
    badges ||--o{ user_badges : "est gagné"
    profiles ||--o{ posts : "publie"
    posts ||--o{ post_likes : "reçoit"
    posts ||--o{ post_comments : "reçoit"
    profiles ||--o{ follows : "suit"

    profiles {
        uuid id PK "= auth.users.id"
        text username UK
        text display_name
        text avatar_url
        text bio
        text role "user | admin"
        text plan "free | premium"
        text locale "fr | en"
        timestamptz created_at
    }
    books {
        uuid id PK
        text source "openlibrary | googlebooks | gutendex | librivox | community"
        text source_id "UK avec source"
        text title
        text_array authors
        text cover_url
        text language
        int published_year
        text description
        text epub_url
        text audio_url
        text_array subjects
        timestamptz created_at
    }
    favorites {
        uuid user_id PK,FK
        uuid book_id PK,FK
        timestamptz created_at
    }
    shelves {
        uuid id PK
        uuid user_id FK
        text name
        int position
    }
    shelf_books {
        uuid shelf_id PK,FK
        uuid book_id PK,FK
        timestamptz added_at
    }
    playlists {
        uuid id PK
        uuid user_id FK
        text title
        text description
        boolean is_public
    }
    playlist_items {
        uuid playlist_id PK,FK
        uuid book_id PK,FK
        int position
    }
    reading_progress {
        uuid user_id PK,FK
        uuid book_id PK,FK
        text format PK "ebook | audio"
        text position "CFI epub.js ou secondes"
        numeric percent
        timestamptz updated_at
    }
    annotations {
        uuid id PK
        uuid user_id FK
        uuid book_id FK
        text cfi_range
        text quote
        text note
        text visibility "private | public"
        timestamptz created_at
    }
    annotation_votes {
        uuid annotation_id PK,FK
        uuid user_id PK,FK
        smallint value "-1 | 1"
    }
    reports {
        uuid id PK
        uuid reporter_id FK
        text target_type "annotation | message | quiz | post"
        uuid target_id
        text reason
        text status "open | resolved | rejected"
    }
    swipes {
        uuid user_id PK,FK
        uuid book_id PK,FK
        boolean liked
        timestamptz created_at
    }
    reading_groups {
        uuid id PK
        uuid owner_id FK
        text name
        text description
        uuid book_id FK "livre du moment, optionnel"
        boolean is_private
        text invite_code UK
    }
    group_members {
        uuid group_id PK,FK
        uuid user_id PK,FK
        text role "owner | member"
        timestamptz joined_at
    }
    messages {
        uuid id PK
        uuid group_id FK
        uuid user_id FK
        text content
        timestamptz created_at
    }
    reading_rooms {
        uuid id PK
        uuid host_id FK
        uuid book_id FK
        text title
        timestamptz starts_at
        text status "scheduled | live | ended"
        text livekit_room
    }
    room_messages {
        uuid id PK
        uuid room_id FK
        uuid user_id FK
        text kind "message | reaction"
        text content
    }
    quizzes {
        uuid id PK
        uuid book_id FK
        uuid author_id FK
        text title
        text status "pending | published | rejected"
    }
    quiz_questions {
        uuid id PK
        uuid quiz_id FK
        int position
        text prompt
    }
    quiz_options {
        uuid id PK
        uuid question_id FK
        text label
        boolean is_correct "jamais lu par le front"
    }
    quiz_attempts {
        uuid id PK
        uuid quiz_id FK
        uuid user_id FK
        int score
        int total
        date attempted_on "UK avec quiz_id, user_id"
    }
    subscriptions {
        uuid user_id PK,FK
        text stripe_customer_id
        text stripe_subscription_id
        text status "active | canceled | past_due"
        timestamptz current_period_end
    }
    events {
        uuid id PK
        text title
        text kind "online | in_person"
        timestamptz starts_at
        text location
        text url
        text author_name
        uuid book_id FK
    }
    event_registrations {
        uuid event_id PK,FK
        uuid user_id PK,FK
    }
    challenges {
        uuid id PK
        text title
        int goal_count
        date period_start
        date period_end
        uuid badge_id FK
    }
    badges {
        uuid id PK
        text code UK
        text name
        text icon
    }
    user_badges {
        uuid user_id PK,FK
        uuid badge_id PK,FK
        timestamptz earned_at
    }
    posts {
        uuid id PK
        uuid user_id FK
        uuid book_id FK
        text kind "chapter | quote | review"
        text content
    }
    post_likes {
        uuid post_id PK,FK
        uuid user_id PK,FK
    }
    post_comments {
        uuid id PK
        uuid post_id FK
        uuid user_id FK
        text content
    }
    follows {
        uuid follower_id PK,FK
        uuid followed_id PK,FK
    }
```

## Tables par sprint

| Sprint | Tables | Stories |
|---|---|---|
| **S1 · v0.1** | `profiles`, `books`, `favorites` | LIB-13 à 15, LIB-18 à 20, LIB-27 |
| S2 · v0.2 | `shelves`, `shelf_books`, `playlists`, `playlist_items`, `reading_progress`, `quizzes`, `quiz_questions`, `quiz_options`, `quiz_attempts`, `events` | LIB-16, 21, 23, 24, 26, 28, 29, 41, 43, 46 |
| S3 · v0.3 | `annotations`, `annotation_votes`, `reports`, `swipes`, `reading_groups`, `group_members`, `messages` | LIB-17, 30, 31, 33 à 37, 42 |
| S4 · v1.0 | `reading_rooms`, `room_messages`, `subscriptions`, `event_registrations`, bonus : `challenges`, `badges`, `user_badges`, `posts`, `post_likes`, `post_comments`, `follows` | LIB-22, 25, 32, 38 à 40, 44, 45, 47 à 49 |

## Règles métier portées par la base

| Règle | Où |
|---|---|
| Un profil est créé à chaque inscription | trigger `on_auth_user_created` (S1) |
| Un utilisateur ne peut pas se donner le rôle admin ni l’offre Premium | droits de colonnes sur `profiles` (S1) |
| Un livre n’existe qu’une fois par source | contrainte unique `(source, source_id)` (S1) |
| Une seule tentative de quiz comptée par jour | contrainte unique `(quiz_id, user_id, attempted_on)` (S2) |
| Le score d’un quiz est calculé côté serveur | fonction SQL `submit_quiz_attempt` (S2) |
| Un vote par personne et par annotation | clé primaire `(annotation_id, user_id)` (S3) |
| Seuls les membres lisent les messages d’un groupe privé | RLS sur `messages` (S3) |
| L’offre passe à Premium après paiement | webhook Stripe → Edge Function (S4) |

## Appliquer les migrations

- **Sans outil** : Supabase → SQL Editor → coller le fichier de migration → Run.
- **Avec la CLI Supabase** : `npx supabase link --project-ref <ref>` puis `npx supabase db push`.

Une migration déjà appliquée ne se modifie jamais : on en crée une nouvelle.
