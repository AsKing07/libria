import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import {
  TranslocoService,
  provideTransloco,
  type Translation,
  type TranslocoLoader,
} from '@jsverse/transloco';
import { of, type Observable } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { BookCard, type BookCardData } from './book-card';

const translations: Translation = {
  bookCard: {
    showSummary: 'Show summary',
    hideSummary: 'Hide summary',
    summary: 'Summary',
    genres: 'Genres',
    ebookAvailable: 'Ebook available',
    ebookBorrowable: 'Ebook borrowable',
  },
  catalogue: { genres: { fantasy: 'Fantasy', youth: 'Children & young adult' } },
};

class TestTranslationLoader implements TranslocoLoader {
  getTranslation(): Observable<Translation> {
    return of(translations);
  }
}

describe('BookCard', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BookCard],
      providers: [
        provideRouter([]),
        provideTransloco({
          config: {
            availableLangs: ['en'],
            defaultLang: 'en',
            fallbackLang: 'en',
            prodMode: true,
          },
          loader: TestTranslationLoader,
        }),
      ],
    }).compileComponents();
    TestBed.inject(TranslocoService).setActiveLang('en');
  });

  it('shows translated genres, the summary and only useful ebook information', () => {
    const fixture = TestBed.createComponent(BookCard);
    const book: BookCardData = {
      title: 'The Example',
      authors: ['Author'],
      coverUrl: null,
      description: 'A short summary.',
      subjects: ['History', 'history', 'Novel'],
      ebookAvailability: 'unverified',
    };
    fixture.componentRef.setInput('book', book);
    fixture.componentRef.setInput('coverAlt', 'Book cover');
    fixture.componentRef.setInput('link', ['/livre', 'OL123W']);
    fixture.componentRef.setInput('genres', ['catalogue.genres.fantasy', 'catalogue.genres.youth']);
    fixture.detectChanges();

    const card = fixture.nativeElement as HTMLElement;
    expect(card.querySelector('a')?.getAttribute('href')).toBe('/livre/OL123W');
    // Les sujets bruts ne sont jamais affichés : seulement les genres traduits choisis par la page.
    expect([...card.querySelectorAll('.genres li')].map((li) => li.textContent?.trim())).toEqual([
      'Fantasy',
      'Children & young adult',
    ]);
    expect(card.textContent).not.toContain('History');
    // « Disponibilité inconnue » n'est pas affichée : c'est le cas de la plupart des livres.
    expect(card.querySelector('.availability')).toBeNull();
    expect(card.querySelector('.summary')?.textContent).toContain('A short summary.');

    const toggle = card.querySelector<HTMLButtonElement>('.summary-toggle');
    expect(toggle?.getAttribute('aria-expanded')).toBe('false');
    toggle?.click();
    fixture.detectChanges();
    expect(toggle?.getAttribute('aria-expanded')).toBe('true');

    fixture.componentRef.setInput('book', {
      title: 'Legacy book',
      authors: ['Legacy author'],
      coverUrl: null,
    } satisfies BookCardData);
    fixture.detectChanges();
    expect(card.textContent).toContain('Legacy book');
    expect(card.querySelector('.summary-toggle')).toBeNull();
    expect(card.querySelector('.availability')).toBeNull();
  });

  it('has no summary button without a summary and does not create an invalid link', () => {
    const fixture = TestBed.createComponent(BookCard);
    fixture.componentRef.setInput('book', {
      title: 'Unlinked edition',
      authors: [],
      coverUrl: null,
      sourceId: null,
      ebookAvailability: 'borrowable',
    } satisfies BookCardData);
    fixture.componentRef.setInput('coverAlt', 'Book cover');
    fixture.componentRef.setInput('quickActions', true);
    fixture.detectChanges();

    const card = fixture.nativeElement as HTMLElement;
    expect(card.querySelector('a')).toBeNull();
    expect(card.querySelector('.summary-toggle')).toBeNull();
    expect(card.querySelector('.availability')?.textContent).toContain('Ebook borrowable');
  });
});
