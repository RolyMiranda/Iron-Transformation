# Despliegue externo fácil

La forma recomendada para servidores fuera de Replit es **Docker Compose**.
El paquete levanta automáticamente:

- PostgreSQL con volumen persistente
- API Express
- Frontend React compilado y servido por Nginx
- Proxy `/api` en el mismo dominio, sin CORS manual
- Almacenamiento local persistente para las imágenes
- Migración del esquema al iniciar el API

Si ya tienes PostgreSQL administrado, puedes usarlo en lugar del contenedor
editando `DATABASE_URL` en `.env`. El servicio local `db` seguirá definido en
Compose pero el API usará la URL externa; puedes quitarlo de
`docker-compose.yml` si quieres evitar levantar ese contenedor.

## Requisitos

- Un servidor Linux con Docker Engine y el plugin Docker Compose
- Un dominio apuntando al servidor (opcional; primero puede probarse con la IP)
- Al menos 2 GB de RAM para el build inicial

Instalación de Docker en Ubuntu/Debian:

```bash
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker "$USER"
newgrp docker
```

## Primer despliegue

Desde la raíz del proyecto:

```bash
chmod +x scripts/*.sh
./scripts/deploy.sh
```

Si descargaste el ZIP, el flujo completo es:

```bash
unzip iron-transformation-deployable.zip
cd iron-transformation
chmod +x scripts/*.sh
./scripts/deploy.sh
```

El script crea `.env`, genera secretos aleatorios y construye los contenedores.
Si no configuras `ADMIN_PASSWORD`, genera una contraseña de administrador y la
muestra una sola vez: guárdala antes de cerrar la terminal.

Por defecto el sitio queda en:

```text
http://IP_DEL_SERVIDOR/
```

Si el puerto 80 está ocupado, edita `.env`:

```env
APP_PORT=8080
```

y vuelve a ejecutar:

```bash
./scripts/deploy.sh
```

## Dominio y HTTPS

El Compose sirve HTTP. Para producción con dominio, coloca Cloudflare Proxy,
Caddy o Nginx del sistema delante del puerto configurado y termina TLS allí.
El contenedor interno ya deja todo el tráfico de aplicación en un solo origen.

## Actualizar el proyecto

Después de copiar nuevos archivos o hacer `git pull`:

```bash
./scripts/update.sh
```

Las migraciones se aplican automáticamente al arrancar el API porque
`DB_MIGRATE_ON_START=true`.

## Reseñas y contacto telefónico

Las solicitudes de reseña se crean con un enlace privado y se comparten manualmente
por el canal que el cliente haya elegido. Las llamadas y los mensajes se gestionan
manualmente desde Google Voice; la aplicación no automatiza envíos ni estados
telefónicos.

## Backups y restauración

```bash
./scripts/backup.sh
./scripts/restore.sh backups/iron-transformation-YYYYMMDD-HHMMSS.sql
```

La base de datos está en `postgres_data` y las imágenes subidas en
`uploads_data`. No borres esos volúmenes durante una actualización.

## Configurar IA

Puedes dejar las claves vacías y configurarlas desde **Admin → Conexiones**.
También puedes definirlas antes del primer arranque en `.env`:

```env
GROQ_API_KEY=
OPENAI_API_KEY=
ANTHROPIC_API_KEY=
GEMINI_API_KEY=
```

## Comandos útiles

```bash
./scripts/logs.sh
docker compose ps
docker compose restart
docker compose down              # detiene sin borrar datos
docker compose down -v           # BORRA PostgreSQL e imágenes; evitar salvo reinstalación
```

## Notas

- El almacenamiento local Docker se activa con `STORAGE_PROVIDER=local` y no
  afecta al almacenamiento administrado de Replit.
- No subas `.env` al repositorio.
- El archivo `.env.example` no contiene claves reales; úsalo como plantilla.
- Si usas un servicio externo de PostgreSQL, reemplaza `DATABASE_URL` en el
  servicio `api` y puedes retirar el servicio `db`.