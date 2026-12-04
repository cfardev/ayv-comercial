# ayv-comercial

Monorepo (**Turborepo** + **pnpm**) con backoffice en React y API en NestJS para una distribuidora de electrodomésticos y productos para el hogar. Convenciones del repo: [AGENTS.md](AGENTS.md).

## Requisitos

- **Node.js** compatible con el proyecto y **pnpm** (versión en [`package.json`](package.json): `packageManager`).
- **Docker** + **Docker Compose v2** si quieres PostgreSQL local vía compose (opcional si ya tienes Postgres instalado).

## PostgreSQL con Docker Compose

En la raíz del repo:

```bash
docker compose up -d
```

Con los valores por defecto del compose y de [`.env.example`](.env.example), la URL de conexión es:

`postgresql://ayv:ayv@localhost:5433/ayv`

Copia `.env.example` a `.env` y ajusta `POSTGRES_*` y `DATABASE_URL` si cambias usuario, contraseña o nombre de base. Para borrar datos locales: `docker compose down -v`.

## Desarrollo

```bash
pnpm install
pnpm prisma:generate
pnpm prisma:migrate   # aplica las migraciones a la base de DATABASE_URL
pnpm prisma:seed      # opcional: datos de prueba (borra todo, ver abajo)
pnpm dev
```

`pnpm dev` ejecuta las tareas `dev` de los workspaces vía Turborepo: la API en `http://localhost:4000/api` y el cliente Vite en `http://localhost:5173`.

Para probar el modo producción en local (el cliente compilado y la documentación servidos por la API en el puerto 4000):

```bash
pnpm start
```

Antes de dar por terminado un cambio: `pnpm run verify` (typecheck + lint + build + test).

## Documentación

- **API**: con la API corriendo, abre [`/docs`](http://localhost:4000/docs). Es una página estática ([`docs/index.html`](docs/index.html)) con cada endpoint, su permiso, ejemplos de petición y respuesta y errores comunes. En producción `/docs` es pública: no pongas secretos ni datos reales.
- **Plan de construcción**: [`specs/`](specs/README.md) (tablero, specs de dominio, roles y reglas de negocio, y un ticket por archivo).

## Datos de prueba (seed)

`pnpm prisma:seed` **borra todas las tablas** y crea datos base: un usuario por rol, 5 marcas, 2 proveedores y 10 productos con existencias en 0. Las dos bodegas y el contador de facturas los crea la migración inicial, no el seed. Nunca lo corras contra producción sin acordarlo antes.

| Usuario | Rol | Contraseña |
|---------|-----|------------|
| `admin` | Administrador | `Ayv12345` |
| `vendedor` | Vendedor | `Ayv12345` |
| `inventario` | Encargado de inventario | `Ayv12345` |
| `facturador` | Facturador | `Ayv12345` |

Mientras el login siga siendo por correo, cada usuario tiene además el correo `<usuario>@ayv.test`.
