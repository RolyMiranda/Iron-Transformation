# Iron Transformation

Luxury custom iron fabrication website, quote configurator, admin panel, SEO tools, and Sofia AI secretary.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string
- External deployment: `./scripts/deploy.sh` — Docker Compose setup for PostgreSQL, API, Nginx, and persistent local uploads
- External updates: `./scripts/update.sh`; database backup: `./scripts/backup.sh`

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

_Populate as you build — short repo map plus pointers to the source-of-truth file for DB schema, API contracts, theme files, etc._

## Architecture decisions

_Populate as you build — non-obvious choices a reader couldn't infer from the code (3-5 bullets)._

## Product

_Describe the high-level user-facing capabilities of this app once they exist._

## User preferences

- Todo el contenido público debe ser configurable desde administración, sin editar código: imágenes, títulos, descripciones, traducciones, proyectos, categorías, memberships y landings.
- El administrador debe poder agregar o quitar proyectos de cualquier portfolio o landing, crear nuevas categorías/landings cuando corresponda y cambiar la navegación derivada de esas categorías.
- Las descripciones deben poder editarse manualmente y, cuando sea posible, generarse o proponerse con IA para que el administrador las revise antes de publicar.
- Cada landing de servicio debe presentar la mayor cantidad útil de información de su categoría: aplicaciones, beneficios, proceso, materiales/acabados, zonas, proyectos reales, FAQ y contacto.
- Las páginas públicas SEO deben usar URLs limpias sin `/api`; los feeds JSON públicos deben vivir bajo una ruta de datos no indexable y no sustituir las páginas HTML.

## Gotchas

- External Vite builds require `PORT` and `BASE_PATH`; the Dockerfile supplies both.
- Replit uses managed Object Storage; external Docker deployments use `STORAGE_PROVIDER=local` with the `uploads_data` volume.
- Never run `docker compose down -v` unless you intentionally want to delete the database and uploaded files.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
