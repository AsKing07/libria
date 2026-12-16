import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import {
  BookCard,
  type BookCardData,
  Button,
  EmptyState,
  ErrorState,
  Field,
  Icon,
  LoadingCards,
  Mark,
  PageHeader,
  type Reader,
  TraceCard,
} from '../../shared/ui';
import { FavoriteButton } from '../favoris/favorite-button/favorite-button';
import type { FavoriteBook } from '../favoris/favorites.service';

/**
 * Catalogue visuel des composants partagés et de leurs états (route /design, développement seulement).
 * Page d'outil pour l'équipe : textes en français en dur, exception assumée à la règle i18n.
 * Ajoutez ici chaque nouveau composant de shared/ui.
 */
@Component({
  selector: 'lib-design-page',
  imports: [
    BookCard,
    FavoriteButton,
    Button,
    EmptyState,
    ErrorState,
    Field,
    Icon,
    LoadingCards,
    Mark,
    PageHeader,
    TraceCard,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './design-page.html',
  styleUrl: './design-page.scss',
})
export default class DesignPage {
  protected readonly loading = signal(false);

  protected readonly favoriteExample: FavoriteBook = {
    title: 'Fantastic Mr. Fox',
    authors: ['Roald Dahl'],
    source: 'openlibrary',
    sourceId: 'OL45804W',
    coverUrl: null,
  };

  protected readonly books: readonly BookCardData[] = [
    {
      title: 'Le Comte de Monte-Cristo',
      authors: ['Alexandre Dumas'],
      coverUrl: 'https://covers.openlibrary.org/b/isbn/9780140449266-M.jpg',
      year: 1844,
    },
    { title: 'Orgueil et Préjugés', authors: ['Jane Austen'], coverUrl: null, year: 1813 },
  ];

  protected readonly readers: readonly Reader[] = [
    { username: 'lina', avatarUrl: null },
    { username: 'tom.r', avatarUrl: null },
  ];

  protected readonly colors = [
    { name: '--paper', use: 'Fond de l’application' },
    { name: '--surface', use: 'Cartes, champs, barre d’onglets' },
    { name: '--ink', use: 'Texte principal' },
    { name: '--ink-soft', use: 'Texte secondaire' },
    { name: '--action', use: 'Tout ce qui se clique, et rien d’autre' },
    { name: '--action-soft', use: 'Action secondaire, élément sélectionné' },
    { name: '--mark-others', use: 'Surlignage des autres lecteurs' },
    { name: '--mark-mine', use: 'Mon surlignage' },
    { name: '--danger', use: 'Erreur, action destructrice' },
    { name: '--success', use: 'Réussite' },
    { name: '--warning', use: 'Avertissement, hors connexion' },
  ];

  protected toggleLoading(): void {
    this.loading.set(true);
    setTimeout(() => this.loading.set(false), 1500);
  }
}
