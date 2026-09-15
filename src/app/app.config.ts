// ============================================================
// APP CONFIG (alternativa a main.ts para @NgModule-less apps)
// Incluido para referencia - la configuracion real esta en main.ts
// ============================================================
import { ApplicationConfig } from '@angular/core';
import { provideRouter } from '@angular/router';
import { APP_ROUTES } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(APP_ROUTES),
    // Los providers de MSAL se configuran en main.ts
  ],
};
