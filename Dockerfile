# ============================================================
# Etapa 1: build de Angular 18 (configuracion production)
# ============================================================
FROM node:20-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npx ng build --configuration production

# ============================================================
# Etapa 2: nginx sirviendo el bundle estatico
# (builder "browser" => dist/frontend-pedidos360, sin subcarpeta /browser)
# ============================================================
FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/frontend-pedidos360 /usr/share/nginx/html

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
