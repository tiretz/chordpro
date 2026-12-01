# Stage 1: Build the Angular app
FROM node:24-alpine AS build

WORKDIR /app

RUN npm install --global pnpm@12.25.1

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY frontend/package.json ./frontend/package.json
RUN pnpm install --frozen-lockfile

COPY frontend ./frontend
RUN rm -rf frontend/node_modules && ln -s ../node_modules frontend/node_modules
RUN pnpm --filter chordpro build

# Stage 2: Serve the app with NGINX
FROM nginx:alpine

RUN rm /etc/nginx/conf.d/default.conf
COPY frontend/nginx.conf /etc/nginx/conf.d

COPY --from=build /app/frontend/dist/chordpro/browser /usr/share/nginx/html

RUN find /usr/share/nginx/html/styles -type f -exec chmod 644 {} \;

# Expose port 80
EXPOSE 80

# Start NGINX server
CMD ["nginx", "-g", "daemon off;"]