import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import {
  BookCard,
  type BookCardData,
  BookFilters,
  BookGrid,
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
import { CATALOGUE_GENRES } from '../catalogue/catalogue-genres';
import { FavoriteButton } from '../favoris/favorite-button/favorite-button';
import type { FavoriteBook } from '../favoris/favorites.service';

/**
 * Catalogue visuel des composants partagés et de leurs états (route /design, développement seulement).
 * Les exemples LIB-20 restent simulés; les Work liés correspondent à leurs œuvres Open Library.
 */
@Component({
  selector: 'lib-design-page',
  imports: [
    BookCard,
    BookFilters,
    BookGrid,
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
    TranslocoPipe,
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

  protected readonly books: readonly FavoriteBook[] = [
    {
      title: 'Le Comte de Monte-Cristo',
      authors: ['Alexandre Dumas'],
      source: 'openlibrary',
      sourceId: 'OL20201553W',
      coverUrl: 'https://covers.openlibrary.org/b/id/8851690-M.jpg',
      year: 1844,
      description:
        'Edmond Dantès, injustement emprisonné, s’évade et prépare une longue revanche sous une nouvelle identité.',
      subjects: ['Aventure', 'Classiques'],
    },
    {
      title: 'Orgueil et Préjugés',
      authors: ['Jane Austen'],
      source: 'openlibrary',
      sourceId: 'OL66554W',
      coverUrl: null,
      year: 1813,
    },
  ];

  /** Mêmes genres que le catalogue (voir catalogue-genres.ts). */
  protected readonly genres = CATALOGUE_GENRES.map((genre) => ({
    value: genre.id,
    label: `catalogue.genres.${genre.id}`,
  }));
  protected readonly selectedGenre = signal<string | null>(null);
  protected readonly ebookOnly = signal(false);
  protected readonly demoBooks: readonly (BookCardData & {
    id: string | null;
    filterGenres: readonly string[];
    favoriteBook: FavoriteBook | null;
  })[] = [
    {
      id: 'OL20201553W',
      source: 'openlibrary',
      sourceId: 'OL20201553W',
      title: 'Le Comte de Monte-Cristo',
      authors: ['Alexandre Dumas'],
      coverUrl: 'https://covers.openlibrary.org/b/id/8851690-M.jpg',
      year: 1844,
      description:
        'Edmond Dantès, injustement emprisonné, s’évade et prépare une longue revanche sous une nouvelle identité.',
      subjects: ['Aventure', 'Classiques'],
      filterGenres: ['thriller'],
      ebookAvailability: 'available',
      favoriteBook: {
        title: 'Le Comte de Monte-Cristo',
        authors: ['Alexandre Dumas'],
        source: 'openlibrary',
        sourceId: 'OL20201553W',
        coverUrl: 'https://covers.openlibrary.org/b/id/8851690-M.jpg',
        year: 1844,
      },
    },
    {
      id: 'OL66554W',
      source: 'openlibrary',
      sourceId: 'OL66554W',
      title: 'Orgueil et Préjugés',
      authors: ['Jane Austen'],
      coverUrl: null,
      year: 1813,
      subjects: ['Roman', 'Classiques'],
      filterGenres: ['romance'],
      ebookAvailability: 'unverified',
      favoriteBook: {
        title: 'Orgueil et Préjugés',
        authors: ['Jane Austen'],
        source: 'openlibrary',
        sourceId: 'OL66554W',
        coverUrl: null,
        year: 1813,
        subjects: ['Roman', 'Classiques'],
      },
    },
    {
      id: null,
      title:
        'Le très long titre d’un livre imaginaire qui vérifie que les titres ne débordent pas des cartes',
      authors: ['Autrice A', 'Auteur B', 'Autrice C'],
      coverUrl: null,
      description: 'Résumé de démonstration pour illustrer le cas d’un titre long.',
      subjects: ['Aventure'],
      filterGenres: ['youth'],
      ebookAvailability: 'unavailable',
      favoriteBook: null,
    },
    {
      id: 'OL450063W',
      source: 'openlibrary',
      sourceId: 'OL450063W',
      title: 'Frankenstein',
      authors: ['Mary Shelley'],
      coverUrl: null,
      year: 1818,
      description:
        'Victor Frankenstein donne vie à une créature et doit faire face aux conséquences.',
      subjects: ['Roman', 'Classiques'],
      filterGenres: ['horror', 'scienceFiction'],
      ebookAvailability: 'borrowable',
      favoriteBook: {
        title: 'Frankenstein',
        authors: ['Mary Shelley'],
        source: 'openlibrary',
        sourceId: 'OL450063W',
        coverUrl: null,
        year: 1818,
        description:
          'Victor Frankenstein donne vie à une créature et doit faire face aux conséquences.',
        subjects: ['Roman', 'Classiques'],
      },
    },
  ];

  protected readonly visibleBooks = computed(() =>
    this.demoBooks.filter((book) => {
      const selectedGenre = this.selectedGenre();
      const matchesGenre = !selectedGenre || book.filterGenres.includes(selectedGenre);
      const ebookAvailable =
        book.ebookAvailability === 'available' || book.ebookAvailability === 'borrowable';
      return matchesGenre && (!this.ebookOnly() || ebookAvailable);
    }),
  );

  protected genreKeys(ids: readonly string[]): string[] {
    return ids.map((id) => 'catalogue.genres.' + id);
  }

  protected readonly readers: readonly Reader[] = [
    { username: 'lina', avatarUrl: null },
    { username: 'tom.r', avatarUrl: null },
  ];

  protected readonly colors = [
    { name: '--paper', use: 'Fond de l’application' },
    { name: '--surface', use: 'Cartes, champs, barre d’onglets' },
    { name: '--ink', use: 'Texte principal' },
    { name: '--ink-soft', use: 'Texte secondaire' },
    { name: '--veil', use: 'Derrière un panneau ouvert' },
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
