import { describe, expect, it } from 'vitest';
import { mapOpenLibraryResponse, localizedTitle, localizedCoverId } from './book-search.model';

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
          title: 'Le Comte de Monte-Cristo',
          authors: ['Alexandre Dumas'],
          coverUrl: 'https://covers.openlibrary.org/b/id/123-M.jpg',
          year: 1844,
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
      authors: [],
      coverUrl: null,
      year: null,
    });
    expect(page.items[0]?.sourceId).toMatch(/^fallback-/);
    expect(page.totalResults).toBe(1);
    expect(page.totalPages).toBe(1);
    expect(page.hasMore).toBe(false);
  });

  it('skips malformed entries and rejects an invalid response shape', () => {
    expect(mapOpenLibraryResponse({ docs: [null, { title: '' }] }, 1, 20).items).toEqual([]);
    expect(() => mapOpenLibraryResponse(null, 1, 20)).toThrow('Invalid Open Library response');
  });

  it('deduplicates entries with missing provider keys using a stable fallback id', () => {
    const response = {
      docs: [
        { title: 'Same title', author_name: ['Author'], first_publish_year: 2000 },
        { title: 'Same title', author_name: ['Author'], first_publish_year: 2000 },
      ],
    };

    expect(mapOpenLibraryResponse(response, 1, 20).items).toHaveLength(1);
    expect(mapOpenLibraryResponse(response, 2, 20).items[0]?.sourceId).toBe(
      mapOpenLibraryResponse(response, 1, 20).items[0]?.sourceId,
    );
  });

  it('shows the title of the edition in the interface language when Open Library joins one', () => {
    const french = {
      title: "Harry Potter and the Philosopher's Stone",
      editions: { docs: [{ title: "Harry Potter à l'école des sorciers", language: ['fre'] }] },
    };
    const polish = {
      title: 'The Hero of Ages',
      editions: { docs: [{ title: 'Bohater wieków', language: ['pol'] }] },
    };

    expect(localizedTitle(french, 'fre')).toBe("Harry Potter à l'école des sorciers");
    expect(localizedTitle(polish, 'fre')).toBe('The Hero of Ages');
    expect(localizedTitle(french)).toBe("Harry Potter and the Philosopher's Stone");
  });

  it('uses the cover of the edition in the interface language when it has one', () => {
    const work = {
      cover_i: 1,
      editions: {
        docs: [{ title: "Harry Potter à l'école des sorciers", language: ['fre'], cover_i: 2 }],
      },
    };

    expect(localizedCoverId(work, 'fre')).toBe(2);
    expect(localizedCoverId(work, 'eng')).toBe(1);
    expect(
      localizedCoverId({ cover_i: 1, editions: { docs: [{ language: ['fre'] }] } }, 'fre'),
    ).toBe(1);
  });
});
