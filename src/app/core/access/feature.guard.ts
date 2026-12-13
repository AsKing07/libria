import { inject } from '@angular/core';
import { Router, type CanMatchFn } from '@angular/router';
import { toLogin } from '../auth/auth.guard';
import { AccessService } from './access.service';
import type { Feature } from './access.rules';

/**
 * Garde de route : { path: 'bibliotheque', canMatch: [featureGuard('library')], loadComponent: … }
 * Redirige vers la connexion (visiteur) ou vers les offres (niveau insuffisant).
 */
export const featureGuard =
  (feature: Feature): CanMatchFn =>
  (_route, segments) => {
    const access = inject(AccessService);
    if (access.can(feature)) return true;
    const router = inject(Router);
    return access.level() === 'visitor' ? toLogin(router, segments) : router.parseUrl('/offres');
  };
