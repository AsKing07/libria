import { Injectable } from '@angular/core';

export type EpubFileErrorKind = 'network' | 'unavailable';

export class EpubFileError extends Error {
  override name = 'EpubFileError';

  constructor(readonly kind: EpubFileErrorKind) {
    super(kind);
  }
}

export interface EpubFile {
  data: ArrayBuffer;
  /** false : version sans illustrations, l'illustrée étant trop lourde. */
  illustrated: boolean;
}

/** Le CDN de Vercel ne garde pas les réponses plus lourdes : chaque ouverture irait chez Gutenberg. */
export const MAX_BYTES = 10_000_000;

/** Un seul livre gardé, remplacé par le suivant. Le téléchargement hors ligne (Premium) est à part. */
const CURRENT_BOOK_CACHE = 'libria-livre-courant';

/**
 * Télécharge les EPUB de Project Gutenberg. Gutenberg n'autorise pas l'appel direct depuis un
 * navigateur (CORS) : /gutenberg/<numéro>.epub est réécrit vers son site par vercel.json en ligne
 * et par proxy.conf.json en développement.
 */
@Injectable({ providedIn: 'root' })
export class EpubFileService {
  /** onProgress reçoit une valeur de 0 à 1, ou rien si la taille est inconnue. */
  async load(
    id: number,
    signal: AbortSignal,
    onProgress: (ratio: number) => void,
  ): Promise<EpubFile> {
    const illustratedUrl = `/gutenberg/${id}.epub`;
    const lightUrl = `/gutenberg/${id}-texte.epub`;
    for (const url of [illustratedUrl, lightUrl]) {
      const kept = await this.readKept(url);
      if (kept) return { data: kept, illustrated: url === illustratedUrl };
    }

    const illustrated = await this.download(illustratedUrl, signal, onProgress, MAX_BYTES);
    const data = illustrated ?? (await this.download(lightUrl, signal, onProgress));
    if (!data) throw new EpubFileError('unavailable');
    await this.keep(illustrated ? illustratedUrl : lightUrl, data);
    return { data, illustrated: illustrated !== null };
  }

  /** Copie illisible : sans cela, chaque nouvel essai la relirait au lieu de la retélécharger. */
  async forget(): Promise<void> {
    try {
      await caches.delete(CURRENT_BOOK_CACHE);
    } catch {
      // Stockage refusé : il n'y avait pas de copie.
    }
  }

  /** null : fichier absent, trop lourd, ou réponse qui n'est pas un EPUB. */
  private async download(
    url: string,
    signal: AbortSignal,
    onProgress: (ratio: number) => void,
    maxBytes = Infinity,
  ): Promise<ArrayBuffer | null> {
    const abort = new AbortController();
    const stop = (): void => abort.abort();
    signal.addEventListener('abort', stop);
    try {
      signal.throwIfAborted();
      const response = await fetch(url, { signal: abort.signal });
      if (response.status >= 500) throw new EpubFileError('network');
      const size = Number(response.headers.get('content-length')) || 0;
      if (!response.ok || !response.body || size > maxBytes) {
        abort.abort();
        return null;
      }
      const chunks: Uint8Array<ArrayBuffer>[] = [];
      let received = 0;
      const reader = response.body.getReader();
      for (let part = await reader.read(); !part.done; part = await reader.read()) {
        chunks.push(part.value);
        received += part.value.byteLength;
        if (received > maxBytes) {
          abort.abort();
          return null;
        }
        if (size) onProgress(Math.min(1, received / size));
      }
      const data = await new Blob(chunks).arrayBuffer();
      return isZip(data) ? data : null;
    } catch (error) {
      if (signal.aborted || error instanceof EpubFileError) throw error;
      throw new EpubFileError('network');
    } finally {
      signal.removeEventListener('abort', stop);
    }
  }

  private async readKept(url: string): Promise<ArrayBuffer | null> {
    try {
      const response = await (await caches.open(CURRENT_BOOK_CACHE)).match(url);
      const data = await response?.arrayBuffer();
      return data && isZip(data) ? data : null;
    } catch {
      return null;
    }
  }

  /** Sans garantie : le navigateur peut refuser (navigation privée, disque plein) ou effacer. */
  private async keep(url: string, data: ArrayBuffer): Promise<void> {
    try {
      const cache = await caches.open(CURRENT_BOOK_CACHE);
      for (const request of await cache.keys()) await cache.delete(request);
      await cache.put(
        url,
        new Response(data, { headers: { 'content-type': 'application/epub+zip' } }),
      );
    } catch {
      // La lecture continue sans copie locale.
    }
  }
}

/**
 * Un EPUB est une archive ZIP : il commence par « PK ». Ce contrôle est indispensable, car une
 * adresse inconnue renvoie en ligne la page de l'application avec un statut 200.
 */
function isZip(data: ArrayBuffer): boolean {
  const start = new Uint8Array(data, 0, Math.min(2, data.byteLength));
  return start[0] === 0x50 && start[1] === 0x4b;
}
