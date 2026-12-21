import { Component, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService } from '../../../core/services/auth.service';

type RegisterStep = 'form' | 'verify';

@Component({
  selector: 'app-login',
  standalone: false,
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.scss']
})
export class LoginComponent implements OnDestroy {
  readonly codeExpirySeconds = 10 * 60;

  identificador = '';
  password = '';
  username = '';
  email = '';
  registrationPassword = '';
  verificationCode = '';
  isRegistering = false;
  registerStep: RegisterStep = 'form';
  showPassword = false;
  loading = false;
  errorMessage = '';
  successMessage = '';
  codeRemainingSeconds = 0;

  private codeTimer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly authService: AuthService,
    private readonly router: Router,
    private readonly route: ActivatedRoute
  ) { }

  ngOnDestroy(): void {
    this.clearCodeTimer();
  }

  get codeExpired(): boolean {
    return this.registerStep === 'verify' && this.codeRemainingSeconds <= 0;
  }

  get codeTimeLabel(): string {
    const total = Math.max(0, this.codeRemainingSeconds);
    const minutes = Math.floor(total / 60);
    const seconds = total % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  }

  submit(): void {
    if (this.loading) return;

    if (this.isRegistering) {
      if (this.registerStep === 'form') {
        this.startRegistration();
      } else {
        this.completeRegistration();
      }
      return;
    }

    if (!this.identificador.trim() || !this.password) return;

    this.loading = true;
    this.errorMessage = '';
    this.successMessage = '';
    this.authService.login({
      identificador: this.identificador.trim(),
      password: this.password
    }).subscribe({
      next: () => this.navigateAfterLogin(),
      error: (error: HttpErrorResponse) => {
        this.loading = false;
        this.errorMessage = this.getErrorMessage(
          error,
          'No fue posible iniciar sesión. Verifica que el servidor esté disponible.'
        );
      }
    });
  }

  toggleMode(): void {
    if (this.loading) return;

    this.isRegistering = !this.isRegistering;
    this.registerStep = 'form';
    this.showPassword = false;
    this.errorMessage = '';
    this.successMessage = '';
    this.verificationCode = '';
    this.clearCodeTimer();
    this.codeRemainingSeconds = 0;
  }

  togglePasswordVisibility(): void {
    this.showPassword = !this.showPassword;
  }

  goBackToRegisterForm(): void {
    if (this.loading) return;
    this.registerStep = 'form';
    this.verificationCode = '';
    this.errorMessage = '';
    this.successMessage = '';
    this.clearCodeTimer();
    this.codeRemainingSeconds = 0;
  }

  resendVerificationCode(): void {
    if (this.loading) return;
    const email = this.email.trim();
    if (!email) {
      this.errorMessage = 'Debe ingresar un correo electrónico.';
      return;
    }

    this.loading = true;
    this.errorMessage = '';
    this.successMessage = '';

    this.authService.sendVerificationCode(email).subscribe({
      next: () => {
        this.loading = false;
        this.verificationCode = '';
        this.startCodeTimer();
        this.successMessage = 'Te enviamos un nuevo código de verificación a tu correo.';
      },
      error: (error: HttpErrorResponse) => {
        this.loading = false;
        this.errorMessage = this.getErrorMessage(error, 'No fue posible enviar el código. Intenta reenviar.');
      }
    });
  }

  private startRegistration(): void {
    const username = this.username.trim();
    const email = this.email.trim();

    if (!username || !email || this.registrationPassword.length < 6) {
      this.errorMessage = 'Completa todos los campos. La contraseña debe tener mínimo 6 caracteres.';
      return;
    }

    this.loading = true;
    this.errorMessage = '';
    this.successMessage = '';

    this.authService.sendVerificationCode(email).subscribe({
      next: () => {
        this.loading = false;
        this.registerStep = 'verify';
        this.verificationCode = '';
        this.startCodeTimer();
        this.successMessage = `Te enviamos un código de verificación a ${email}.`;
      },
      error: (error: HttpErrorResponse) => {
        this.loading = false;
        this.errorMessage = this.getErrorMessage(
          error,
          'No fue posible enviar el código de verificación. Inténtalo de nuevo.'
        );
      }
    });
  }

  private completeRegistration(): void {
    const username = this.username.trim();
    const email = this.email.trim();
    const code = this.verificationCode.trim();

    if (this.codeExpired) {
      this.errorMessage = 'El código expiró. Solicita un nuevo código para continuar.';
      return;
    }

    if (!code) {
      this.errorMessage = 'Ingresa el código de verificación que llegó a tu correo.';
      return;
    }

    if (!username || !email || this.registrationPassword.length < 6) {
      this.errorMessage = 'Faltan datos del registro. Vuelve al paso anterior y revísalos.';
      this.registerStep = 'form';
      return;
    }

    this.loading = true;
    this.errorMessage = '';
    this.successMessage = '';

    this.authService.verifyCode(email, code).subscribe({
      next: () => {
        this.clearCodeTimer();
        this.authService.register({
          username,
          email,
          password: this.registrationPassword
        }).subscribe({
          next: () => {
            this.authService.login({
              identificador: username,
              password: this.registrationPassword
            }).subscribe({
              next: () => this.navigateAfterLogin(),
              error: () => {
                this.loading = false;
                this.isRegistering = false;
                this.registerStep = 'form';
                this.identificador = username;
                this.password = '';
                this.registrationPassword = '';
                this.verificationCode = '';
                this.successMessage = 'La cuenta se creó correctamente. Inicia sesión con tu usuario y contraseña.';
              }
            });
          },
          error: (error: HttpErrorResponse) => {
            this.loading = false;
            this.errorMessage = this.getErrorMessage(
              error,
              'No fue posible crear la cuenta. Verifica los datos e inténtalo de nuevo.'
            );
          }
        });
      },
      error: (error: HttpErrorResponse) => {
        this.loading = false;
        const msg = this.getErrorMessage(error, 'El código es inválido o ha expirado.');
        this.errorMessage = `${msg} Puedes reenviar el código e intentarlo de nuevo.`;
      }
    });
  }

  private startCodeTimer(): void {
    this.clearCodeTimer();
    this.codeRemainingSeconds = this.codeExpirySeconds;
    this.codeTimer = setInterval(() => {
      this.codeRemainingSeconds -= 1;
      if (this.codeRemainingSeconds <= 0) {
        this.codeRemainingSeconds = 0;
        this.clearCodeTimer();
        this.verificationCode = '';
        this.errorMessage = 'El tiempo para usar este código terminó. Solicita un nuevo código.';
        this.successMessage = '';
      }
    }, 1000);
  }

  private clearCodeTimer(): void {
    if (this.codeTimer) {
      clearInterval(this.codeTimer);
      this.codeTimer = null;
    }
  }

  private navigateAfterLogin(): void {
    const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
    void this.router.navigateByUrl(returnUrl?.startsWith('/') ? returnUrl : '/dashboard');
  }

  private getErrorMessage(error: HttpErrorResponse, fallback: string): string {
    if (error.status === 401) return 'Usuario o contraseña incorrectos.';
    if (error.status === 403) return 'No tienes permiso para acceder a esta aplicación.';
    if (error.status === 0) return 'No se pudo conectar con el servidor. Inténtalo más tarde.';

    const body: unknown = error.error;
    if (body && typeof body === 'object') {
      if ('mensaje' in body && typeof body.mensaje === 'string') {
        return body.mensaje;
      }

      const validationMessage = Object.values(body)
        .find((message): message is string => typeof message === 'string');
      if (validationMessage) return validationMessage;
    }

    return fallback;
  }
}
