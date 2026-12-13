import { inject } from '@angular/core';
import { Router, type CanMatchFn } from '@angular/router';
import { toLogin } from '../auth/auth.guard';
import { AuthService } from '../auth/auth.service';
import { AccessService } from './access.service';
import type { Feature } from './access.rules';

/**
 * Garde de route : { path: 'bibliotheque', canMatch: [featureGuard('library')], loadComponent: … }
 * Redirige vers la connexion (visiteur) ou vers les offres (niveau insuffisant).
 */
export const featureGuard =
  (feature: Feature): CanMatchFn =>
  async (_route, segments) => {
    const access = inject(AccessService);
    const router = inject(Router);
    await inject(AuthService).restored;
    if (access.can(feature)) return true;
    return access.level() === 'visitor' ? toLogin(router, segments) : router.parseUrl('/offres');
  };
