import { isDevMode } from '@angular/core';
import type { Routes } from '@angular/router';
import { guestGuard } from './core/auth/guest.guard';

const aVenir = () => import('./features/a-venir/a-venir-page');

/**
 * Une route par fonctionnalité, chargée à la demande (loadComponent).
 * Les routes réservées passent par featureGuard (core/access/feature.guard.ts).
 * Les espaces pas encore livrés pointent vers la page « à venir » : remplacez-la par votre page.
 */
export const routes: Routes = [
  { path: '', loadComponent: () => import('./features/catalogue/catalogue-page') },
  { path: 'inscription', canMatch: [guestGuard], loadComponent: () => import('./features/auth/signup-page') },
  { path: 'decouvrir', loadComponent: aVenir, data: { title: 'nav.discover', icon: 'compass' } },
  { path: 'bibliotheque', loadComponent: aVenir, data: { title: 'nav.library', icon: 'library' } },
  { path: 'groupes', loadComponent: aVenir, data: { title: 'nav.groups', icon: 'users' } },
  { path: 'profil', loadComponent: aVenir, data: { title: 'nav.profile', icon: 'user' } },
  // Catalogue des composants partagés, pour l'équipe : disponible en développement seulement.
  ...(isDevMode() ? [{ path: 'design', loadComponent: () => import('./features/design/design-page') }] : []),
  { path: '**', redirectTo: '' },
];
