import { DestroyRef, Injectable, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationStart, Router } from '@angular/router';
import { SwUpdate } from '@angular/service-worker';
import { filter } from 'rxjs';

/**
 * Nouvelle version de Libria et service worker.
 *
 * Sans ce service, un onglet ouvert reste sur la version mise en cache par le service worker
 * (code et traductions public/i18n) jusqu'à un rechargement manuel : après un déploiement,
 * on pouvait voir des clés brutes (« catalogue.genres.fantasy ») en changeant de langue.
 * Quand une nouvelle version est prête, on la charge à la navigation suivante (rechargement
 * complet vers la page demandée), pour ne jamais interrompre une saisie en cours.
 */
@Injectable({ providedIn: 'root' })
export class AppUpdateService {
  private readonly updates = inject(SwUpdate);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private updateReady = false;

  init(): void {
    if (!this.updates.isEnabled) return;

    this.updates.versionUpdates
      .pipe(
        filter((event) => event.type === 'VERSION_READY'),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => (this.updateReady = true));

    // Cache du service worker incohérent : seul un rechargement remet l'application d'aplomb.
    this.updates.unrecoverable
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => location.reload());

    this.router.events
      .pipe(
        filter((event): event is NavigationStart => event instanceof NavigationStart),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((event) => {
        if (this.updateReady) location.assign(event.url);
      });

    // Vérifie aussi au retour sur l'onglet (l'application reste souvent ouverte longtemps).
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible')
        void this.updates.checkForUpdate().catch(() => false);
    });
  }
}
