// ============================================================
// APP ROUTES
//
// Estrategia de proteccion de rutas:
//  - MsalGuard: guard oficial de @azure/msal-angular.
//    Si no hay sesion, dispara loginRedirect() a Azure.
//  - authGuard: guard propio que usa AuthService (backup).
//
// Se aplican AMBOS guards en la ruta /dashboard para
// maximo control y demostracion de la arquitectura.
// ============================================================
import { Routes } from '@angular/router';
import { MsalGuard } from '@azure/msal-angular';
import { authGuard } from './core/guards/auth.guard';
import { LoginComponent }     from './pages/login/login.component';
import { DashboardComponent } from './pages/dashboard/dashboard.component';

export const APP_ROUTES: Routes = [
  {
    path:      'login',
    component: LoginComponent,
    // Ruta PUBLICA: no requiere autenticacion
  },
  {
    path:      'dashboard',
    component: DashboardComponent,
    // Ruta PROTEGIDA con dos guards:
    // 1. MsalGuard: verifica sesion MSAL, si no hay -> loginRedirect()
    // 2. authGuard: verifica AuthService, si no -> /login
    canActivate: [MsalGuard, authGuard],
  },
  {
    // Ruta raiz: redirige a dashboard (que tiene los guards)
    path:        '',
    redirectTo:  'dashboard',
    pathMatch:   'full',
  },
  {
    // Wildcard: cualquier ruta desconocida -> dashboard
    path:       '**',
    redirectTo: 'dashboard',
  },
];
