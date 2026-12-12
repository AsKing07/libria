import type { Routes } from '@angular/router';

/**
 * Une route par fonctionnalité, chargée à la demande (loadComponent).
 * Les routes réservées passent par featureGuard (core/access/feature.guard.ts).
 */
export const routes: Routes = [
  { path: '', loadComponent: () => import('./features/catalogue/catalogue-page') },
  { path: '**', redirectTo: '' },
];
