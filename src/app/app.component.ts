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
  template: `
    <main>
      <router-outlet />
    </main>
  `,
  styles: [`
    main { min-height: 100vh; background: #f8fafc; }
  `]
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
    this.msalService.handleRedirectObservable().subscribe({
      next: (result: AuthenticationResult | null) => {
        if (result) {
          this.msalService.instance.setActiveAccount(result.account);
        }
        this.updateAuthState();
      },
      error: (error) => console.error(error),
    });

    this.msalBroadcastService.inProgress$
      .pipe(
        filter((status: InteractionStatus) => status === InteractionStatus.None),
        takeUntil(this._destroying$)
      )
      .subscribe(() => {
        this.updateAuthState();
      });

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

  private updateAuthState(): void {
    const accounts = this.msalService.instance.getAllAccounts();
    this.isAuthenticated = accounts.length > 0;
    if (this.isAuthenticated) {
      this.activeUser = accounts[0].username;
      this.msalService.instance.setActiveAccount(accounts[0]);
    }
  }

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