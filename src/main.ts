// ============================================================
// BOOTSTRAP DE LA APLICACION ANGULAR 18 (Standalone)
//
// Providers registrados:
//  - provideRouter           : enrutador con las rutas de APP_ROUTES
//  - provideHttpClient       : con MsalInterceptor Y authInterceptor
//  - MSAL_INSTANCE           : instancia de PublicClientApplication
//  - MSAL_GUARD_CONFIG       : configuracion del guard de rutas
//  - MSAL_INTERCEPTOR_CONFIG : URLs que necesitan JWT automatico
//  - MsalInterceptor         : inyecta el JWT en peticiones protegidas
//  - authInterceptor         : maneja errores 401/403
//  - MsalService             : servicio principal de MSAL
//  - MsalGuard               : guard para rutas protegidas
//  - MsalBroadcastService    : eventos de autenticacion (Observable)
// ============================================================
import { bootstrapApplication } from '@angular/platform-browser';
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

bootstrapApplication(AppComponent, {
  providers: [
    // ---- Router ----
    provideRouter(APP_ROUTES),

    // ---- HTTP Client ----
    // withInterceptorsFromDi(): habilita interceptores registrados con HTTP_INTERCEPTORS
    // withInterceptors([authInterceptor]): registra el interceptor funcional de errores
    provideHttpClient(
      withInterceptorsFromDi(),
      withInterceptors([authInterceptor])
    ),

    // ---- MSAL: PublicClientApplication ----
    {
      provide:    MSAL_INSTANCE,
      useFactory: MSALInstanceFactory,
    },

    // ---- MSAL: Guard (proteccion de rutas) ----
    {
      provide:    MSAL_GUARD_CONFIG,
      useFactory: MSALGuardConfigFactory,
    },

    // ---- MSAL: Interceptor (inyeccion JWT automatica) ----
    {
      provide:    MSAL_INTERCEPTOR_CONFIG,
      useFactory: MSALInterceptorConfigFactory,
    },

    // ---- Registro del MsalInterceptor en la cadena HTTP ----
    {
      provide:  HTTP_INTERCEPTORS,
      useClass: MsalInterceptor,
      multi:    true,  // multi:true permite multiples interceptores en paralelo
    },

    // ---- Servicios de MSAL ----
    MsalService,
    MsalGuard,
    MsalBroadcastService,
  ],
}).catch(err => console.error('[Bootstrap Error]', err));
