# Pedidos360 - Frontend Angular

> Duoc UC - DSY1107 Cloud Native | Frontend Angular 18 con autenticación Microsoft Entra ID (MSAL) y consumo del backend a través de AWS API Gateway.

## Descripción

Pedidos360 es una plataforma de comandas y logística gastronómica. Este frontend (SPA) permite:

- **Dashboard & KPIs**: métricas de pedidos, catálogo e inventario valorado.
- **Comandero & Pedidos**: armar una comanda desde el catálogo, guardarla, aceptarla (dispara tareas a RabbitMQ), **editar** y **eliminar** pedidos.
- **Catálogo Gastronómico**: alta de productos y ajuste de stock.
- **Consola RabbitMQ & DLQ**: colas (crear, purgar, **eliminar**), **exchanges** (listar, crear, eliminar), **bindings** (listar, crear, eliminar) y simulación de fallos hacia la Dead Letter Queue.
- **Kafka Streaming & Analítica**: tópicos (crear, ajustar configuración/retención, eliminar), consumer groups con lag, eventos recientes, prueba de carga y reprocesamiento del DLT.
- **Auditoría JWT**: visor de los claims del token emitido por Entra ID.

Todos los errores de las llamadas HTTP se muestran en un banner visible en la parte superior del dashboard.

## Stack

- Angular 18 (componentes standalone, strict mode)
- `@azure/msal-browser` 3.x y `@azure/msal-angular` 3.x (Authorization Code + PKCE)
- RxJS 7, TypeScript 5.4
- nginx (servidor estático) y Docker para el despliegue

## Estructura

```
src/app/
├── auth/                         # MSAL: msal-config.ts, msal-interceptor-config.ts, auth.service.ts
├── core/
│   ├── guards/auth.guard.ts
│   ├── interceptors/auth.interceptor.ts   # Adjunta el JWT y maneja 401/403/red
│   ├── models/                   # Interfaces: order, product, rabbitmq, kafka
│   └── services/
│       ├── orders.service.ts          # /orders (GET, POST, PATCH status, PUT, DELETE)
│       ├── products.service.ts        # /productos
│       ├── comanda.service.ts         # Estado del ticket (compartido entre pestañas)
│       ├── notification.service.ts    # Banner global info/error
│       ├── rabbitmq-admin.service.ts  # /admin/rabbitmq/{queues,exchanges,bindings,simulate-dlq}
│       └── kafka-admin.service.ts     # /admin/kafka/{topics,consumer-groups,analytics,...}
├── pages/
│   ├── login/
│   └── dashboard/                # Shell: cabecera, pestañas y banner de notificaciones
│       └── tabs/
│           ├── kpis/
│           ├── orders/
│           ├── catalog/
│           ├── rabbitmq-console/
│           ├── kafka-console/
│           └── jwt-audit/
├── shared/
│   ├── components/token-info/    # Visor de claims JWT
│   └── utils/                    # order-badge, http-error
├── app.component.ts / app.routes.ts
src/environments/                 # environment.ts (dev) y environment.prod.ts
```

## Flujo de autenticación (Entra ID)

1. El usuario entra a `/dashboard`; `MsalGuard` detecta que no hay sesión y llama a `loginRedirect()`.
2. Se inicia el flujo **Authorization Code + PKCE** contra Microsoft Entra ID (no hay secretos en el navegador).
3. Entra ID redirige a `redirectUri` (= `window.location.origin`) con el código; `AppComponent` procesa `handleRedirectObservable()` y MSAL canjea el código por los tokens (guardados en `localStorage`).
4. `MsalInterceptor` + `authInterceptor` obtienen el access token (JWT) con los scopes `api://.../Read` y `.../Write` y lo envían como `Authorization: Bearer <JWT>` en cada petición a la URL del API Gateway (`protectedResourceMap`).
5. API Gateway valida el JWT (authorizer) y enruta hacia el BFF. Un 401 dispara una nueva autenticación; un 403 muestra un mensaje de permisos.

> En Entra ID (App registration > Authentication > *Single-page application*) deben estar registrados los redirect URIs `http://localhost:4200` y la URL donde se publique el frontend (por ejemplo `https://c77751dk3i.execute-api.us-east-1.amazonaws.com/`).

## Configuración de entornos

| Archivo | Uso |
|---------|-----|
| `src/environments/environment.ts` | Desarrollo (`ng serve`, `ng build`) |
| `src/environments/environment.prod.ts` | Producción (`--configuration production`, reemplazo vía `fileReplacements`) |

Campos relevantes: `msalConfig.auth.clientId / tenantId / authority`, `redirectUri` y `postLogoutRedirectUri` (= `window.location.origin`, así funciona en localhost y en la nube), `apiConfig.scopes`, `apiConfig.uri` (base absoluta del API Gateway, `https://c77751dk3i.execute-api.us-east-1.amazonaws.com/api`) y `protectedResourceMap` (debe coincidir con el host del API).

## Ejecución local

```bash
npm install
npm start            # ng serve -> http://localhost:4200
```

## Build

```bash
npm run build        # desarrollo
npm run build:prod   # producción -> dist/frontend-pedidos360
```

## Despliegue con Docker (AWS EC2)

El `Dockerfile` es multi-stage: `node:20-alpine` compila con `npx ng build --configuration production` y `nginx:alpine` sirve `dist/frontend-pedidos360`. `nginx.conf` incluye fallback SPA (`try_files ... /index.html`), gzip, `no-cache` para `index.html` y caché larga para los assets con hash.

```bash
docker compose up -d --build     # expone el puerto 80, contenedor pedidos360-frontend
docker compose logs -f frontend
docker compose down
```

Luego se publica la ruta del EC2 (puerto 80) detrás de API Gateway y se registra la URL pública como redirect URI SPA en Entra ID.

## Contratos del backend usados por los módulos de administración

| Módulo | Endpoint |
|--------|----------|
| Pedidos | `PUT /orders/{id}` `{descripcion, estado}`, `DELETE /orders/{id}` (204) |
| RabbitMQ exchanges | `GET/POST /admin/rabbitmq/exchanges`, `DELETE /admin/rabbitmq/exchanges/{name}` |
| RabbitMQ bindings | `GET/POST /admin/rabbitmq/bindings`, `DELETE /admin/rabbitmq/bindings?exchange=&queue=&routingKey=` |
| RabbitMQ colas | `GET/POST /admin/rabbitmq/queues`, `POST .../queues/{name}/purge`, `DELETE .../queues/{name}` |
| Kafka | `GET/POST /admin/kafka/topics`, `PUT .../topics/{name}/config`, `DELETE .../topics/{name}` |
