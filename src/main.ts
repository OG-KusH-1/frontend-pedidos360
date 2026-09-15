import { bootstrapApplication } from '@angular/platform-browser';
import { APP_INITIALIZER } from '@angular/core';
import {
  provideHttpClient,
  withInterceptorsFromDi,
  withInterceptors,
} from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { HTTP_INTERCEPTORS }  from '@angular/common/http';
import {
  MsalService,
  MsalGuard,
  MsalBroadcastService,
  MsalInterceptor,
  MSAL_INSTANCE,
  MSAL_GUARD_CONFIG,
  MSAL_INTERCEPTOR_CONFIG,
} from '@azure/msal-angular';

import { AppComponent }          from './app/app.component';
import { APP_ROUTES }            from './app/app.routes';
import { MSALInstanceFactory }   from './app/auth/msal-config';
import {
  MSALInterceptorConfigFactory,
  MSALGuardConfigFactory,
}                                from './app/auth/msal-interceptor-config';
import { authInterceptor }       from './app/core/interceptors/auth.interceptor';

export function msalInitializer(msalService: MsalService) {
  return () => {
    return msalService.instance.initialize();
  };
}

bootstrapApplication(AppComponent, {
  providers: [
    provideRouter(APP_ROUTES),
    provideHttpClient(
      withInterceptorsFromDi(),
      withInterceptors([authInterceptor])
    ),
    {
      provide:    MSAL_INSTANCE,
      useFactory: MSALInstanceFactory,
    },
    {
      provide:    MSAL_GUARD_CONFIG,
      useFactory: MSALGuardConfigFactory,
    },
    {
      provide:    MSAL_INTERCEPTOR_CONFIG,
      useFactory: MSALInterceptorConfigFactory,
    },
    {
      provide:  HTTP_INTERCEPTORS,
      useClass: MsalInterceptor,
      multi:    true,
    },
    MsalService,
    MsalGuard,
    MsalBroadcastService,
    // INICIALIZADOR ASINCRONO PARA MSAL v3
    {
      provide: APP_INITIALIZER,
      useFactory: msalInitializer,
      multi: true,
      deps: [MsalService]
    }
  ],
}).catch(err => console.error('[Bootstrap Error]', err));