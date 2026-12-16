import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  BookDescriptionService,
  detectTextLanguage,
  firstWikidataId,
  wikipediaExtract,
  wikipediaTitle,
} from './book-description.service';
import type { BookDetail } from './book-detail.model';

const ENGLISH =
  'The main character is a clever fox who lives with his wife and four little foxes in a hole under a tree.';
const FRENCH =
  'Le Seigneur des anneaux est un roman de fantasy qui suit la quête du hobbit Frodo dans la Terre du Milieu.';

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
    publishedYear: 1954,
    pageCount: null,
    formats: { ebook: 'unverified', audiobook: 'unverified', preview: 'unverified' },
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
});
