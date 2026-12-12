import { DestroyRef, Injectable, inject, signal } from '@angular/core';

/** État du réseau en signal : sert au bandeau hors connexion et à la synchronisation. */
@Injectable({ providedIn: 'root' })
export class OnlineService {
  private readonly _online = signal(typeof navigator === 'undefined' ? true : navigator.onLine);
  readonly online = this._online.asReadonly();

  constructor() {
    if (typeof window === 'undefined') return;
    const up = (): void => this._online.set(true);
    const down = (): void => this._online.set(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    inject(DestroyRef).onDestroy(() => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    });
  }
}
