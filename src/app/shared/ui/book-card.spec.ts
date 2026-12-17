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
  lib20: {
    bookCard: {
      showSummary: 'Show summary',
      hideSummary: 'Hide summary',
      showActions: 'Show actions',
      hideActions: 'Hide actions',
      summary: 'Summary',
      genres: 'Genres',
      ebookAvailable: 'Ebook available',
      ebookBorrowable: 'Ebook borrowable',
      ebookUnverified: 'Ebook availability unknown',
      ebookUnavailable: 'Ebook unavailable',
    },
  },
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

  it('shows optional summary and metadata without breaking legacy book data', () => {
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
    fixture.detectChanges();

    const card = fixture.nativeElement as HTMLElement;
    expect(card.querySelector('a')?.getAttribute('href')).toBe('/livre/OL123W');
    expect(card.querySelectorAll('.genres li')).toHaveLength(2);
    expect(card.textContent).toContain('Ebook availability unknown');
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

  it('reveals quick actions without a summary and does not create an invalid link', () => {
    const fixture = TestBed.createComponent(BookCard);
    fixture.componentRef.setInput('book', {
      title: 'Unlinked edition',
      authors: [],
      coverUrl: null,
      sourceId: null,
    } satisfies BookCardData);
    fixture.componentRef.setInput('coverAlt', 'Book cover');
    fixture.componentRef.setInput('quickActions', true);
    fixture.detectChanges();

    const card = fixture.nativeElement as HTMLElement;
    const toggle = card.querySelector<HTMLButtonElement>('.summary-toggle');
    expect(card.querySelector('a')).toBeNull();
    expect(toggle?.getAttribute('aria-label')).toBe('Show actions');
    toggle?.click();
    fixture.detectChanges();
    expect(toggle?.getAttribute('aria-expanded')).toBe('true');
  });
});
