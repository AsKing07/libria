import { inject } from '@angular/core';
import { Router, type CanMatchFn } from '@angular/router';
import { CurrentUserStore } from '../access/current-user.store';

/** Pages réservées aux visiteurs (inscription, connexion) : un utilisateur connecté repart à l'accueil. */
export const guestGuard: CanMatchFn = () =>
  inject(CurrentUserStore).isLoggedIn() ? inject(Router).parseUrl('/') : true;
