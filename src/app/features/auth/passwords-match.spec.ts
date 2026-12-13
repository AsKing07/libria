import { FormControl, FormGroup } from '@angular/forms';
import { describe, expect, it } from 'vitest';
import { passwordsMatch } from './passwords-match';

const form = (password: string, confirm: string) =>
  new FormGroup(
    { password: new FormControl(password), confirm: new FormControl(confirm) },
    { validators: passwordsMatch('password', 'confirm') },
  );

describe('confirmation du mot de passe', () => {
  it('est valide quand les deux mots de passe sont identiques', () => {
    expect(form('motdepasse1', 'motdepasse1').hasError('passwordsMismatch')).toBe(false);
  });

  it('signale deux mots de passe différents', () => {
    expect(form('motdepasse1', 'motdepasse2').hasError('passwordsMismatch')).toBe(true);
  });

  it('ne signale rien tant que la confirmation est vide', () => {
    expect(form('motdepasse1', '').hasError('passwordsMismatch')).toBe(false);
  });
});
