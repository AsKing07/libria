import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EpubFileService, MAX_BYTES } from './epub-file.service';

const epub = (size = 10): Uint8Array<ArrayBuffer> => {
  const bytes = new Uint8Array(size);
  bytes.set([0x50, 0x4b, 3, 4]);
  return bytes;
};
const page = (): Response => new Response('<!doctype html>', { status: 200 });
const signal = new AbortController().signal;

describe('EpubFileService', () => {
  const service = new EpubFileService();
  const fetchMock = vi.fn<(url: string) => Promise<Response>>();
  const kept = new Map<string, Response>();

  beforeEach(() => {
    kept.clear();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('caches', {
      open: () =>
        Promise.resolve({
          match: (url: string) => Promise.resolve(kept.get(url)?.clone()),
          keys: () => Promise.resolve([...kept.keys()]),
          delete: (url: string) => Promise.resolve(kept.delete(url)),
          put: (url: string, response: Response) => Promise.resolve(void kept.set(url, response)),
        }),
      delete: () => Promise.resolve(void kept.clear()),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('télécharge le livre et indique l’avancement', async () => {
    fetchMock.mockResolvedValue(new Response(epub(100), { headers: { 'content-length': '100' } }));
    const progress: number[] = [];
    const file = await service.load(1342, signal, (ratio) => progress.push(ratio));
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/gutenberg/1342.epub');
    expect(file.illustrated).toBe(true);
    expect(file.data.byteLength).toBe(100);
    expect(progress.at(-1)).toBe(1);
  });

  it('garde seulement le dernier livre ouvert et le rouvre sans réseau', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(new Response(epub())));
    await service.load(1, signal, () => undefined);
    await service.load(2, signal, () => undefined);
    expect([...kept.keys()]).toEqual(['/gutenberg/2.epub']);

    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    expect((await service.load(2, signal, () => undefined)).data.byteLength).toBe(10);
    await expect(service.load(1, signal, () => undefined)).rejects.toMatchObject({
      kind: 'network',
    });
  });

  it('retélécharge un livre oublié parce qu’il était illisible', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(new Response(epub())));
    await service.load(1, signal, () => undefined);
    await service.forget();
    await service.load(1, signal, () => undefined);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('prend la version sans illustrations quand le livre est trop lourd', async () => {
    fetchMock
      .mockResolvedValueOnce(
        new Response(epub(), { headers: { 'content-length': String(MAX_BYTES + 1) } }),
      )
      .mockResolvedValueOnce(new Response(epub()));
    const file = await service.load(135, signal, () => undefined);
    expect(fetchMock.mock.calls[1]?.[0]).toBe('/gutenberg/135-texte.epub');
    expect(file.illustrated).toBe(false);
  });

  it('ne prend pas la page de l’application pour un livre', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(page()));
    await expect(service.load(9, signal, () => undefined)).rejects.toMatchObject({
      kind: 'unavailable',
    });
    expect(kept.size).toBe(0);
  });

  it('distingue une panne de Gutenberg d’un texte absent', async () => {
    fetchMock.mockResolvedValue(new Response('', { status: 502 }));
    await expect(service.load(9, signal, () => undefined)).rejects.toMatchObject({
      kind: 'network',
    });
  });
});
