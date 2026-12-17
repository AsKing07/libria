import { describe, expect, it } from 'vitest';
import { ebookAvailabilityFromSearch, mapOpenLibraryResponse } from './book-search.model';

describe('Open Library response mapping', () => {
  it('maps books and reports whether another page exists', () => {
    const page = mapOpenLibraryResponse(
      {
        numFound: 21,
        docs: [
          {
            key: '/works/OL1W',
            title: 'Le Comte de Monte-Cristo',
            author_name: ['Alexandre Dumas'],
            first_publish_year: 1844,
            cover_i: 123,
            ebook_access: 'public',
            description: 'Un marin injustement emprisonné cherche à se venger.',
            first_sentence: ['Ce n’est pas un résumé.'],
            subject: ['Adventure', 'adventure', 'Historical fiction'],
          },
        ],
      },
      1,
      20,
    );

    expect(page).toEqual({
      items: [
        {
          source: 'openlibrary',
          sourceId: 'OL1W',
          resultKey: 'OL1W',
          title: 'Le Comte de Monte-Cristo',
          authors: ['Alexandre Dumas'],
          coverUrl: 'https://covers.openlibrary.org/b/id/123-M.jpg',
          year: 1844,
          description: 'Un marin injustement emprisonné cherche à se venger.',
          subjects: ['Adventure', 'Historical fiction'],
          ebookAvailability: 'available',
        },
      ],
      totalResults: 21,
      totalPages: 2,
      hasMore: true,
    });
  });

  it('uses safe defaults for missing optional book data', () => {
    const page = mapOpenLibraryResponse(
      { num_found: 1, docs: [{ title: 'Livre sans métadonnées' }] },
      1,
      20,
    );

    expect(page.items[0]).toMatchObject({
      source: 'openlibrary',
      title: 'Livre sans métadonnées',
      sourceId: null,
      authors: [],
      coverUrl: null,
      year: null,
    });
    expect(page.items[0]?.resultKey).toMatch(/^unlinked-/);
    expect(page.items[0]?.ebookAvailability).toBe('unverified');
    expect(page.items[0]?.description).toBeNull();
    expect(page.totalResults).toBe(1);
    expect(page.totalPages).toBe(1);
    expect(page.hasMore).toBe(false);
  });

  it('skips malformed entries and rejects an invalid response shape', () => {
    expect(mapOpenLibraryResponse({ docs: [null, { title: '' }] }, 1, 20).items).toEqual([]);
    expect(() => mapOpenLibraryResponse(null, 1, 20)).toThrow('Invalid Open Library response');
  });

  it('keeps fallback identities separate from navigable Work identifiers', () => {
    const response = {
      docs: [
        { title: 'Same title', author_name: ['Author'], first_publish_year: 2000 },
        { title: 'Same title', author_name: ['Author'], first_publish_year: 2000 },
      ],
    };

    const firstPage = mapOpenLibraryResponse(response, 1, 20);
    const secondPage = mapOpenLibraryResponse(response, 2, 20);

    expect(firstPage.items).toHaveLength(1);
    expect(firstPage.items[0]?.sourceId).toBeNull();
    expect(secondPage.items[0]?.resultKey).toBe(firstPage.items[0]?.resultKey);
  });

  it('rejects Edition keys for navigation but keeps the result visible', () => {
    const page = mapOpenLibraryResponse(
      { docs: [{ key: '/books/OL123M', title: 'Edition without a Work key' }] },
      1,
      20,
    );

    expect(page.items[0]?.sourceId).toBeNull();
    expect(page.items[0]?.resultKey).toMatch(/^unlinked-/);
  });

  it('distinguishes confirmed, borrowable, absent, and unknown ebook access', () => {
    expect(ebookAvailabilityFromSearch('public')).toBe('available');
    expect(ebookAvailabilityFromSearch('borrowable')).toBe('borrowable');
    expect(ebookAvailabilityFromSearch('no_ebook')).toBe('unavailable');
    expect(ebookAvailabilityFromSearch('printdisabled')).toBe('unverified');
    expect(ebookAvailabilityFromSearch(undefined)).toBe('unverified');
  });
});
