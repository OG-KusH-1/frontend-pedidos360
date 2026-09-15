// ============================================================
// AUTH GUARD - Guard funcional para rutas protegidas
//
// Alternativa/complemento al MsalGuard que usa nuestro
// AuthService para tomar decisiones de navegacion.
//
// USO en app.routes.ts:
//   canActivate: [authGuard]   (en lugar de o ademas de MsalGuard)
// ============================================================
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map, take } from 'rxjs/operators';
import { AuthService } from '../../auth/auth.service';

/**
 * Guard funcional que verifica si hay una sesion JWT activa.
 * Si el usuario no esta autenticado, lo redirige a /login.
 */
export const authGuard: CanActivateFn = (_route, _state) => {
  const authService = inject(AuthService);
  const router      = inject(Router);

  return authService.isAuthenticated$.pipe(
    take(1),
    map(isAuthenticated => {
      if (isAuthenticated) {
        return true; // Permitir acceso a la ruta
      }
      // No autenticado: redirigir al login y guardar la URL intentada
      console.log('[AuthGuard] Acceso denegado. Redirigiendo a /login...');
      return router.createUrlTree(['/login']);
    })
  );
};
