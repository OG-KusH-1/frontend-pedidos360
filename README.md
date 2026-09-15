# frontend-pedidos360

> **Evaluacion Parcial 1 - Cloud Native** | Frontend Angular 18 con autenticacion Azure Entra ID (MSAL)

## Tecnologias

- Angular 18 (Standalone Components)
- @azure/msal-angular v3 + @azure/msal-browser v3
- TypeScript 5.4

## Estructura del Proyecto

```
frontend-pedidos360/
├── src/
│   ├── app/
│   │   ├── auth/
│   │   │   ├── msal-config.ts              # Factory de PublicClientApplication
│   │   │   └── msal-interceptor-config.ts  # Config del interceptor HTTP y Guard
│   │   ├── pages/
│   │   │   ├── login/
│   │   │   │   └── login.component.ts      # Pagina de login (publica)
│   │   │   └── dashboard/
│   │   │       └── dashboard.component.ts  # Dashboard (protegida por MsalGuard)
│   │   ├── app.component.ts                # Maneja retorno del IDaaS
│   │   ├── app.routes.ts                   # Rutas con MsalGuard
│   │   └── app.config.ts
│   ├── environments/
│   │   └── environment.ts                  # Variables de entorno (NO subir a git)
│   ├── index.html
│   └── main.ts                             # Bootstrap con providers MSAL
├── .gitignore                              # Excluye node_modules, dist, .env, etc.
├── package.json
└── tsconfig.json
```

## Configuracion Rapida

### 1. Instalar dependencias

```bash
npm install
```

### 2. Configurar variables de entorno

Editar `src/environments/environment.ts` y reemplazar:

| Variable | Donde obtenerla |
|----------|----------------|
| `clientId` | Azure Portal > App Registrations > Tu App > Application (client) ID |
| `tenantId` | Azure Portal > App Registrations > Tu App > Directory (tenant) ID |
| `apiConfig.scopes` | Azure Portal > App Registrations > Expose an API > Scopes |

### 3. Ejecutar en desarrollo

```bash
ng serve
# Acceder a http://localhost:4200
```

## Flujo de Autenticacion

```
Usuario -> /dashboard -> MsalGuard -> (sin sesion) -> loginRedirect()
                                                           |
                                                    Azure Entra ID
                                                    (login corporativo)
                                                           |
                                               Redirect a localhost:4200
                                                           |
                                          AppComponent.handleRedirectObservable()
                                                           |
                                              JWT almacenado en localStorage
                                                           |
                                            Dashboard carga pedidos del BFF
```

## Notas

- El archivo `environment.ts` esta excluido del `.gitignore` por seguridad.
- En produccion, usar `environment.prod.ts` con las URLs de API Gateway.
- El MsalInterceptor inyecta el JWT automaticamente en **todas** las peticiones a `apiConfig.uri`.
