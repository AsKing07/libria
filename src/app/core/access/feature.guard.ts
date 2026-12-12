import { inject } from '@angular/core';
import { Router, type CanMatchFn } from '@angular/router';
import { AccessService } from './access.service';
import type { Feature } from './access.rules';

/**
 * Garde de route : { path: 'bibliotheque', canMatch: [featureGuard('library')], loadComponent: … }
 * Redirige vers la connexion (visiteur) ou vers les offres (niveau insuffisant).
 */
export const featureGuard =
  (feature: Feature): CanMatchFn =>
  () => {
    const access = inject(AccessService);
    if (access.can(feature)) return true;
    const router = inject(Router);
    return router.parseUrl(access.level() === 'visitor' ? '/connexion' : '/offres');
  };
