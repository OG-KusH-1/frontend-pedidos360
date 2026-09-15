// ============================================================
// APP COMPONENT - Componente raiz de la aplicacion
// Maneja el procesamiento del retorno del IDaaS (MSAL redirect)
// ============================================================
import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet, RouterLink } from '@angular/router';
import { Subject } from 'rxjs';
import { filter, takeUntil } from 'rxjs/operators';
import { MsalService, MsalBroadcastService } from '@azure/msal-angular';
import {
  EventMessage,
  EventType,
  InteractionStatus,
  AuthenticationResult,
} from '@azure/msal-browser';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink],
  template: 
    <nav class="navbar" *ngIf="isAuthenticated">
      <span class="brand">Pedidos360</span>
      <span class="user-info">
        {{ activeUser }}
      </span>
      <button class="btn-logout" (click)="logout()">Cerrar Sesion</button>
    </nav>
    <main>
      <router-outlet />
    </main>
  ,
  styles: [
    .navbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      background: #1a1a2e;
      color: white;
      padding: 12px 24px;
    }
    .brand { font-size: 1.3rem; font-weight: 700; }
    .user-info { font-size: 0.9rem; opacity: 0.8; }
    .btn-logout {
      background: #e94560;
      color: white;
      border: none;
      padding: 8px 16px;
      border-radius: 4px;
      cursor: pointer;
    }
    main { padding: 24px; }
  ],
})
export class AppComponent implements OnInit, OnDestroy {
  title = 'Pedidos360';
  isAuthenticated = false;
  activeUser = '';

  private readonly _destroying$ = new Subject<void>();

  constructor(
    private msalService: MsalService,
    private msalBroadcastService: MsalBroadcastService
  ) {}

  ngOnInit(): void {
    /**
     * PASO CRITICO: Procesar el retorno del IDaaS.
     * Cuando Azure redirige de vuelta a la app, MSAL necesita
     * procesar los parametros de la URL (#id_token, code, etc.)
     * handleRedirectObservable() hace esto de forma segura.
     */
    this.msalService.handleRedirectObservable().subscribe({
      next: (result: AuthenticationResult | null) => {
        if (result) {
          console.log('[MSAL] Login exitoso via redirect:', result.account?.username);
          this.msalService.instance.setActiveAccount(result.account);
        }
        this.updateAuthState();
      },
      error: (error) => {
        console.error('[MSAL] Error al procesar redirect:', error);
      },
    });

    /**
     * Suscribirse al flujo de interacciones de MSAL.
     * Cuando una interaccion (login/logout) termina, actualizamos
     * el estado de autenticacion del componente.
     */
    this.msalBroadcastService.inProgress$
      .pipe(
        filter((status: InteractionStatus) => status === InteractionStatus.None),
        takeUntil(this._destroying$)
      )
      .subscribe(() => {
        this.updateAuthState();
      });

    /**
     * Escuchar eventos especificos de MSAL para reaccionar
     * ante LOGIN_SUCCESS, LOGOUT_SUCCESS, etc.
     */
    this.msalBroadcastService.msalSubject$
      .pipe(
        filter((msg: EventMessage) =>
          msg.eventType === EventType.LOGIN_SUCCESS ||
          msg.eventType === EventType.ACQUIRE_TOKEN_SUCCESS
        ),
        takeUntil(this._destroying$)
      )
      .subscribe((msg: EventMessage) => {
        const payload = msg.payload as AuthenticationResult;
        this.msalService.instance.setActiveAccount(payload.account);
        this.updateAuthState();
      });
  }

  /** Actualiza el estado de autenticacion consultando MSAL */
  private updateAuthState(): void {
    const accounts = this.msalService.instance.getAllAccounts();
    this.isAuthenticated = accounts.length > 0;
    if (this.isAuthenticated) {
      this.activeUser = accounts[0].username;
      this.msalService.instance.setActiveAccount(accounts[0]);
    }
  }

  /** Cierra la sesion y redirige al IDaaS para limpiar la sesion SSO */
  logout(): void {
    this.msalService.logoutRedirect({
      postLogoutRedirectUri: '/login',
    });
  }

  ngOnDestroy(): void {
    this._destroying$.next(undefined);
    this._destroying$.complete();
  }
}
