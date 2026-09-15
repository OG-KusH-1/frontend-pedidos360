// ============================================================
// MSAL INTERCEPTOR CONFIGURATION
// Define que rutas de la API necesitan que el interceptor
// inyecte el Bearer Token (JWT) automaticamente en el header.
// ============================================================
import { MsalInterceptorConfiguration } from '@azure/msal-angular';
import { InteractionType } from '@azure/msal-browser';
import { environment } from '../../environments/environment';

/**
 * Factory para configurar el MsalInterceptor.
 *
 * El interceptor captura todas las peticiones HTTP salientes y,
 * si la URL coincide con alguna entrada en protectedResourceMap,
 * adquiere un token silenciosamente (o via popup si es necesario)
 * e inyecta el header:  Authorization: Bearer <token>
 *
 * Esto garantiza que CADA llamada al API Gateway lleve el JWT valido.
 */
export function MSALInterceptorConfigFactory(): MsalInterceptorConfiguration {
  // Convertir el array del environment a un Map<string, string[]>
  const protectedResourceMap = new Map<string, Array<string>>(
    environment.protectedResourceMap
  );

  return {
    // Tipo de interaccion de fallback si el token silencioso falla
    interactionType: InteractionType.Redirect,
    protectedResourceMap,
  };
}

/**
 * Factory para configurar el MsalGuard.
 * Usamos Redirect para una mejor UX (no popups).
 */
export function MSALGuardConfigFactory() {
  return {
    interactionType: InteractionType.Redirect,
    authRequest: {
      scopes: [...environment.apiConfig.scopes],
    },
    loginFailedRoute: '/login', // Ruta de fallback si el login falla
  };
}
