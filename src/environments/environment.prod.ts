// ============================================================
// ENVIRONMENT DE PRODUCCION (ng build --configuration production)
// Los valores de Entra ID (clientId/tenantId) son identificadores publicos de
// una SPA (no son secretos). redirectUri se calcula con window.location.origin
// para funcionar en http://localhost:4200 y en el despliegue cloud.
// ============================================================
export const environment = {
  production: true,

  // --- Azure Entra ID (IDaaS) ---
  msalConfig: {
    auth: {
      clientId:              'f0350655-9e84-4f2b-b585-3aa8f1d2d64c',
      tenantId:              '0b35a36d-71da-40b9-bf0e-6f6de270b817',
      authority:             'https://login.microsoftonline.com/0b35a36d-71da-40b9-bf0e-6f6de270b817',
      redirectUri:           window.location.origin,
      postLogoutRedirectUri: window.location.origin,
    },
    cache: {
      cacheLocation:         'localStorage',
      storeAuthStateInCookie: false,
    },
  },

  // --- Scopes y recursos protegidos ---
  apiConfig: {
    scopes: [
      'api://a3557daf-0f04-458e-ba1e-79b5200583ef/Read',
      'api://a3557daf-0f04-458e-ba1e-79b5200583ef/Write',
    ],
    uri: 'https://c77751dk3i.execute-api.us-east-1.amazonaws.com/api',
  },

  // --- Recursos protegidos por el Interceptor MSAL ---
  // Cualquier peticion a esta URL recibira el Bearer Token automaticamente
  protectedResourceMap: [
    [
      'https://c77751dk3i.execute-api.us-east-1.amazonaws.com',
      [
        'api://a3557daf-0f04-458e-ba1e-79b5200583ef/Read',
        'api://a3557daf-0f04-458e-ba1e-79b5200583ef/Write',
      ],
    ],
    // Desarrollo local (descomenta si trabajas contra el BFF local):
    // ['http://localhost:8080/api', ['api://a3557daf-0f04-458e-ba1e-79b5200583ef/Read']],
  ] as [string, string[]][],
};
