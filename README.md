# DE-PeERRE

DE-PeERRE es una página de turismo responsable en Puerto Rico. Puedes ver
playas, montañas, lugares de cultura y de eco-turismo, leer lo que otros
opinan y dejar tu propia reseña. El administrador es el que añade, edita y
borra los destinos.

Lo hice como proyecto final de COMP2051 en la Inter de Ponce.

Página publicada: https://depeerre-kenai.azurewebsites.net

Autor: Kenai R. Caraballo Oliveras

## Cómo está hecho

El front-end es HTML, CSS y jQuery, y pide todo a la API con AJAX. La API
está hecha en Node.js con Express. El mismo servidor entrega la página y la
API, así todo queda en un solo dominio con HTTPS.

En mi computadora uso SQL Server, como en la Parte 2. En Azure uso SQLite
porque mi cuenta de estudiante no me dejó crear SQL Server gratis. Las rutas
son las mismas para las dos; se escoge con la variable `DB_CLIENT`.

Las carpetas más importantes son:

- `backend/src`: el servidor, las rutas y la seguridad
- `backend/database`: los scripts de la base de datos
- `backend/tests`: las pruebas
- `frontend`: la página
- `docs`: el informe, el checklist de seguridad, la presentación y las capturas

## Correrlo en tu computadora

Necesitas Node.js 22.13 o más nuevo. Después:

```
npm install
copy .env.example .env
```

Abre el `.env` y ponle un valor largo a `JWT_SECRET`. Lo puedes generar así:

```
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Y para arrancar:

```
npm start
```

La página abre en http://localhost:3000. La base de datos se crea sola la
primera vez con datos de prueba, no hay que instalar nada más.

Los datos de prueba traen una cuenta de administrador y una de usuario
normal. Sus contraseñas están en el comentario de arriba de
`backend/database/02_seed.sql` y solo sirven en tu computadora. La página
publicada tiene otra contraseña de admin que no está en el repositorio.

Si prefieres usar SQL Server, corre en SSMS los archivos `01_schema.sql`,
`02_seed.sql` y `03_login_app.sql` de `backend/database`, y en el `.env`
pon `DB_CLIENT=mssql` con tu usuario y contraseña.

## Variables de entorno

Ninguna clave está en el código. En tu computadora van en el `.env` (que
no se sube a GitHub) y en Azure están en la configuración del App Service.
Todas están explicadas en `.env.example`.

## La API

Todo está en `/api` y responde en JSON. El recurso principal es
`/api/destinos`, que tiene el CRUD completo: cualquiera puede ver los
destinos, pero solo el admin puede crear, editar y borrar. También están
`/api/resenas`, `/api/categorias`, `/api/contacto` y `/api/auth` para
registrarse, entrar y salir.

Para crear, editar o borrar hay que tener la sesión abierta y mandar el
header `X-CSRF-Token` con el token que da el login.

## Seguridad

- La página solo funciona con HTTPS. Si entras por http te manda a https.
- La sesión va en una cookie `HttpOnly`, `Secure` y `SameSite=Strict`.
- Hay un token anti-CSRF para todo lo que cambia datos.
- Las consultas usan parámetros, así que no se puede hacer inyección SQL.
- Todo lo que viene de la base de datos se escapa antes de mostrarlo, y la CSP no deja correr scripts metidos en la página.
- Las contraseñas se guardan con bcrypt.
- Después de 10 intentos de login seguidos te bloquea 15 minutos.

El checklist completo con la evidencia está en `docs`.

## Pruebas

Con el servidor prendido puedes correr:

```
npm run test:api
npm run test:seguridad
```

La primera prueba el CRUD y la segunda la seguridad. También se pueden
correr contra la página publicada pasando la URL al final del comando.

## Cómo lo publiqué

Lo subí a Azure App Service (plan gratis, Linux con Node 24) usando Azure
CLI: creé la app, activé "Solo HTTPS", puse las variables de entorno y subí
el código en un zip con `az webapp deploy`. Azure corre `npm install` y
`npm start` solo.

## Licencia

El código tiene licencia MIT. Las fotos de los destinos las tomé yo y no
entran en esa licencia. Lo que usé de otros está en `RECURSOS.md`.
