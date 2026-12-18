import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTransloco, type TranslocoLoader } from '@jsverse/transloco';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { FavoritesService } from '../favorites.service';
import FavoritesPage from './favorites-page';

class EmptyLoader implements TranslocoLoader {
  getTranslation() {
    return of({});
  }
}

const saved = (id: string, title: string) => ({
  id,
  source: 'openlibrary' as const,
  sourceId: id,
  title,
  authors: ['Autrice'],
  coverUrl: null,
});

describe('FavoritesPage', () => {
  it('shows favourites in the shared book grid, heart on the cover', async () => {
    await TestBed.configureTestingModule({
      imports: [FavoritesPage],
      providers: [
        provideRouter([]),
        provideTransloco({
          config: { availableLangs: ['fr'], defaultLang: 'fr', prodMode: true },
          loader: EmptyLoader,
        }),
        {
          provide: FavoritesService,
          useValue: {
            books: signal([saved('OL1W', 'Dune'), saved('OL2W', 'Fondation')]),
            isFavorite: () => true,
            pending: signal(null),
            loggedIn: signal(true),
            failed: signal(false),
            restored: signal(true),
            loading: signal(false),
            network: { online: signal(true) },
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(FavoritesPage);
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;

    // Sans la grille, chaque carte prenait toute la largeur de la page.
    expect(page.querySelectorAll('lib-book-grid lib-book-card')).toHaveLength(2);
    expect(page.querySelectorAll('.actions--quick lib-favorite-button')).toHaveLength(2);
    expect(page.querySelector('lib-empty-state')).toBeNull();
  });
});
