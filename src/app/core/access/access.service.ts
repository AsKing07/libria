import { Injectable, computed, inject } from '@angular/core';
import { CurrentUserStore } from './current-user.store';
import { canAccess, levelOf, remainingToday, type Feature, type Level } from './access.rules';

/** Seule porte d'entrée pour savoir ce que l'utilisateur a le droit de faire. */
@Injectable({ providedIn: 'root' })
export class AccessService {
  private readonly user = inject(CurrentUserStore);

  readonly level = computed<Level>(() => levelOf(this.user.profile()));

  can(feature: Feature): boolean {
    return canAccess(this.level(), feature);
  }

  remainingToday(feature: Feature, usedToday: number): number {
    return remainingToday(this.level(), feature, usedToday);
  }
}
