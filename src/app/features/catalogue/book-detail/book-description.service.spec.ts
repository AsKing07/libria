import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  articlesByOpenLibraryId,
  BookDescriptionService,
  wikidataIds,
  wikipediaExtracts,
  detectTextLanguage,
  firstWikidataId,
  wikipediaExtract,
  wikipediaTitle,
  bookTitleFromArticle,
} from './book-description.service';
import type { BookDetail } from './book-detail.model';

const ENGLISH =
  'The main character is a clever fox who lives with his wife and four little foxes in a hole under a tree.';
const FRENCH =
  'Le Seigneur des anneaux est un roman de fantasy qui suit la quête du hobbit Frodo dans la Terre du Milieu.';

describe('bookTitleFromArticle', () => {
  it('keeps the book title without the disambiguation suffix', () => {
    expect(bookTitleFromArticle('Fondation (roman)')).toBe('Fondation');
    expect(bookTitleFromArticle('Le Seigneur des anneaux')).toBe('Le Seigneur des anneaux');
  });
});

describe('langue d’un résumé', () => {
  it('reconnaît l’anglais et le français', () => {
    expect(detectTextLanguage(ENGLISH)).toBe('en');
    expect(detectTextLanguage(FRENCH)).toBe('fr');
  });

  it('ne devine pas sur un texte trop court ou vide', () => {
    expect(detectTextLanguage('Fantastic Mr Fox')).toBeNull();
    expect(detectTextLanguage(null)).toBeNull();
  });
});

describe('lecture des réponses Wikidata et Wikipédia', () => {
  it('lit plusieurs éléments et les relie aux identifiants Open Library', () => {
    expect(
      wikidataIds({ query: { search: [{ title: 'Q1' }, { title: 'Lexeme' }, { title: 'Q2' }] } }),
    ).toEqual(['Q1', 'Q2']);
    const articles = articlesByOpenLibraryId(
      {
        entities: {
          Q1: {
            sitelinks: { frwiki: { title: 'Dune' } },
            claims: { P648: [{ mainsnak: { datavalue: { value: 'OL893414W' } } }] },
          },
          Q2: { sitelinks: {}, claims: { P648: [{ mainsnak: { datavalue: { value: 'OL2W' } } }] } },
        },
      },
      ['OL893414W', 'OL2W'],
      'frwiki',
    );
    expect([...articles]).toEqual([['OL893414W', 'Dune']]);
  });

  it('suit les redirections des introductions groupées', () => {
    const extracts = wikipediaExtracts(
      {
        query: {
          redirects: [{ from: 'Le Pion Blanc des présages', to: 'Le Pion blanc des présages' }],
          pages: [{ title: 'Le Pion blanc des présages', extract: FRENCH }],
        },
      },
      'fr',
    );
    expect(extracts.get('Le Pion Blanc des présages')).toEqual({
      text: FRENCH,
      url: 'https://fr.wikipedia.org/wiki/Le_Pion_blanc_des_pr%C3%A9sages',
    });
  });

  it('trouve l’élément Wikidata', () => {
    expect(firstWikidataId({ query: { search: [{ title: 'Q15228' }] } })).toBe('Q15228');
    expect(firstWikidataId({ query: { search: [] } })).toBeNull();
    expect(firstWikidataId(null)).toBeNull();
  });

  it('trouve l’article dans la bonne langue', () => {
    const entities = {
      entities: { Q15228: { sitelinks: { frwiki: { title: 'Le Seigneur des anneaux' } } } },
    };
    expect(wikipediaTitle(entities, 'Q15228', 'frwiki')).toBe('Le Seigneur des anneaux');
    expect(wikipediaTitle(entities, 'Q15228', 'enwiki')).toBeNull();
  });

  it('garde un extrait utile et refuse les pages d’homonymie', () => {
    const page = {
      type: 'standard',
      extract: FRENCH,
      content_urls: { desktop: { page: 'https://fr.wikipedia.org/wiki/Le_Seigneur_des_anneaux' } },
    };
    expect(wikipediaExtract(page)).toEqual({
      text: FRENCH,
      url: 'https://fr.wikipedia.org/wiki/Le_Seigneur_des_anneaux',
    });
    expect(wikipediaExtract({ ...page, type: 'disambiguation' })).toBeNull();
    expect(wikipediaExtract({ ...page, extract: 'Trop court.' })).toBeNull();
  });
});

describe('BookDescriptionService', () => {
  let http: HttpTestingController;
  let service: BookDescriptionService;
  const book = (description: string | null): BookDetail => ({
    source: 'openlibrary',
    sourceId: 'OL27448W',
    title: 'The Lord of the Rings',
    authors: ['J.R.R. Tolkien'],
    coverUrl: null,
    description,
    subjects: [],
    genres: ['fantasy'],
    publishedYear: 1954,
    pageCount: null,
    formats: { ebook: 'unverified', audiobook: 'unverified', preview: 'unverified' },
    authorAliases: [],
    gutenbergIds: [],
  });
  const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(BookDescriptionService);
  });

  afterEach(() => {
    http.verify();
    TestBed.resetTestingModule();
  });

  it('garde le résumé Open Library quand il est déjà dans la bonne langue', async () => {
    const result = await service.describe(book(ENGLISH), 'en');
    expect(result.main).toMatchObject({ source: 'openlibrary', lang: 'en' });
    expect(result.original).toBeNull();
  });

  it('cherche le résumé français sur Wikipédia et garde l’original en complément', async () => {
    const promise = service.describe(book(ENGLISH), 'fr');
    http
      .expectOne((req) => req.url.includes('haswbstatement:P648=OL27448W'))
      .flush({
        query: { search: [{ title: 'Q15228' }] },
      });
    await tick();
    http
      .expectOne((req) => req.url.includes('wbgetentities'))
      .flush({
        entities: { Q15228: { sitelinks: { frwiki: { title: 'Le Seigneur des anneaux' } } } },
      });
    await tick();
    http
      .expectOne('https://fr.wikipedia.org/api/rest_v1/page/summary/Le%20Seigneur%20des%20anneaux')
      .flush({
        type: 'standard',
        extract: FRENCH,
        content_urls: { desktop: { page: 'https://fr.wikipedia.org/x' } },
      });

    const result = await promise;
    expect(result.main).toEqual({
      text: FRENCH,
      lang: 'fr',
      source: 'wikipedia',
      url: 'https://fr.wikipedia.org/x',
      title: 'Le Seigneur des anneaux',
    });
    expect(result.original).toMatchObject({ source: 'openlibrary', lang: 'en' });
  });

  it('garde le résumé d’origine si Wikipédia ne connaît pas le livre', async () => {
    const promise = service.describe(book(ENGLISH), 'fr');
    http.expectOne((req) => req.url.includes('haswbstatement')).flush({ query: { search: [] } });

    const result = await promise;
    expect(result.main).toMatchObject({ source: 'openlibrary', lang: 'en' });
    expect(result.original).toBeNull();
  });

  it('garde le résumé d’origine si Wikidata ne répond pas', async () => {
    const promise = service.describe(book(ENGLISH), 'fr');
    http
      .expectOne((req) => req.url.includes('haswbstatement'))
      .flush('indisponible', { status: 503, statusText: 'Unavailable' });

    const result = await promise;
    expect(result.main?.source).toBe('openlibrary');
  });

  it('affiche tout de suite le résumé d’origine et sait s’il faut chercher ailleurs', () => {
    expect(service.original(book(ENGLISH)).main).toMatchObject({
      source: 'openlibrary',
      lang: 'en',
    });
    expect(service.needsLookup(book(ENGLISH), 'fr')).toBe(true);
    expect(service.needsLookup(book(ENGLISH), 'en')).toBe(false);
    expect(service.needsLookup(book(null), 'en')).toBe(true);
  });

  it('retente Wikipédia après un échec réseau', async () => {
    const first = service.describe(book(ENGLISH), 'fr');
    http
      .expectOne((req) => req.url.includes('haswbstatement'))
      .flush('indisponible', { status: 503, statusText: 'Unavailable' });
    expect((await first).main?.source).toBe('openlibrary');

    const second = service.describe(book(ENGLISH), 'fr');
    http.expectOne((req) => req.url.includes('haswbstatement')).flush({ query: { search: [] } });
    await second;
  });

  it('garde en cache un livre sans article Wikipédia', async () => {
    const first = service.describe(book(ENGLISH), 'fr');
    http.expectOne((req) => req.url.includes('haswbstatement')).flush({ query: { search: [] } });
    await first;

    await service.describe(book(ENGLISH), 'fr');
    http.expectNone((req) => req.url.includes('haswbstatement'));
  });

  it('partage une seule requête entre deux demandes simultanées', async () => {
    const first = service.describe(book(ENGLISH), 'fr');
    const second = service.describe(book(ENGLISH), 'fr');
    http.expectOne((req) => req.url.includes('haswbstatement')).flush({ query: { search: [] } });
    expect(await first).toEqual(await second);
  });

  describe('page de résultats du catalogue', () => {
    const entity = (id: string, title: string) => ({
      sitelinks: { frwiki: { title } },
      claims: { P648: [{ mainsnak: { datavalue: { value: id } } }] },
    });

    it('cherche tous les livres de la page en trois requêtes et alimente le cache de la fiche', async () => {
      const promise = service.describeMany(
        [
          { sourceId: 'OL27448W', description: ENGLISH },
          { sourceId: 'OL1W', description: FRENCH },
          { sourceId: 'OL2W', description: null },
          { sourceId: 'OL3W' },
        ],
        'fr',
      );
      const search = http.expectOne((req) => req.url.includes('list=search'));
      // Le livre déjà en français n'est pas cherché.
      expect(decodeURIComponent(search.request.url)).toContain(
        'haswbstatement:P648=OL27448W|P648=OL2W|P648=OL3W',
      );
      search.flush({ query: { search: [{ title: 'Q15228' }, { title: 'Q2' }] } });
      await tick();
      http
        .expectOne((req) => req.url.includes('wbgetentities') && req.url.includes('ids=Q15228|Q2'))
        .flush({
          entities: {
            Q15228: entity('OL27448W', 'Le Seigneur des anneaux'),
            Q2: entity('OL2W', 'Fondation (roman)'),
          },
        });
      await tick();
      http
        .expectOne((req) => req.url.startsWith('https://fr.wikipedia.org/w/api.php'))
        .flush({
          query: {
            pages: [
              { title: 'Le Seigneur des anneaux', extract: FRENCH + '\nSecond paragraphe.' },
              { title: 'Fondation (roman)', pageprops: { disambiguation: '' }, extract: FRENCH },
            ],
          },
        });

      const summaries = await promise;
      expect([...summaries.keys()]).toEqual(['OL27448W']);
      expect(summaries.get('OL27448W')).toMatchObject({
        text: FRENCH,
        lang: 'fr',
        source: 'wikipedia',
        title: 'Le Seigneur des anneaux',
      });
      // La fiche ouverte ensuite n'a plus besoin de Wikidata.
      const detail = await service.describe(book(ENGLISH), 'fr');
      expect(detail.main?.text).toBe(FRENCH);
      expect(detail.original?.text).toBe(ENGLISH);
    });

    it('ne fait aucune requête si tous les résumés sont déjà dans la langue', async () => {
      expect(
        (await service.describeMany([{ sourceId: 'OL1W', description: FRENCH }], 'fr')).size,
      ).toBe(0);
    });

    it('rend une liste vide si Wikidata ne répond pas', async () => {
      const promise = service.describeMany([{ sourceId: 'OL1W', description: ENGLISH }], 'fr');
      http
        .expectOne((req) => req.url.includes('list=search'))
        .flush('erreur', { status: 500, statusText: 'Server Error' });
      expect((await promise).size).toBe(0);
    });
  });
});
