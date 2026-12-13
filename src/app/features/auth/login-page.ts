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
import { safeReturnUrl, type SignInFailure } from '../../core/auth/auth.errors';
import { AuthService } from '../../core/auth/auth.service';
import { OnlineService } from '../../core/network/online.service';
import { Button, Field, PageHeader } from '../../shared/ui';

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
  template: `
    <lib-page-header
      [title]="'auth.login.title' | transloco"
      [subtitle]="(retour() ? 'auth.login.subtitleRequired' : 'auth.login.subtitle') | transloco"
      [back]="['/']"
      [backLabel]="'common.back' | transloco"
    />

    @let emailErr = emailError();
    @let passwordErr = passwordError();
    <form class="card" [formGroup]="form" (ngSubmit)="submit()" novalidate>
      @if (failure(); as reason) {
        <p class="alert" role="alert">{{ 'auth.errors.' + reason | transloco }}</p>
      }

      <lib-field
        [label]="'auth.email' | transloco"
        inputId="email"
        [error]="emailErr ? (emailErr | transloco) : null"
      >
        <input
          id="email"
          type="email"
          formControlName="email"
          autocomplete="email"
          inputmode="email"
          aria-describedby="email-msg"
          [attr.aria-invalid]="!!emailErr"
        />
      </lib-field>

      <lib-field
        [label]="'auth.password' | transloco"
        inputId="password"
        [error]="passwordErr ? (passwordErr | transloco) : null"
      >
        <input
          id="password"
          [type]="showPassword() ? 'text' : 'password'"
          formControlName="password"
          autocomplete="current-password"
          aria-describedby="password-msg"
          [attr.aria-invalid]="!!passwordErr"
        />
      </lib-field>

      <label class="toggle">
        <input
          type="checkbox"
          [checked]="showPassword()"
          (change)="showPassword.set(!showPassword())"
        />
        {{ 'auth.showPassword' | transloco }}
      </label>

      <button
        libButton
        type="submit"
        [block]="true"
        [loading]="pending()"
        [disabled]="!online.online()"
      >
        {{ 'auth.login.submit' | transloco }}
      </button>
      @if (!online.online()) {
        <p class="note">{{ 'auth.offlineLogin' | transloco }}</p>
      }
    </form>

    <p class="switch">
      {{ 'auth.login.noAccount' | transloco }}
      <a routerLink="/inscription">{{ 'auth.signup.cta' | transloco }}</a>
    </p>
  `,
  styles: `
    :host {
      display: block;
      max-width: var(--content-form);
      margin-inline: auto;
    }
    .card {
      display: grid;
      gap: var(--space-5);
      padding: var(--space-6) var(--space-5);
      background: var(--surface);
      border-radius: var(--radius-lg);
    }
    .alert {
      margin: 0;
      padding: var(--space-3) var(--space-4);
      border-radius: var(--radius-md);
      background: var(--danger-soft);
      color: var(--danger);
      font-size: var(--text-sm);
      font-weight: 600;
    }
    .toggle {
      display: flex;
      align-items: center;
      gap: var(--space-3);
      min-height: var(--tap);
      font-size: var(--text-sm);
      cursor: pointer;
    }
    .toggle input {
      width: 1.25rem;
      height: 1.25rem;
      accent-color: var(--action);
    }
    .note {
      margin: 0;
      color: var(--ink-soft);
      font-size: var(--text-sm);
      text-align: center;
    }
    .switch {
      margin: var(--space-5) 0 0;
      color: var(--ink-soft);
      font-size: var(--text-sm);
      text-align: center;
    }
    .switch a {
      display: inline-flex;
      align-items: center;
      min-height: var(--tap);
      padding-inline: var(--space-2);
      color: var(--action);
      font-weight: 700;
    }
  `,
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
