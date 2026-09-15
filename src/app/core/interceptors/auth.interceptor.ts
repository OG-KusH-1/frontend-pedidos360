// ============================================================
// AUTH INTERCEPTOR - Inyeccion de JWT y manejo de errores HTTP
//
// Este interceptor funcional (Angular 17+) se encarga de:
//  1. Adjuntar el Bearer Token a peticiones hacia APIs protegidas
//  2. Manejar errores 401 (token expirado) -> reautenticacion
//  3. Manejar errores 403 (sin permisos) -> mensaje descriptivo
//
// NOTA: El MsalInterceptor ya inyecta el token automaticamente
// para las URLs en protectedResourceMap. Este interceptor
// complementa con manejo de errores y logging.
// ============================================================
import { HttpInterceptorFn, HttpRequest, HttpHandlerFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, take } from 'rxjs/operators';
import { throwError } from 'rxjs';
import { AuthService } from '../../auth/auth.service';
import { environment } from '../../../environments/environment';

/**
 * Interceptor funcional que:
 * 1. Verifica si la peticion va a una URL protegida
 * 2. Obtiene el token fresco de MSAL (renovandolo si es necesario)
 * 3. Agrega el header Authorization: Bearer <token>
 * 4. Maneja errores 401 y 403
 */
export const authInterceptor: HttpInterceptorFn = (
  req: HttpRequest<unknown>,
  next: HttpHandlerFn
) => {
  const authService = inject(AuthService);

  // Determinar si la URL de la peticion requiere autenticacion
  const isProtectedUrl = isApiRequest(req.url);

  if (!isProtectedUrl) {
    // Peticion publica (ej: assets, CDN) -> no modificar
    return next(req);
  }

  // Obtener token actualizado de MSAL y agregar al header
  return authService.getAccessToken().pipe(
    take(1),
    switchMap(token => {
      if (token) {
        // Clonar la peticion con el header Authorization
        const authenticatedReq = req.clone({
          setHeaders: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
            'X-Client-App': 'pedidos360-frontend',
          },
        });
        return next(authenticatedReq);
      }
      // Sin token: enviar peticion sin modificar (MSAL la rechazara)
      return next(req);
    }),
    catchError((error: HttpErrorResponse) => handleHttpError(error, authService))
  );
};

/**
 * Manejo centralizado de errores HTTP del API
 */
function handleHttpError(error: HttpErrorResponse, authService: AuthService) {
  switch (error.status) {
    case 401:
      // Token expirado o invalido -> iniciar reautenticacion
      console.warn('[AuthInterceptor] 401 Unauthorized - Token invalido o expirado. Redirigiendo a login...');
      authService.login();
      return throwError(() => new Error('Sesion expirada. Por favor vuelve a iniciar sesion.'));

    case 403:
      // Autenticado pero sin permisos -> no reautenticar
      console.error('[AuthInterceptor] 403 Forbidden - El usuario no tiene los permisos requeridos (APPROLE/SCOPE).');
      return throwError(() => new Error('No tienes permisos para acceder a este recurso.'));

    case 0:
      // Sin conexion o CORS
      console.error('[AuthInterceptor] Error de red / CORS:', error.message);
      return throwError(() => new Error('Error de red. Verifica tu conexion o la configuracion CORS del servidor.'));

    default:
      console.error(`[AuthInterceptor] Error HTTP ${error.status}:`, error.message);
      return throwError(() => error);
  }
}

/**
 * Determina si una URL corresponde a un recurso protegido que necesita JWT.
 * Compara contra el protectedResourceMap del environment.
 */
function isApiRequest(url: string): boolean {
  return environment.protectedResourceMap.some(([apiUrl]: [string, string[]]) =>
    url.startsWith(apiUrl)
  );
}
