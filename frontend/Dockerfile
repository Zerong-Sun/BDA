FROM node:22-alpine AS build
WORKDIR /app
ARG VITE_API_BASE=/api/v2
ENV VITE_API_BASE=$VITE_API_BASE
COPY frontend/package.json frontend/package-lock.json ./
# Fail loudly on lockfile drift instead of silently falling back to `npm install`.
RUN npm ci
COPY frontend .
RUN npm run build

FROM nginx/nginx-unprivileged:1.30.7-alpine
# 1.30.7 fixes the Alpine nginx CVEs still present in 1.30.6-r1.
# apk upgrade picks up later Alpine library patches before the next image refresh.
USER root
RUN apk update && apk upgrade --no-cache
COPY nginx/frontend.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
USER 101
EXPOSE 8080
