import { ChangeDetectionStrategy, Component, ElementRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
  type AbstractControl,
  type ValidatorFn,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import type { SignUpFailure } from '../../core/auth/auth.errors';
import { AuthService } from '../../core/auth/auth.service';
import { LanguageService } from '../../core/i18n/language.service';
import { OnlineService } from '../../core/network/online.service';
import { Button, Field, Icon, PageHeader } from '../../shared/ui';
import { passwordsMatch } from './passwords-match';

/** E-mail avec un domaine pointé (Validators.email seul accepte « a@b »). */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const PASSWORD_MIN_LENGTH = 8;
/** required est une méthode statique : on l'enveloppe pour la passer sans perdre son contexte. */
const required: ValidatorFn = (control) => Validators.required(control);

/** LIB-14 · Inscription par e-mail et mot de passe. Le profil (rôle « user ») est créé en base par un trigger. */
@Component({
  selector: 'lib-signup-page',
  imports: [ReactiveFormsModule, RouterLink, TranslocoPipe, Button, Field, Icon, PageHeader],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (sentTo(); as email) {
      <section class="card done" aria-live="polite">
        <lib-icon name="check" [size]="28" />
        <h1>{{ 'auth.signup.checkEmailTitle' | transloco }}</h1>
        <p>{{ 'auth.signup.checkEmailText' | transloco: { email } }}</p>
      </section>
    } @else {
      <lib-page-header
        [title]="'auth.signup.title' | transloco"
        [subtitle]="'auth.signup.subtitle' | transloco"
        [back]="['/']"
        [backLabel]="'common.back' | transloco"
      />

      @let emailErr = emailError();
      @let passwordErr = passwordError();
      @let confirmErr = confirmError();
      <form class="card" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        @if (failure(); as reason) {
          @if (reason !== 'email-taken') {
            <p class="alert" role="alert">{{ 'auth.errors.' + reason | transloco }}</p>
          }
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
          [hint]="'auth.passwordHint' | transloco: { min }"
          [error]="passwordErr ? (passwordErr | transloco: { min }) : null"
        >
          <input
            id="password"
            [type]="showPassword() ? 'text' : 'password'"
            formControlName="password"
            autocomplete="new-password"
            aria-describedby="password-msg"
            [attr.aria-invalid]="!!passwordErr"
          />
        </lib-field>

        <lib-field
          [label]="'auth.confirm' | transloco"
          inputId="confirm"
          [error]="confirmErr ? (confirmErr | transloco) : null"
        >
          <input
            id="confirm"
            [type]="showPassword() ? 'text' : 'password'"
            formControlName="confirm"
            autocomplete="new-password"
            aria-describedby="confirm-msg"
            [attr.aria-invalid]="!!confirmErr"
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
          {{ 'auth.signup.submit' | transloco }}
        </button>
        @if (!online.online()) {
          <p class="note">{{ 'auth.offline' | transloco }}</p>
        }
      </form>
      <p class="switch">
        {{ 'auth.signup.haveAccount' | transloco }}
        <a routerLink="/connexion">{{ 'auth.login.cta' | transloco }}</a>
      </p>
    }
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
    .done {
      justify-items: center;
      text-align: center;
      color: var(--success);
    }
    .done h1 {
      margin: 0;
      color: var(--ink);
      font-size: var(--text-xl);
    }
    .done p {
      margin: 0;
      color: var(--ink-soft);
    }
  `,
})
export default class SignupPage {
  private readonly auth = inject(AuthService);
  private readonly language = inject(LanguageService);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly online = inject(OnlineService);

  protected readonly min = PASSWORD_MIN_LENGTH;
  protected readonly form = inject(NonNullableFormBuilder).group(
    {
      email: ['', [required, Validators.pattern(EMAIL_PATTERN)]],
      password: ['', [required, Validators.minLength(PASSWORD_MIN_LENGTH)]],
      confirm: ['', required],
    },
    { validators: passwordsMatch('password', 'confirm') },
  );

  protected readonly submitted = signal(false);
  protected readonly pending = signal(false);
  protected readonly failure = signal<SignUpFailure | null>(null);
  protected readonly showPassword = signal(false);
  /** E-mail auquel la confirmation a été envoyée (projet Supabase avec confirmation obligatoire). */
  protected readonly sentTo = signal<string | null>(null);

  constructor() {
    // Dès que l'utilisateur corrige sa saisie, l'erreur renvoyée par le serveur disparaît.
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.failure.set(null));
  }

  /** Les erreurs s'affichent après avoir quitté le champ ou tenté d'envoyer : pas de rouge pendant la saisie. */
  private shown(control: AbstractControl): boolean {
    return control.invalid && (control.touched || this.submitted());
  }

  protected emailError(): string | null {
    const c = this.form.controls.email;
    if (this.failure() === 'email-taken') return 'auth.errors.email-taken-field';
    if (!this.shown(c)) return null;
    return c.hasError('required') ? 'auth.emailRequired' : 'auth.emailInvalid';
  }

  protected passwordError(): string | null {
    const c = this.form.controls.password;
    return this.shown(c) ? 'auth.passwordTooShort' : null;
  }

  protected confirmError(): string | null {
    const c = this.form.controls.confirm;
    const mismatch = this.form.hasError('passwordsMismatch') && (c.touched || this.submitted());
    if (mismatch) return 'auth.confirmMismatch';
    return this.shown(c) ? 'auth.confirmRequired' : null;
  }

  /** Accessibilité : le curseur va sur le premier champ à corriger. */
  private focusFirstError(): void {
    const first = (['email', 'password', 'confirm'] as const).find((name) =>
      name === 'confirm' ? this.confirmError() !== null : this.form.controls[name].invalid,
    );
    if (first) this.host.nativeElement.querySelector<HTMLInputElement>('#' + first)?.focus();
  }

  protected async submit(): Promise<void> {
    this.submitted.set(true);
    this.failure.set(null);
    if (this.pending()) return;
    if (this.form.invalid) {
      this.focusFirstError();
      return;
    }

    this.pending.set(true);
    const { email, password } = this.form.getRawValue();
    const result = await this.auth.signUp(email.trim(), password, this.language.locale());
    this.pending.set(false);

    if (result.status === 'signed-in') await this.router.navigateByUrl('/');
    else if (result.status === 'confirm-email') this.sentTo.set(email.trim());
    else this.failure.set(result.reason);
  }
}
