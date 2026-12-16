import { isDevMode } from '@angular/core';
import type { Routes } from '@angular/router';
import { featureGuard } from './core/access/feature.guard';
import { authGuard } from './core/auth/auth.guard';
import { guestGuard } from './core/auth/guest.guard';

const aVenir = () => import('./features/a-venir/a-venir-page');

/**
 * Une route par fonctionnalité, chargée à la demande (loadComponent).
 * Les routes réservées passent par featureGuard (core/access/feature.guard.ts).
 * Les espaces pas encore livrés pointent vers la page « à venir » : remplacez-la par votre page.
 */
export const routes: Routes = [
  { path: '', loadComponent: () => import('./features/catalogue/catalogue-page') },
  {
    path: 'livre/:source/:sourceId',
    loadComponent: aVenir,
    data: { title: 'catalogue.bookDetails', icon: 'book-open' },
  },
  { path: 'inscription', canMatch: [guestGuard], loadComponent: () => import('./features/auth/signup/signup-page') },
  { path: 'connexion', canMatch: [guestGuard], loadComponent: () => import('./features/auth/login/login-page') },
  { path: 'decouvrir', canMatch: [featureGuard('match')], loadComponent: aVenir, data: { title: 'nav.discover', icon: 'compass' } },
  { path: 'bibliotheque', canMatch: [featureGuard('library')], loadComponent: aVenir, data: { title: 'nav.library', icon: 'library' } },
  { path: 'groupes', canMatch: [featureGuard('groupsJoin')], loadComponent: aVenir, data: { title: 'nav.groups', icon: 'users' } },
  { path: 'profil', canMatch: [authGuard], loadComponent: aVenir, data: { title: 'nav.profile', icon: 'user' } },
  // Catalogue des composants partagés, pour l'équipe : disponible en développement seulement.
  ...(isDevMode() ? [{ path: 'design', loadComponent: () => import('./features/design/design-page') }] : []),
  { path: '**', redirectTo: '' },
];
