import { inject } from '@angular/core';
import { Router, type CanMatchFn, type UrlSegment, type UrlTree } from '@angular/router';
import { CurrentUserStore } from '../access/current-user.store';
import { AuthService } from './auth.service';

/** Renvoie vers /connexion en retenant la page demandée (?retour=…) pour y revenir après connexion. */
export function toLogin(router: Router, segments: readonly UrlSegment[]): UrlTree {
  const wanted = '/' + segments.map((s) => s.path).join('/');
  return router.createUrlTree(['/connexion'], {
    queryParams: wanted === '/' ? {} : { retour: wanted },
  });
}

/** Route privée : réservée aux utilisateurs connectés, quel que soit leur niveau. */
export const authGuard: CanMatchFn = async (_route, segments) => {
  const user = inject(CurrentUserStore);
  const router = inject(Router);
  await inject(AuthService).restored;
  return user.isLoggedIn() ? true : toLogin(router, segments);
};
