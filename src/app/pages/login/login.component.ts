// ============================================================
// LOGIN COMPONENT - Flujo completo de autenticacion con Azure
//
// FLUJO:
//  1. Usuario llega a /login (ruta publica)
//  2. Si ya tiene JWT valido en cache -> redirige al dashboard
//  3. Presiona "Iniciar sesion" -> loginRedirect() hacia Azure
//  4. Azure autentica y redirige de vuelta con el codigo OAuth2
//  5. AppComponent.handleRedirectObservable() procesa el codigo
//  6. AuthService actualiza el estado (isAuthenticated$ = true)
//  7. MsalGuard permite el acceso al /dashboard
// ============================================================
import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { AuthService } from '../../auth/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="login-page">
      <!-- Panel izquierdo: branding -->
      <div class="login-brand">
        <div class="brand-content">
          <div class="brand-logo">📦</div>
          <h1 class="brand-name">Pedidos360</h1>
          <p class="brand-tagline">Sistema Cloud Native de Gestion de Pedidos</p>
          <div class="brand-features">
            <div class="feature">
              <span class="feature-icon">🔐</span>
              <span>Autenticacion con Azure Entra ID</span>
            </div>
            <div class="feature">
              <span class="feature-icon">🛡️</span>
              <span>Tokens JWT con roles y scopes</span>
            </div>
            <div class="feature">
              <span class="feature-icon">☁️</span>
              <span>Backend protegido por AWS API Gateway</span>
            </div>
            <div class="feature">
              <span class="feature-icon">🗄️</span>
              <span>Persistencia en Oracle Database</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Panel derecho: formulario -->
      <div class="login-form-panel">
        <div class="login-card">

          <!-- Cabecera -->
          <div class="card-header">
            <span class="card-icon">🔑</span>
            <h2>Iniciar Sesion</h2>
            <p class="card-subtitle">
              Usa tu cuenta corporativa de Microsoft
            </p>
          </div>

          <!-- Alerta de error -->
          <div class="alert alert-error" *ngIf="errorMessage">
            <span class="alert-icon">⚠️</span>
            <div class="alert-body">
              <strong>Error de autenticacion</strong>
              <p>{{ errorMessage }}</p>
            </div>
            <button class="alert-close" (click)="clearError()">✕</button>
          </div>

          <!-- Indicador de carga -->
          <div class="loading-indicator" *ngIf="isLoading">
            <div class="loading-dots">
              <span></span><span></span><span></span>
            </div>
            <p class="loading-text">Redirigiendo a Azure Entra ID...</p>
          </div>

          <!-- Boton principal cuando no esta cargando -->
          <div *ngIf="!isLoading">
            <button
              class="btn-microsoft"
              (click)="loginWithAzure()"
              [disabled]="isLoading"
            >
              <!-- Logo de Microsoft -->
              <svg class="ms-logo" viewBox="0 0 23 23" xmlns="http://www.w3.org/2000/svg">
                <rect x="1" y="1" width="10" height="10" fill="#f25022"/>
                <rect x="12" y="1" width="10" height="10" fill="#7fba00"/>
                <rect x="1" y="12" width="10" height="10" fill="#00a4ef"/>
                <rect x="12" y="12" width="10" height="10" fill="#ffb900"/>
              </svg>
              Continuar con Microsoft
            </button>

            <div class="divider">
              <span>Flujo OAuth 2.0 + OIDC</span>
            </div>

            <!-- Explicacion del flujo JWT -->
            <div class="flow-info">
              <p class="flow-title">¿Que ocurre al iniciar sesion?</p>
              <ol class="flow-steps">
                <li>
                  <span class="step-num">1</span>
                  Azure Entra ID autentica tus credenciales corporativas
                </li>
                <li>
                  <span class="step-num">2</span>
                  Se emite un <strong>JWT firmado</strong> con tus roles y permisos
                </li>
                <li>
                  <span class="step-num">3</span>
                  El token se adjunta automaticamente a cada peticion al API
                </li>
                <li>
                  <span class="step-num">4</span>
                  El BFF valida la firma del JWT antes de responder
                </li>
              </ol>
            </div>
          </div>

          <!-- Footer -->
          <div class="card-footer">
            <p>
              Acceso gestionado por
              <strong>Azure Entra ID</strong> (anteriormente Azure AD)
            </p>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    /* ---- Layout de dos paneles ---- */
    .login-page {
      display: flex;
      min-height: 100vh;
    }

    /* ---- Panel izquierdo ---- */
    .login-brand {
      flex: 1;
      background: linear-gradient(145deg, #0f0c29, #302b63, #24243e);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 48px;
    }
    @media (max-width: 768px) { .login-brand { display: none; } }

    .brand-content { max-width: 420px; color: white; }
    .brand-logo { font-size: 4rem; margin-bottom: 12px; }
    .brand-name { font-size: 2.8rem; font-weight: 800; margin: 0 0 8px; letter-spacing: -0.02em; }
    .brand-tagline { font-size: 1rem; opacity: 0.7; margin: 0 0 40px; line-height: 1.6; }

    .brand-features { display: flex; flex-direction: column; gap: 16px; }
    .feature {
      display: flex;
      align-items: center;
      gap: 14px;
      background: rgba(255,255,255,0.07);
      padding: 14px 18px;
      border-radius: 10px;
      border: 1px solid rgba(255,255,255,0.1);
      font-size: 0.9rem;
      backdrop-filter: blur(4px);
    }
    .feature-icon { font-size: 1.2rem; }

    /* ---- Panel derecho ---- */
    .login-form-panel {
      width: 480px;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 40px 32px;
      background: #f8fafc;
    }
    @media (max-width: 768px) {
      .login-form-panel { width: 100%; }
    }

    .login-card {
      width: 100%;
      max-width: 380px;
    }

    /* ---- Cabecera ---- */
    .card-header { text-align: center; margin-bottom: 28px; }
    .card-icon { font-size: 2.5rem; display: block; margin-bottom: 10px; }
    .card-header h2 { margin: 0; color: #0f172a; font-size: 1.8rem; font-weight: 700; }
    .card-subtitle { color: #64748b; margin: 6px 0 0; font-size: 0.9rem; }

    /* ---- Alertas ---- */
    .alert {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: 12px 14px;
      border-radius: 8px;
      margin-bottom: 20px;
      font-size: 0.875rem;
    }
    .alert-error {
      background: #fef2f2;
      border: 1px solid #fecaca;
      color: #991b1b;
    }
    .alert-icon { font-size: 1.1rem; flex-shrink: 0; }
    .alert-body { flex: 1; }
    .alert-body strong { display: block; font-weight: 600; }
    .alert-body p { margin: 2px 0 0; opacity: 0.85; }
    .alert-close {
      background: none;
      border: none;
      cursor: pointer;
      color: inherit;
      font-size: 0.85rem;
      opacity: 0.6;
      padding: 0;
    }
    .alert-close:hover { opacity: 1; }

    /* ---- Loading ---- */
    .loading-indicator {
      text-align: center;
      padding: 24px 0;
    }
    .loading-dots { display: flex; justify-content: center; gap: 6px; margin-bottom: 14px; }
    .loading-dots span {
      width: 10px; height: 10px;
      background: #302b63;
      border-radius: 50%;
      animation: bounce 1.2s infinite ease-in-out;
    }
    .loading-dots span:nth-child(2) { animation-delay: 0.2s; }
    .loading-dots span:nth-child(3) { animation-delay: 0.4s; }
    @keyframes bounce {
      0%, 80%, 100% { transform: scale(0.6); opacity: 0.4; }
      40%            { transform: scale(1);   opacity: 1; }
    }
    .loading-text { color: #64748b; font-size: 0.9rem; }

    /* ---- Boton Microsoft ---- */
    .btn-microsoft {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 14px;
      width: 100%;
      padding: 15px 20px;
      background: white;
      color: #1f2937;
      border: 2px solid #e2e8f0;
      border-radius: 10px;
      font-size: 1rem;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.2s;
      box-shadow: 0 1px 3px rgba(0,0,0,0.08);
    }
    .btn-microsoft:hover:not(:disabled) {
      border-color: #302b63;
      box-shadow: 0 4px 12px rgba(48,43,99,0.15);
      transform: translateY(-1px);
    }
    .btn-microsoft:active:not(:disabled) { transform: translateY(0); }
    .btn-microsoft:disabled { opacity: 0.6; cursor: not-allowed; }
    .ms-logo { width: 22px; height: 22px; flex-shrink: 0; }

    /* ---- Divider ---- */
    .divider {
      display: flex;
      align-items: center;
      gap: 12px;
      margin: 24px 0;
      color: #94a3b8;
      font-size: 0.78rem;
    }
    .divider::before, .divider::after {
      content: '';
      flex: 1;
      height: 1px;
      background: #e2e8f0;
    }

    /* ---- Flujo JWT ---- */
    .flow-info {
      background: white;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 16px 18px;
    }
    .flow-title { margin: 0 0 12px; font-weight: 600; font-size: 0.85rem; color: #374151; }
    .flow-steps { margin: 0; padding-left: 0; list-style: none; display: flex; flex-direction: column; gap: 10px; }
    .flow-steps li {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      font-size: 0.83rem;
      color: #4b5563;
      line-height: 1.5;
    }
    .step-num {
      background: #0f0c29;
      color: white;
      font-size: 0.72rem;
      font-weight: 700;
      width: 20px;
      height: 20px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      margin-top: 1px;
    }

    /* ---- Footer ---- */
    .card-footer {
      margin-top: 28px;
      text-align: center;
      font-size: 0.78rem;
      color: #94a3b8;
      line-height: 1.6;
    }
    .card-footer strong { color: #0078d4; }
  `],
})
export class LoginComponent implements OnInit, OnDestroy {
  isLoading   = false;
  errorMessage = '';

  private destroy$ = new Subject<void>();

  constructor(
    private authService: AuthService,
    private router: Router
  ) {}

  ngOnInit(): void {
    // Si ya hay sesion activa, ir al dashboard directamente
    this.authService.isAuthenticated$
      .pipe(takeUntil(this.destroy$))
      .subscribe(isAuth => {
        if (isAuth) {
          this.router.navigate(['/dashboard']);
        }
      });

    // Detectar errores de autenticacion en la URL (ej: acceso denegado en Azure)
    const urlParams = new URLSearchParams(window.location.search);
    const errorDesc = urlParams.get('error_description');
    if (errorDesc) {
      this.errorMessage = decodeURIComponent(errorDesc);
    }
  }

  /**
   * Dispara el flujo de autenticacion OAuth2 + OIDC con Azure Entra ID.
   *
   * loginRedirect() -> Redirige el navegador a:
   *   https://login.microsoftonline.com/<tenantId>/oauth2/v2.0/authorize
   *   con los parametros: client_id, scope, redirect_uri, response_type=code, etc.
   *
   * Azure autentica y redirige de vuelta con un 'code'.
   * MSAL intercambia ese 'code' por un access_token (JWT) y un id_token.
   */
  loginWithAzure(): void {
    this.isLoading    = true;
    this.errorMessage = '';

    try {
      this.authService.login();
      // La pagina se redirige aqui. isLoading queda en true hasta que
      // el navegador navega a Azure (no vuelve a este componente).
    } catch (err: unknown) {
      this.isLoading    = false;
      this.errorMessage = err instanceof Error
        ? err.message
        : 'No se pudo iniciar el proceso de login. Intenta nuevamente.';
    }
  }

  clearError(): void {
    this.errorMessage = '';
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
