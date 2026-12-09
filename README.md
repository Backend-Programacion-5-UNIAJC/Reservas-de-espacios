# Reserva de espacios

API REST y frontend para gestionar cursos, instructores y matrículas, además de consultar espacios institucionales y reservarlos por intervalos de fecha y hora. El estudiante puede matricularse mientras haya cupo y gestionar sus propias matrículas.

## Equipo

Distribución de módulos acordada para el proyecto:

- **Erick Santiago Carmona Gonzalez** (`@ErickG-21`): autenticación, roles y gestión de instructores, interfaz frontend.
- **Jaider Javier Angulo Riascos** (`@jjavierangulo`): cursos, matrículas, cupos y reglas de datos.
- **Daniel Ramiro Imbachi** (`@DANIEL98dr`): espacios, reservas, documentación y pruebas.

## Enlaces de entrega

- Repositorio: https://github.com/Backend-Programacion-5-UNIAJC/Reservas-de-espacios
- API en Render: pendiente de crear y verificar el servicio (`https://reserva-espacios-api.onrender.com`).
- Documentación Swagger: `https://reserva-espacios-api.onrender.com/api-docs` después del despliegue.
- Swagger local: `http://localhost:3000/api-docs`.
- Frontend en Render: pendiente de crear y verificar el servicio (`https://reserva-espacios-web.onrender.com`).
- Frontend local: `http://localhost:5500` (ver los comandos de inicio).

## Tecnologías

Node.js 22, TypeScript estricto, Express 5, PostgreSQL 16, Prisma, Zod, JWT, bcrypt, Jest, Supertest y Docker Compose.

## Inicio desde cero

Requiere Node.js 22, npm, Docker Desktop y Python 3 para servir el frontend (o la extensión Live Server de VS Code). Desde PowerShell, en la raíz del repositorio:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
notepad .env
```

En `.env`, cambia `JWT_SECRET` por una clave aleatoria privada y configura `ADMIN_EMAIL` y `ADMIN_PASSWORD` para la cuenta administradora local. Luego, en la misma terminal:

```powershell
npm ci
docker compose up -d postgres
npx prisma migrate deploy
npx prisma generate
npm run seed
npm run build
npm start
```

La API queda en `http://localhost:3000`. En una segunda terminal de PowerShell, inicia el frontend:

```powershell
python -m http.server 5500 --directory frontend
```

Abre `http://localhost:5500`. Para ejecutar base de datos y API en Docker en lugar de `npm start`, detén el servidor local de API y ejecuta `docker compose up --build`.

## Variables de entorno

| Variable | Uso | Ejemplo local |
|---|---|---|
| `DATABASE_URL` | Conexión de la API a PostgreSQL | `postgresql://academia:academia123@localhost:5433/academia_db` |
| `DATABASE_URL_TEST` | Base aislada de pruebas; debe terminar en `_test` | `postgresql://academia:academia123@localhost:5433/academia_db_test` |
| `JWT_SECRET` | Firma de tokens; usa una clave privada en producción | Reemplaza el valor de `.env.example` |
| `ADMIN_EMAIL` | Correo de la cuenta administradora creada por el seed | `admin@example.edu` |
| `ADMIN_PASSWORD` | Contraseña local de la cuenta administradora | Define una clave privada en `.env` |
| `CORS_ORIGIN` | Orígenes web permitidos, separados por coma | `http://localhost:5500,http://127.0.0.1:5500` |
| `PORT` | Puerto HTTP | `3000` |

No publiques `.env`, contraseñas ni claves reales. `.env.example` contiene solo valores de desarrollo.

## Cuentas demo

`npm run seed` se puede ejecutar varias veces y crea tres espacios de ejemplo y una cuenta para cada rol. Las cuentas `USER`, `STUDENT` e `INSTRUCTOR` usan la contraseña `ReservasDemo123!`; configura `ADMIN_EMAIL` y `ADMIN_PASSWORD` en `.env` para crear o actualizar el administrador. El seed actualiza la contraseña del administrador cada vez que se ejecuta.

| Rol | Correo | Contraseña |
|---|---|---|
| USER | `usuario@reservas.test` | `ReservasDemo123!` |
| STUDENT | `estudiante@reservas.test` | `ReservasDemo123!` |
| INSTRUCTOR | `instructor@reservas.test` | `ReservasDemo123!` |
| Administrador | El valor de `ADMIN_EMAIL` | El valor de `ADMIN_PASSWORD` |

No uses las credenciales demo en un entorno público.

## Pruebas y compilación

Con Docker Desktop encendido:

```powershell
docker compose up -d postgres
npm test
npm run build
```

Las pruebas usan una base separada cuyo nombre termina en `_test`; el script comprueba ese sufijo y prepara las migraciones. `npm run test:unit` ejecuta solo las pruebas unitarias, sin PostgreSQL.

## Rutas principales

| Método | Ruta | Acceso |
|---|---|---|
| `GET` | `/health` | Público |
| `POST` | `/auth/register` | Público; crea rol `STUDENT` y su perfil |
| `POST` | `/auth/login` | Público; máximo 10 intentos fallidos por IP cada 15 minutos |
| `GET` | `/auth/me` | Usuario autenticado |
| `GET` | `/courses?search=&page=&limit=` | Público; cursos y cupos ocupados |
| `GET` | `/courses/:id` | Público |
| `POST` | `/courses` | `INSTRUCTOR` o `ADMIN`; el instructor crea cursos a su nombre |
| `PATCH` | `/courses/:id` | Instructor propietario o `ADMIN` |
| `DELETE` | `/courses/:id` | Instructor propietario o `ADMIN`; solo si no existen matrículas |
| `POST` | `/enrollments` | `STUDENT`; se matricula si hay cupo |
| `GET` | `/enrollments/mine` | `STUDENT`; solo sus matrículas |
| `PATCH` | `/enrollments/:id/cancel` | `STUDENT`; solo puede cancelar sus matrículas |
| `GET` | `/enrollments/course/:id` | Instructor propietario o `ADMIN` |
| `GET` | `/instructors?search=&page=&limit=` | `ADMIN` |
| `POST` | `/instructors` | `ADMIN`; crea cuenta `INSTRUCTOR` con la contraseña temporal definida en el formulario |
| `PATCH` | `/instructors/:id` | `ADMIN` |
| `DELETE` | `/instructors/:id` | `ADMIN`; solo si no tiene cursos ni actividad relacionada |
| `GET` | `/spaces?search=&page=&limit=` | Público; busca por código, nombre y ubicación, con paginación |
| `GET` | `/spaces/:id` | Público |
| `POST` | `/spaces` | `ADMIN` |
| `PATCH` | `/spaces/:id` | `ADMIN` |
| `DELETE` | `/spaces/:id` | `ADMIN`; solo si no existen reservas |
| `POST` | `/reservations` | Usuario autenticado |
| `GET` | `/reservations/mine` | Usuario autenticado; solo sus reservas |
| `PATCH` | `/reservations/:id/cancel` | Propietario de la reserva o `ADMIN` |
| `GET` | `/reservations/space/:id` | `ADMIN`; reservas confirmadas del espacio |

Todos los errores tienen el formato `{ "error": { "code", "message", "details" } }`. Los códigos están en [docs/codigos-de-error.md](docs/codigos-de-error.md); Swagger publica el contrato en `/api-docs`.

## Regla de negocio

Una reserva requiere un espacio activo, una fecha de inicio futura y una fecha final posterior al inicio. No se permiten intervalos que se crucen con otra reserva confirmada del mismo espacio; dos intervalos contiguos sí se permiten. La comprobación y creación ocurren en una transacción que bloquea la fila del espacio, para que solicitudes simultáneas no reserven dos veces el mismo horario. Cada usuario solo puede cancelar sus propias reservas; `ADMIN` puede gestionar espacios y consultar o cancelar reservas.

## Frontend

El frontend ofrece registro de estudiantes, login, catálogo de cursos con matrícula y cancelación propia, y espacios. El estudiante ve únicamente los módulos de cursos y espacios; sus matrículas aparecen dentro de Cursos y sus reservas dentro de Espacios. `ADMIN` gestiona instructores y cursos; instructores gestionan sus propios cursos. Al crear un instructor, el administrador debe compartirle por un canal seguro el correo y la contraseña temporal ingresados; el sistema no envía correos. Para publicarlo en otro dominio, configura `window.API_URL` antes de cargar `frontend/config.js` con la URL HTTPS de la API y agrega el dominio del frontend a `CORS_ORIGIN`.

## Estructura

```text
.
├── .github/workflows/ci.yml
├── docs/codigos-de-error.md
├── frontend/
├── prisma/ (schema, migraciones y seed)
├── src/
│   ├── controllers/
│   ├── docs/
│   ├── errors/
│   ├── lib/
│   ├── middlewares/
│   ├── repositories/
│   ├── routes/
│   ├── schemas/
│   └── services/
└── tests/ (unitarias e integración)
```

Las migraciones históricas de academia se conservan para no borrar datos existentes; los endpoints de cursos e instructores usan esas tablas existentes.

## Publicación y entrega

El archivo [`render.yaml`](render.yaml) define la base PostgreSQL, la API Docker y el frontend estático para Render. Para desplegar:

1. Sube el proyecto a GitHub e inicia sesión en [Render](https://dashboard.render.com).
2. Selecciona **New > Blueprint**, conecta este repositorio y confirma la creación de los tres servicios.
3. En la configuración inicial, define `ADMIN_EMAIL` y `ADMIN_PASSWORD` como credenciales de prueba. Render genera `JWT_SECRET` y conecta la base mediante `DATABASE_URL`.
4. Copia la URL externa de PostgreSQL que muestra Render y, desde PowerShell en la raíz del proyecto, ejecuta el seed contra esa base. Reemplaza los valores entre comillas; no compartas ni guardes la URL externa en Git:

   ```powershell
   $env:DATABASE_URL = "URL-EXTERNA-DE-POSTGRES-DE-RENDER"
   $env:ADMIN_EMAIL = "admin@reservas.test"
   $env:ADMIN_PASSWORD = "ReservasAdminDemo123!"
   npm run seed
   Remove-Item Env:DATABASE_URL, Env:ADMIN_EMAIL, Env:ADMIN_PASSWORD
   ```

5. Verifica `https://reserva-espacios-api.onrender.com/health` y `https://reserva-espacios-api.onrender.com/api-docs`; abre también el frontend.
6. Si Render asigna dominios distintos a los indicados en el Blueprint, actualiza `CORS_ORIGIN` de la API y la URL generada en la configuración de frontend, y vuelve a desplegar.

El seed crea las cuentas de prueba de `USER`, `STUDENT` e `INSTRUCTOR` y crea el administrador con los valores de entorno indicados. La contraseña del administrador de este ejemplo es solo para la demostración; usa una distinta si el servicio va a contener datos reales.

Las URLs anteriores son las esperadas por los nombres del Blueprint, no enlaces activos hasta que se complete la publicación. Los servicios gratuitos de Render pueden entrar en reposo y su base de datos gratuita tiene límites de retención; consulta el plan vigente antes de usarlo con datos reales. No cargues datos personales ni uses contraseñas personales en el entorno de demostración.