import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
  type ValidatorFn,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { safeReturnUrl, type SignInFailure } from '../../../core/auth/auth.errors';
import { AuthService } from '../../../core/auth/auth.service';
import { OnlineService } from '../../../core/network/online.service';
import { Button, Field, PageHeader } from '../../../shared/ui';

/** Validators.required est une méthode statique : on l'enveloppe pour la passer sans perdre son contexte. */
const required: ValidatorFn = (control) => Validators.required(control);

/**
 * LIB-15 · Connexion par e-mail et mot de passe.
 * ?retour=/bibliotheque : page où revenir après connexion (posé par les gardes de route).
 */
@Component({
  selector: 'lib-login-page',
  imports: [ReactiveFormsModule, RouterLink, TranslocoPipe, Button, Field, PageHeader],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './login-page.html',
  styleUrl: './login-page.scss',
})
export default class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly online = inject(OnlineService);

  /** Paramètre ?retour=… lu par withComponentInputBinding. */
  readonly retour = input<string>();

  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', required],
    password: ['', required],
  });

  protected readonly submitted = signal(false);
  protected readonly pending = signal(false);
  protected readonly failure = signal<SignInFailure | null>(null);
  protected readonly showPassword = signal(false);

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.failure.set(null));
  }

  protected emailError(): string | null {
    const c = this.form.controls.email;
    return c.invalid && (c.touched || this.submitted()) ? 'auth.emailRequired' : null;
  }

  protected passwordError(): string | null {
    const c = this.form.controls.password;
    return c.invalid && (c.touched || this.submitted()) ? 'auth.passwordRequired' : null;
  }

  protected async submit(): Promise<void> {
    this.submitted.set(true);
    this.failure.set(null);
    if (this.pending()) return;
    if (this.form.invalid) {
      const first = this.form.controls.email.invalid ? 'email' : 'password';
      this.host.nativeElement.querySelector<HTMLInputElement>('#' + first)?.focus();
      return;
    }

    this.pending.set(true);
    const { email, password } = this.form.getRawValue();
    const result = await this.auth.signIn(email.trim(), password);
    this.pending.set(false);

    if (result.status === 'signed-in') {
      await this.router.navigateByUrl(safeReturnUrl(this.retour()));
    } else {
      this.failure.set(result.reason);
      this.submitted.set(false);
      // On garde l'e-mail, on vide le mot de passe et on y remet le curseur.
      this.form.controls.password.reset('', { emitEvent: false });
      this.host.nativeElement.querySelector<HTMLInputElement>('#password')?.focus();
    }
  }
}
