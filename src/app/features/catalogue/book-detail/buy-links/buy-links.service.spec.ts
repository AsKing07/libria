import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BuyLinksService } from './buy-links.service';

describe('BuyLinksService', () => {
  let service: BuyLinksService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(BuyLinksService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => {
    http.verify();
  });

  const edition = (fields: Record<string, unknown>) => ({
    docs: [{ editions: { docs: [{ publish_date: ['2020'], ...fields }] } }],
  });
  const french = edition({ language: ['fre'], isbn: ['9782070360024'], publisher: ['Folio'] });
  const english = edition({ language: ['eng'], isbn: ['9780804429573'] });
  const none = { docs: [] };

  /** Répond à la prochaine requête ; les suivantes ne partent qu'après celle-ci. */
  async function answer(body: object): Promise<string> {
    await new Promise((resolve) => setTimeout(resolve));
    const request = http.expectOne((candidate) => candidate.url.includes('search.json'));
    request.flush(body);
    return decodeURIComponent(request.request.url);
  }

  it('utilise l’édition affichée sur la fiche, puis garde la réponse', async () => {
    const promise = service.find('OL1W', 'fr');
    await answer(french);

    const offer = await promise;
    expect(offer).toMatchObject({ isbn: '9782070360024', publisher: 'Folio', locale: 'fr' });
    expect(offer?.links.length).toBeGreaterThanOrEqual(2);
    expect(await service.find('OL1W', 'fr')).toBe(offer);
  });

  it('cherche un éditeur courant, puis n’importe quelle édition récente', async () => {
    const promise = service.find('OL1W', 'fr');
    await answer(edition({ language: ['fre'], publisher: ['France Loisirs'], isbn: [] }));
    expect(await answer(none)).toContain('publisher:(gallimard');
    expect(await answer(french)).not.toContain('publisher:(');

    expect((await promise)?.isbn).toBe('9782070360024');
  });

  it('se rabat sur l’autre langue de l’application et l’indique', async () => {
    const promise = service.find('OL1W', 'fr');
    for (let step = 0; step < 3; step += 1) await answer(none);
    await answer(english);

    expect(await promise).toMatchObject({ isbn: '9780804429573', locale: 'en' });
  });

  it('ne propose rien si aucun ISBN n’est connu', async () => {
    const promise = service.find('OL1W', 'fr');
    for (let step = 0; step < 6; step += 1) await answer(none);

    expect(await promise).toBeNull();
  });

  it('ne garde pas un échec réseau en mémoire', async () => {
    const promise = service.find('OL1W', 'fr');
    await answer(none);
    await new Promise((resolve) => setTimeout(resolve));
    http.expectOne(() => true).error(new ProgressEvent('error'));
    expect(await promise).toBeNull();

    const retry = service.find('OL1W', 'fr');
    await answer(french);
    expect((await retry)?.isbn).toBe('9782070360024');
  });
});
