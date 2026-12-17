import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
  TranslocoService,
  provideTransloco,
  type Translation,
  type TranslocoLoader,
} from '@jsverse/transloco';
import { of, type Observable } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { FavoritesService, type FavoriteBook } from '../favorites.service';
import { FavoriteButton } from './favorite-button';

const translations: Translation = {
  favorites: {
    add: 'Add to favourites',
    remove: 'Remove from favourites',
    label: '{{action}} — {{title}}',
    retry: 'Reload favourites',
  },
};

class TestTranslationLoader implements TranslocoLoader {
  getTranslation(): Observable<Translation> {
    return of(translations);
  }
}

const book: FavoriteBook = {
  source: 'openlibrary',
  sourceId: 'OL893414W',
  title: 'Dune',
  authors: ['Frank Herbert'],
  coverUrl: null,
};

describe('FavoriteButton', () => {
  const favorite = signal(false);

  beforeEach(async () => {
    favorite.set(false);
    await TestBed.configureTestingModule({
      imports: [FavoriteButton],
      providers: [
        provideRouter([]),
        provideTransloco({
          config: { availableLangs: ['en'], defaultLang: 'en', prodMode: true },
          loader: TestTranslationLoader,
        }),
        {
          provide: FavoritesService,
          useValue: {
            isFavorite: () => favorite(),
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
    TestBed.inject(TranslocoService).setActiveLang('en');
  });

  function render(iconOnly: boolean): HTMLButtonElement {
    const fixture = TestBed.createComponent(FavoriteButton);
    fixture.componentRef.setInput('book', book);
    fixture.componentRef.setInput('iconOnly', iconOnly);
    fixture.detectChanges();
    return (fixture.nativeElement as HTMLElement).querySelector('button')!;
  }

  it('shows the action as text by default', () => {
    const button = render(false);
    expect(button.textContent?.trim()).toBe('Add to favourites');
    expect(button.classList).not.toContain('icon-only');
    expect(button.getAttribute('title')).toBeNull();
  });

  it('shows only the heart in icon mode, keeping the accessible name and pressed state', () => {
    favorite.set(true);
    const button = render(true);
    expect(button.textContent?.trim()).toBe('');
    expect(button.querySelector('lib-icon')).not.toBeNull();
    expect(button.classList).toContain('icon-only');
    expect(button.getAttribute('aria-label')).toBe('Remove from favourites — Dune');
    expect(button.getAttribute('title')).toBe('Remove from favourites');
    expect(button.getAttribute('aria-pressed')).toBe('true');
  });
});
