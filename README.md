# Iron Transformation

Sitio web bilingüe y plataforma administrativa para Iron Transformation, un
estudio de herrería personalizada con base en Clearwater, Florida.

El proyecto incluye:

- Frontend React/Vite con páginas públicas, landings locales y catálogo.
- API Express con PostgreSQL, autenticación administrativa y panel de gestión.
- Cotizaciones, portfolio, mapa público de trabajos reales y contenido SEO.
- Integración preparada para Stripe, Twilio y proveedores de IA.
- Docker Compose para despliegue externo con PostgreSQL, API, Nginx y
  almacenamiento persistente.

## Estructura principal

- `artifacts/iron-transformation/` — aplicación web pública y panel.
- `artifacts/api-server/` — API y servicios del servidor.
- `lib/` — librerías compartidas y tipos generados.
- `docker/` — Dockerfile, Nginx y entrypoint del API.
- `scripts/` — despliegue, actualización, logs y backups.
- `documents/` — documentos entregables del proyecto.
- `README_DEPLOY.md` — manual completo de despliegue externo.

Los archivos originales de `attached_assets/` son material de trabajo/carga y
no forman parte del despliegue Docker; el runtime usa los assets publicados en
`artifacts/*/public`. Por eso no se incluyen en la copia del repositorio.

## Desarrollo local

Requisitos: Node.js, pnpm y PostgreSQL o una instancia compatible.

```bash
pnpm install
pnpm run typecheck
pnpm --filter @workspace/api-server run dev
pnpm --filter @workspace/iron-transformation run dev
```

Las variables necesarias se documentan en `.env.example`. Nunca subas `.env`
ni valores reales de secretos al repositorio.

## Despliegue externo

La ruta recomendada es Docker Compose:

```bash
chmod +x scripts/*.sh
./scripts/deploy.sh
```

Consulta [`README_DEPLOY.md`](README_DEPLOY.md) para requisitos, variables,
dominio y HTTPS, migraciones, Twilio, backups, restauración y actualizaciones.

## Seguridad

- Los secretos deben configurarse mediante variables de entorno.
- `.gitignore` excluye `.env`, dependencias, backups, builds y ZIPs generados.
- Las direcciones privadas y credenciales no deben añadirse al código ni a los
  documentos públicos.
- Antes de publicar, revisa el historial y los archivos staged para confirmar
  que no contengan secretos.