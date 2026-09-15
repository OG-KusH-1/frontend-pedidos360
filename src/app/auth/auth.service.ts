// ============================================================
// AUTH SERVICE - Servicio centralizado de autenticacion JWT
//
// Responsabilidades:
//  1. Exponer el estado de autenticacion como Observable
//  2. Obtener y decodificar el JWT (access token) de MSAL
//  3. Proveer metodos de login/logout
//  4. Exponer los claims del token (roles, nombre, email, etc.)
// ============================================================
import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { MsalService, MsalBroadcastService } from '@azure/msal-angular';
import {
  AccountInfo,
  AuthenticationResult,
  EventMessage,
  EventType,
  InteractionStatus,
  SilentRequest,
} from '@azure/msal-browser';
import { BehaviorSubject, Observable, from, of } from 'rxjs';
import { filter, map, switchMap, catchError, tap } from 'rxjs/operators';
import { environment } from '../../environments/environment';

/** Estructura que expone la informacion del usuario autenticado */
export interface AuthUser {
  username: string;       // email corporativo
  name: string;           // nombre completo
  tenantId: string;       // ID del tenant de Azure
  objectId: string;       // OID unico del usuario en Azure AD
  roles: string[];        // App Roles asignados en Azure
  scopes: string[];       // Scopes autorizados
  tokenExpiry: Date | null; // Vencimiento del access token
}

/** Estructura completa de los claims del JWT decodificado */
export interface JwtClaims {
  aud: string;            // Audience (app-id-uri)
  iss: string;            // Issuer (Azure Entra ID)
  iat: number;            // Issued At (timestamp)
  exp: number;            // Expiration (timestamp)
  sub: string;            // Subject (OID del usuario)
  name: string;
  preferred_username: string;
  oid: string;
  tid: string;            // Tenant ID
  roles?: string[];
  scp?: string;           // Scopes separados por espacio
  [key: string]: unknown; // Claims adicionales
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private msalService     = inject(MsalService);
  private broadcastService = inject(MsalBroadcastService);
  private router          = inject(Router);

  // -----------------------------------------------------------
  // Estado reactivo (BehaviorSubject para acceso sincrono inicial)
  // -----------------------------------------------------------
  private _isAuthenticated$ = new BehaviorSubject<boolean>(false);
  private _currentUser$     = new BehaviorSubject<AuthUser | null>(null);
  private _accessToken$     = new BehaviorSubject<string | null>(null);

  /** Observable: true si hay una sesion MSAL activa con token valido */
  readonly isAuthenticated$: Observable<boolean> = this._isAuthenticated$.asObservable();

  /** Observable: datos del usuario autenticado extraidos del JWT */
  readonly currentUser$: Observable<AuthUser | null> = this._currentUser$.asObservable();

  /** Observable: el access token JWT en crudo (para debuggear o enviar manualmente) */
  readonly accessToken$: Observable<string | null> = this._accessToken$.asObservable();

  constructor() {
    this.initAuthState();
    this.subscribeToMsalEvents();
  }

  // -----------------------------------------------------------
  // INICIALIZACION
  // -----------------------------------------------------------

  /**
   * Inicializa el estado de autenticacion al arrancar el servicio.
   * Si hay cuentas en cache de MSAL, refresca el token silenciosamente.
   */
  private initAuthState(): void {
    const accounts = this.msalService.instance.getAllAccounts();
    if (accounts.length > 0) {
      this.msalService.instance.setActiveAccount(accounts[0]);
      this.refreshTokenSilently().subscribe();
    }
  }

  /**
   * Suscribe a los eventos de MSAL para mantener el estado actualizado.
   * Reacciona a: LOGIN_SUCCESS, ACQUIRE_TOKEN_SUCCESS, LOGOUT_SUCCESS,
   * y al fin de cualquier interaccion (inProgress$ === None).
   */
  private subscribeToMsalEvents(): void {
    // Actualizar estado cuando termina cualquier interaccion MSAL
    this.broadcastService.inProgress$
      .pipe(filter(status => status === InteractionStatus.None))
      .subscribe(() => this.updateState());

    // Reaccionar a login/token exitoso
    this.broadcastService.msalSubject$
      .pipe(
        filter((msg: EventMessage) =>
          msg.eventType === EventType.LOGIN_SUCCESS ||
          msg.eventType === EventType.ACQUIRE_TOKEN_SUCCESS
        )
      )
      .subscribe((msg: EventMessage) => {
        const result = msg.payload as AuthenticationResult;
        if (result?.account) {
          this.msalService.instance.setActiveAccount(result.account);
        }
        if (result?.accessToken) {
          this._accessToken$.next(result.accessToken);
        }
        this.updateState();
      });

    // Limpiar estado al hacer logout
    this.broadcastService.msalSubject$
      .pipe(filter((msg: EventMessage) => msg.eventType === EventType.LOGOUT_SUCCESS))
      .subscribe(() => {
        this._isAuthenticated$.next(false);
        this._currentUser$.next(null);
        this._accessToken$.next(null);
      });
  }

  // -----------------------------------------------------------
  // METODOS PUBLICOS
  // -----------------------------------------------------------

  /**
   * Inicia el flujo de login via redirect hacia Azure Entra ID.
   * El navegador completo se redirige a login.microsoftonline.com.
   * El retorno es procesado por handleRedirectObservable() en AppComponent.
   */
  login(): void {
    this.msalService.loginRedirect({
      scopes: [...environment.apiConfig.scopes, 'openid', 'profile', 'email'],
      prompt: 'select_account',
    });
  }

  /**
   * Cierra la sesion limpiando el cache de MSAL y redirigiendo al IDaaS
   * para cerrar tambien la sesion SSO en Azure.
   */
  logout(): void {
    const account = this.msalService.instance.getActiveAccount();
    this.msalService.logoutRedirect({
      account: account ?? undefined,
      postLogoutRedirectUri: environment.msalConfig.auth.postLogoutRedirectUri,
    });
  }

  /**
   * Obtiene el access token de forma silenciosa (sin interaccion del usuario).
   * MSAL renueva el token automaticamente si esta por vencer.
   * Si el token silencioso falla (sesion expirada), retorna null.
   */
  getAccessToken(): Observable<string | null> {
    return this.refreshTokenSilently();
  }

  /** Valor sincrono del token actual (puede estar expirado, usar con cuidado) */
  getAccessTokenSnapshot(): string | null {
    return this._accessToken$.getValue();
  }

  /** Valor sincrono del usuario actual */
  getCurrentUserSnapshot(): AuthUser | null {
    return this._currentUser$.getValue();
  }

  /** True si hay sesion activa (valor sincrono) */
  get isAuthenticatedSnapshot(): boolean {
    return this._isAuthenticated$.getValue();
  }

  /**
   * Decodifica el JWT y retorna los claims sin verificar la firma.
   * La firma ya fue verificada por el backend (Spring Security).
   * Util para mostrar informacion del usuario en el frontend.
   */
  decodeToken(token: string): JwtClaims | null {
    try {
      const parts = token.split('.');
      if (parts.length !== 3) return null;
      // El payload es la parte central en Base64URL
      const payload = parts[1]
        .replace(/-/g, '+')
        .replace(/_/g, '/');
      const decoded = atob(payload);
      return JSON.parse(decoded) as JwtClaims;
    } catch (e) {
      console.error('[AuthService] Error decodificando JWT:', e);
      return null;
    }
  }

  // -----------------------------------------------------------
  // PRIVADOS
  // -----------------------------------------------------------

  /** Adquiere un token de acceso de forma silenciosa usando MSAL */
  private refreshTokenSilently(): Observable<string | null> {
    const account = this.msalService.instance.getActiveAccount();
    if (!account) return of(null);

    const request: SilentRequest = {
      scopes: environment.apiConfig.scopes,
      account,
    };

    return from(this.msalService.instance.acquireTokenSilent(request)).pipe(
      tap(result => {
        this._accessToken$.next(result.accessToken);
        this.updateState();
      }),
      map(result => result.accessToken),
      catchError(err => {
        console.warn('[AuthService] Token silencioso fallido:', err.message);
        // Si falla el token silencioso, el usuario debe re-autenticarse
        return of(null);
      })
    );
  }

  /** Actualiza el BehaviorSubject con el estado actual de MSAL */
  private updateState(): void {
    const accounts = this.msalService.instance.getAllAccounts();
    const isAuth = accounts.length > 0;
    this._isAuthenticated$.next(isAuth);

    if (isAuth) {
      const account: AccountInfo = accounts[0];
      // Mapear AccountInfo de MSAL a nuestro modelo AuthUser
      const user: AuthUser = {
        username:    account.username,
        name:        account.name ?? account.username,
        tenantId:    account.tenantId,
        objectId:    account.localAccountId,
        roles:       (account.idTokenClaims?.['roles'] as string[]) ?? [],
        scopes:      environment.apiConfig.scopes,
        tokenExpiry: null, // Se actualiza cuando se adquiere el token
      };
      this._currentUser$.next(user);
    } else {
      this._currentUser$.next(null);
    }
  }
}
