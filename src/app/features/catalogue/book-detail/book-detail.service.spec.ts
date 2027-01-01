import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ApiTimeoutError,
  BookDetailService,
  BookNotFoundError,
  InvalidBookDataError,
  determineFormats,
  formatsFromSearch,
  normalizeSubjects,
  searchPublishedYear,
  normalizeCoverUrl,
  normalizeOpenLibraryId,
  normalizePageCount,
  normalizePublishedYear,
  readingHints,
} from './book-detail.service';

describe('identifiants Open Library', () => {
  it('normalise un identifiant de type œuvre', () => {
    expect(normalizeOpenLibraryId('OL45804W')).toBe('OL45804W');
  });

  it('normalise un identifiant avec slash encodé', () => {
    expect(normalizeOpenLibraryId('/works/OL45804W')).toBe('OL45804W');
  });

  it('refuse un identifiant invalide', () => {
    expect(normalizeOpenLibraryId('not-a-work')).toBeNull();
  });

  it('rejette un identifiant Edition M', () => {
    expect(normalizeOpenLibraryId('OL7353617M')).toBeNull();
  });

  it('rejette un préfixe Edition avec /books/', () => {
    expect(normalizeOpenLibraryId('/books/OL7353617M')).toBeNull();
  });

  it('accepte un identifiant encodé', () => {
    expect(normalizeOpenLibraryId('/works%2FOL45804W')).toBe('OL45804W');
  });
});

describe('normalisation des métadonnées', () => {
  it('ne fabrique pas une année', () => {
    expect(normalizePublishedYear('édition inconnue')).toBeNull();
  });

  it('ne traite pas un jour du mois comme une année', () => {
    expect(normalizePublishedYear('October 12')).toBeNull();
  });

  it('extrait une année fiable', () => {
    expect(normalizePublishedYear('First published in 1844')).toBe(1844);
  });

  it('extrait le nombre de pages', () => {
    expect(normalizePageCount('432 pages')).toBe(432);
  });

  it('accepte une année de publication ancienne', () => {
    expect(normalizePublishedYear('Publié en 1200')).toBe(1200);
  });

  it('ignore une couverture invalide', () => {
    expect(normalizeCoverUrl([-1, 'cover', 0])).toBeNull();
  });

  it('construit une couverture depuis un identifiant valide', () => {
    expect(normalizeCoverUrl([6498519])).toBe('https://covers.openlibrary.org/b/id/6498519-L.jpg');
  });
});

describe('détermination des formats', () => {
  it('détecte un ebook lisible', () => {
    expect(determineFormats([{ availability: { is_readable: true } }]).ebook).toBe('available');
  });

  it('détecte un aperçu', () => {
    expect(determineFormats([{ public_scan_b: true }]).preview).toBe('available');
  });

  it('ne déclare pas un MP3 CD disponible en ligne', () => {
    expect(determineFormats([{ format: 'MP3 CD' }]).audiobook).toBe('unverified');
  });

  it('ne considère pas PDF ou EPUB comme accessible', () => {
    expect(determineFormats([{ format: 'EPUB', ocaid: 'archive-id' }]).ebook).toBe('unverified');
  });

  it('ne transforme pas is_previewable en ebook complet', () => {
    expect(determineFormats([{ availability: { is_previewable: true } }])).toEqual({
      ebook: 'unverified',
      audiobook: 'unverified',
      preview: 'available',
    });
  });

  it('reste non vérifié sans information fiable', () => {
    expect(determineFormats([])).toEqual({
      ebook: 'unverified',
      audiobook: 'unverified',
      preview: 'unverified',
    });
  });
});

describe('recherche Open Library (année et formats)', () => {
  it("prend l'année de première publication de la recherche", () => {
    expect(searchPublishedYear({ first_publish_year: 1954 })).toBe(1954);
    expect(searchPublishedYear({})).toBeNull();
    expect(searchPublishedYear(null)).toBeNull();
  });

  it('déclare un ebook public ou empruntable disponible', () => {
    expect(formatsFromSearch({ ebook_access: 'public', has_fulltext: true })).toEqual({
      ebook: 'available',
      audiobook: 'unverified',
      preview: 'available',
    });
    expect(formatsFromSearch({ ebook_access: 'borrowable' })?.ebook).toBe('available');
  });

  it('déclare un livre sans ebook indisponible', () => {
    expect(formatsFromSearch({ ebook_access: 'no_ebook', has_fulltext: false })).toEqual({
      ebook: 'unavailable',
      audiobook: 'unverified',
      preview: 'unavailable',
    });
  });

  it('ne conclut rien sans information de disponibilité', () => {
    expect(formatsFromSearch({ first_publish_year: 1970 })).toBeNull();
    expect(formatsFromSearch(undefined)).toBeNull();
  });
});

describe('indices pour la lecture (LIB-23)', () => {
  it('garde les autres noms de l’auteur et les numéros Gutenberg valables', () => {
    expect(
      readingHints({
        author_name: ['Фёдор Достоевский'],
        author_alternative_name: ['Fyodor Dostoyevsky'],
        id_project_gutenberg: ['2554', 'abc'],
      }),
    ).toEqual({
      authorAliases: ['Фёдор Достоевский', 'Fyodor Dostoyevsky'],
      gutenbergIds: ['2554'],
    });
    expect(readingHints(undefined)).toEqual({ authorAliases: [], gutenbergIds: [] });
  });
});

describe('genres', () => {
  it('retire les sujets techniques et les doublons', () => {
    expect(
      normalizeSubjects([
        'Foxes',
        'foxes',
        'Open Library Staff Picks',
        'Interviews',
        'Accessible book',
        'nyt:childrens=2010',
        'Fiction',
      ]),
    ).toEqual(['Foxes', 'Fiction']);
  });

  it('ne reprend pas le titre du livre comme genre', () => {
    expect(
      normalizeSubjects(['The Lord of the Rings', 'Fiction'], 'The Lord of the Rings'),
    ).toEqual(['Fiction']);
  });

  it('limite le nombre de genres affichés', () => {
    expect(normalizeSubjects(Array.from({ length: 20 }, (_, i) => `Genre ${i}`))).toHaveLength(8);
  });
});

const isSearch = (req: { url: string }) =>
  req.url.startsWith('https://openlibrary.org/search.json');

describe('récupération HTTP', () => {
  let http: HttpTestingController;
  let service: BookDetailService;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(BookDetailService);
  });

  afterEach(() => {
    http.verify();
    TestBed.resetTestingModule();
  });

  it("trouve l'édition dans la langue choisie, avec sa couverture, et la garde en cache", async () => {
    const promise = service.localizedEdition('OL82563W', 'fr');
    const request = http.expectOne(isSearch);
    expect(request.request.url).toContain('lang=fr');
    request.flush({
      docs: [
        {
          editions: {
            docs: [
              {
                title: "Harry Potter à l'école des sorciers",
                language: ['fre'],
                cover_i: 15254226,
              },
            ],
          },
        },
      ],
    });

    expect(await promise).toEqual({
      title: "Harry Potter à l'école des sorciers",
      coverUrl: 'https://covers.openlibrary.org/b/id/15254226-L.jpg',
    });
    expect(await service.localizedEdition('OL82563W', 'fr')).not.toBeNull();
  });

  it('ignore une édition jointe dans une autre langue', async () => {
    const promise = service.localizedEdition('OL1W', 'fr');
    http.expectOne(isSearch).flush({
      docs: [{ editions: { docs: [{ title: 'Krew elfów', language: ['pol'], cover_i: 1 }] } }],
    });

    expect(await promise).toBeNull();
  });

  it('récupère un livre avec ses métadonnées principales', async () => {
    const promise = service.getBySourceId('OL45804W');
    http.expectOne('https://openlibrary.org/works/OL45804W.json').flush({
      title: 'Fantastic Mr. Fox',
      covers: [6498519],
      subjects: [
        'Foxes',
        'Foxes',
        'Animals',
        'Farmers',
        'Hunting',
        'Tunnels',
        'Family',
        'Thieves',
        'Humor',
        'Juvenile fiction',
      ],
    });
    await new Promise((resolve) => setTimeout(resolve, 10));
    http
      .expectOne('https://openlibrary.org/works/OL45804W/editions.json')
      .flush({ entries: [{ number_of_pages: 96 }] });
    http
      .expectOne(isSearch)
      .flush({ docs: [{ first_publish_year: 1970, ebook_access: 'borrowable' }] });

    const book = await promise;
    expect(book.title).toBe('Fantastic Mr. Fox');
    expect(book.pageCount).toBe(96);
    expect(book.subjects).toHaveLength(8);
    // Le genre est déduit de tous les sujets, même au-delà des 8 affichables.
    expect(book.genres).toEqual(['youth']);
    expect(book.publishedYear).toBe(1970);
    expect(book.formats.ebook).toBe('available');
  });

  it('propage une 404 sur le Work', async () => {
    const promise = service.getBySourceId('OL45804W');
    http
      .expectOne('https://openlibrary.org/works/OL45804W.json')
      .flush({ error: 'missing' }, { status: 404, statusText: 'Not Found' });
    await expect(promise).rejects.toBeInstanceOf(BookNotFoundError);
  });

  it('conserve la fiche si les éditions échouent', async () => {
    const promise = service.getBySourceId('OL45804W');
    http
      .expectOne('https://openlibrary.org/works/OL45804W.json')
      .flush({ title: 'Fantastic Mr. Fox' });
    await new Promise((resolve) => setTimeout(resolve, 10));
    http
      .expectOne('https://openlibrary.org/works/OL45804W/editions.json')
      .flush({ error: 'unavailable' }, { status: 503, statusText: 'Unavailable' });
    http.expectOne(isSearch).flush({ docs: [] });

    const book = await promise;
    expect(book.title).toBe('Fantastic Mr. Fox');
    expect(book.formats).toEqual({
      ebook: 'unverified',
      audiobook: 'unverified',
      preview: 'unverified',
    });
  });

  it('conserve la fiche si un auteur échoue', async () => {
    const promise = service.getBySourceId('OL45804W');
    http.expectOne('https://openlibrary.org/works/OL45804W.json').flush({
      title: 'Fantastic Mr. Fox',
      authors: [{ author: { key: '/authors/OL34184A' } }],
    });
    await new Promise((resolve) => setTimeout(resolve, 10));
    const editionsRequest = http.expectOne('https://openlibrary.org/works/OL45804W/editions.json');
    const authorRequest = http.expectOne('https://openlibrary.org/authors/OL34184A.json');
    editionsRequest.flush({ entries: [] });
    authorRequest.flush({ error: 'unavailable' }, { status: 503, statusText: 'Unavailable' });
    http.expectOne(isSearch).flush({ docs: [] });

    const book = await promise;
    expect(book.authors).toEqual([]);
  });

  it('signale des métadonnées de Work invalides', async () => {
    const promise = service.getBySourceId('OL45804W');
    http
      .expectOne('https://openlibrary.org/works/OL45804W.json')
      .flush({ description: 'Titre absent' });
    await expect(promise).rejects.toBeInstanceOf(InvalidBookDataError);
  });

  it('signale un timeout du Work principal', async () => {
    vi.useFakeTimers();
    try {
      const promise = service.getBySourceId('OL45804W');
      http.expectOne('https://openlibrary.org/works/OL45804W.json');
      const assertion = expect(promise).rejects.toBeInstanceOf(ApiTimeoutError);
      await vi.advanceTimersByTimeAsync(8_001);
      await assertion;
    } finally {
      vi.useRealTimers();
    }
  });
});
