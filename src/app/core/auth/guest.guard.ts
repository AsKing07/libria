import { inject } from '@angular/core';
import { Router, type CanMatchFn } from '@angular/router';
import { CurrentUserStore } from '../access/current-user.store';
import { AuthService } from './auth.service';

/** Pages réservées aux visiteurs (inscription, connexion) : un utilisateur connecté repart à l'accueil. */
export const guestGuard: CanMatchFn = async () => {
  const user = inject(CurrentUserStore);
  const router = inject(Router);
  await inject(AuthService).restored;
  return user.isLoggedIn() ? router.parseUrl('/') : true;
};
