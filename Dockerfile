FROM node:26.15.1-slim@sha256:733cc443cf6497f7bbaa3e522c0367f36a806b53713eae68cbc28bfbc5e8849b AS build
WORKDIR /app
COPY . ./
RUN npm ci && npm run build-artifact

# production environment
FROM nginx/nginx-unprivileged:1.31.10-alpine-slim@sha256:9e566993fed30927f10e31dfceb22912b5390f1d8b475f7a804ae38d9fdeb69c
COPY --from=build /app/packages/pxweb2/dist /usr/share/nginx/html
COPY nginx/conf.d /etc/nginx/conf.d
EXPOSE 8080
CMD ["nginx", "-g", "daemon off;"]
