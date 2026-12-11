// ============================================================
// MSAL CONFIGURATION
// Configura la instancia de PublicClientApplication para Azure
// Entra ID usando la libreria @azure/msal-browser v3.x
// ============================================================
import { IPublicClientApplication, PublicClientApplication, LogLevel, BrowserCacheLocation } from '@azure/msal-browser';
import { environment } from '../../environments/environment';

/**
 * Funcion de logger para MSAL - util para depuracion.
 * En produccion, reducir logLevel a LogLevel.Error.
 */
export function loggerCallback(logLevel: LogLevel, message: string): void {
  switch (logLevel) {
    case LogLevel.Error:
      console.error('[MSAL Error]', message);
      break;
    case LogLevel.Warning:
      console.warn('[MSAL Warning]', message);
      break;
    case LogLevel.Info:
      console.info('[MSAL Info]', message);
      break;
    case LogLevel.Verbose:
      console.debug('[MSAL Verbose]', message);
      break;
  }
}

/**
 * Factory para crear la instancia principal de MSAL.
 * Se usa como provider en main.ts.
 */
export function MSALInstanceFactory(): IPublicClientApplication {
  return new PublicClientApplication({
    auth: {
      clientId:              environment.msalConfig.auth.clientId,
      authority:             environment.msalConfig.auth.authority,
      redirectUri:           environment.msalConfig.auth.redirectUri,
      postLogoutRedirectUri: environment.msalConfig.auth.postLogoutRedirectUri,
      navigateToLoginRequestUrl: true, // Redirige de vuelta a la pagina solicitada post-login
    },
    cache: {
      cacheLocation:         environment.msalConfig.cache.cacheLocation as BrowserCacheLocation,
      storeAuthStateInCookie: environment.msalConfig.cache.storeAuthStateInCookie,
    },
    system: {
      loggerOptions: {
        loggerCallback,
        logLevel: environment.production ? LogLevel.Error : LogLevel.Info,
        piiLoggingEnabled: false, // NUNCA activar en produccion (datos personales)
      },
    },
  });
}
