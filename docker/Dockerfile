# One build context, two runtime targets:
#   docker compose build api  -> Node/Express API
#   docker compose build web  -> Nginx static frontend
FROM node:22-bookworm-slim AS build

WORKDIR /app
RUN npm install --global pnpm@10.15.1

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY artifacts/api-server/package.json artifacts/api-server/package.json
COPY artifacts/iron-transformation/package.json artifacts/iron-transformation/package.json
COPY artifacts/mockup-sandbox/package.json artifacts/mockup-sandbox/package.json
COPY lib/api-client-react/package.json lib/api-client-react/package.json
COPY lib/api-spec/package.json lib/api-spec/package.json
COPY lib/api-zod/package.json lib/api-zod/package.json
COPY lib/db/package.json lib/db/package.json
COPY lib/object-storage-web/package.json lib/object-storage-web/package.json
COPY scripts/package.json scripts/package.json

RUN pnpm install --frozen-lockfile

COPY . .

# The API bundle reads the DB workspace source while building. Generate its
# declarations first so clean external builds do not use stale declarations.
RUN pnpm exec tsc -p lib/db/tsconfig.json
RUN pnpm --filter @workspace/api-server run build
RUN PORT=21321 BASE_PATH=/ NODE_ENV=production \
    pnpm --filter @workspace/iron-transformation run build

FROM build AS api
ENV NODE_ENV=production
ENV PORT=8080
WORKDIR /app
COPY docker/api-entrypoint.sh /usr/local/bin/api-entrypoint
RUN chmod +x /usr/local/bin/api-entrypoint
EXPOSE 8080
ENTRYPOINT ["api-entrypoint"]

FROM nginx:1.27-alpine AS web
COPY --from=build /app/artifacts/iron-transformation/dist/public /usr/share/nginx/html
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80