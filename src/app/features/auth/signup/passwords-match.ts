import type { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/** Validateur de groupe : le champ `confirm` doit être identique au champ `password`. */
export const passwordsMatch =
  (password: string, confirm: string): ValidatorFn =>
  (group: AbstractControl): ValidationErrors | null => {
    const a: unknown = group.get(password)?.value;
    const b: unknown = group.get(confirm)?.value;
    return b === '' || a === b ? null : { passwordsMismatch: true };
  };
