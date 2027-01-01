import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BookDetailService } from '../../catalogue/book-detail/book-detail.service';
import { shardName } from './gutenberg-key';
import { GutenbergService, type ReadableBook } from './gutenberg.service';

const book = (title: string, author: string): ReadableBook => ({
  sourceId: 'OL1W',
  title,
  authors: [author],
  authorAliases: [],
  gutenbergIds: [],
});
const url = (key: string): string => `/gutenberg/index/${shardName(key)}.json`;

describe('GutenbergService', () => {
  const localizedEdition = vi.fn<(id: string, lang: string) => Promise<{ title: string } | null>>();
  let service: GutenbergService;
  let http: HttpTestingController;

  /** Répond à la prochaine demande de ce fichier d'index, qui part après quelques promesses. */
  const answer = async (key: string, body: object | null): Promise<void> => {
    const request = await vi.waitFor(() => http.expectOne(url(key)));
    if (body) request.flush(body);
    else request.error(new ProgressEvent('error'));
  };

  beforeEach(() => {
    localizedEdition.mockReset().mockResolvedValue(null);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: BookDetailService, useValue: { localizedEdition } },
      ],
    });
    service = TestBed.inject(GutenbergService);
    http = TestBed.inject(HttpTestingController);
  });

  it('propose l’autre langue quand le texte manque dans celle de l’interface', async () => {
    const found = service.find(book('Pride and Prejudice', 'Jane Austen'), 'fr');
    await answer('pride and prejudice', {
      'pride and prejudice': [[1342, 'en', 0, 'Pride and Prejudice', ['austen|j']]],
    });
    expect(await found).toMatchObject({ locale: 'en', texts: [{ id: 1342 }] });
  });

  it('cherche aussi le titre de l’édition dans la langue de l’interface', async () => {
    localizedEdition.mockResolvedValue({ title: 'Orgueil et préjugés' });
    const found = service.find(book('Pride and Prejudice', 'Jane Austen'), 'fr');
    await answer('pride and prejudice', {});
    await answer('orgueil et prejuges', {
      'orgueil et prejuges': [[7, 'fr', 0, 'Orgueil et préjugés', ['austen|j']]],
    });
    expect(await found).toMatchObject({ locale: 'fr', texts: [{ id: 7 }] });
  });

  it('redemande l’index après un échec', async () => {
    const germinal = book('Germinal', 'Émile Zola');
    const failed = service.find(germinal, 'fr');
    await answer('germinal', null);
    await answer('germinal', null);
    expect(await failed).toBeNull();

    const found = service.find(germinal, 'fr');
    await answer('germinal', { germinal: [[5711, 'fr', 0, 'Germinal', ['zola|e']]] });
    expect(await found).toMatchObject({ locale: 'fr', texts: [{ id: 5711 }] });
  });
});
