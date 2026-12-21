# syntax=docker/dockerfile:1
# Athleet web admin: builds the Vite app, then serves it with nginx, which also proxies /api to the backend
# so the refresh cookie stays same-origin. Build from the web folder:  docker build -t athleet-web web

# ---- Build ----
FROM node:20-alpine AS build
WORKDIR /src
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci
COPY . .
RUN npm run build

# ---- Run ----
FROM nginx:1.27-alpine
# Where nginx sends /api requests. The nginx image fills ${API_UPSTREAM} into the template at start.
ENV API_UPSTREAM=http://backend:8080
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /src/dist /usr/share/nginx/html
EXPOSE 80
