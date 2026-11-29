# DE-PeERRE

Pagina de turismo responsable en Puerto Rico. Muestra destinos (playas,
montanas, cultura y eco-turismo), deja que los usuarios escriban resenas y
que el administrador maneje los destinos (crear, editar y borrar).

Es el proyecto final del curso COMP2051 (Universidad Interamericana, Recinto de Ponce).

- Autor: Kenai R. Caraballo Oliveras
- Pagina publicada: https://depeerre-kenai.azurewebsites.net
- Licencia: MIT (ver `LICENSE` y `RECURSOS.md`)

## Tecnologias

| Parte | Que use |
|---|---|
| Front-end | HTML, CSS, JavaScript y jQuery (AJAX con JSON) |
| Back-end | Node.js 24 con Express |
| Base de datos | SQLite en la pagina publicada, SQL Server en mi computadora (Parte 2) |
| Seguridad | helmet, cookies HttpOnly, token anti-CSRF, bcrypt, JWT, rate limit |
| Hosting | Azure App Service (Linux, plan gratis F1) con HTTPS |

## Estructura

```
DE-PeERRE-Final/
  backend/
    database/     scripts de SQL Server (Parte 2) y sqlite/ (Parte 4)
    scripts/      setup-db.js (crea la BD en SQL Server con sqlcmd)
    src/
      server.js   arranca el servidor
      app.js      Express: seguridad, rutas y el front-end
      config.js   lee y revisa las variables de entorno
      db.js       conexion a SQL Server o SQLite
      middleware/ auth.js, csrf.js, errorHandler.js
      routes/     auth, destinos, categorias, resenas, contacto
      utils/      validaciones y errores
    tests/        test-api.js y test-seguridad.js
  frontend/
    index.html
    css/ js/ img/
  docs/           informe, checklist de seguridad, presentacion y evidencia
  .env.example    variables que hay que configurar
  package.json
```

El mismo servidor de Express entrega la API (`/api/...`) y la pagina
(`/`). Asi todo queda en un solo dominio con HTTPS.

## Correrlo en tu computadora

Solo hace falta Node.js 22.13 o mas nuevo (yo use Node 24).

```
npm install
copy .env.example .env
```

En el `.env` hay que poner un `JWT_SECRET`. Se puede generar con:

```
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Despues:

```
npm start
```

y abrir http://localhost:3000

Con `DB_CLIENT=sqlite` (lo que viene en el `.env.example`) la base de datos
se crea sola la primera vez en `data/depeerre.db`, con las mismas tablas y
datos de prueba de la Parte 2. No hay que instalar nada mas.

Usuarios de prueba en local:

| Email | Contrasena | Rol |
|---|---|---|
| admin@depeerre.com | Admin123 | admin |
| demo@depeerre.com | Demo1234 | usuario |

En la pagina publicada la contrasena del admin es otra (no esta en el repositorio).
La cuenta demo si funciona igual para probar como usuario normal.

### Usar SQL Server (como en la Parte 2)

1. En SSMS correr (F5) `backend/database/01_schema.sql`, `02_seed.sql` y
   `03_login_app.sql` (este crea el login `depeerre_app`, cambiale la contrasena).
2. Activar TCP/IP en el puerto 1433 en SQL Server Configuration Manager.
3. En el `.env` poner `DB_CLIENT=mssql` y llenar `DB_USER` y `DB_PASSWORD`.

Las rutas son las mismas para las dos bases de datos. `db.js` adapta las
consultas de SQL Server a SQLite (quita `dbo.` y cambia `OUTPUT` por `RETURNING`).

## Variables de entorno

Ninguna clave esta en el codigo. En local van en el `.env` (que esta en el
`.gitignore`) y en Azure en Configuracion > Variables de entorno.

| Variable | Para que sirve |
|---|---|
| NODE_ENV | `production` en Azure. Activa HTTPS obligatorio, HSTS y cookies Secure |
| PORT | Puerto (Azure lo pone solo) |
| DB_CLIENT | `sqlite` o `mssql` |
| SQLITE_PATH | Donde se guarda el archivo de SQLite (en Azure `/home/data/depeerre.db`) |
| DB_SERVER, DB_PORT, DB_DATABASE, DB_USER, DB_PASSWORD | Solo para SQL Server |
| JWT_SECRET | Clave para firmar las sesiones (minimo 32 caracteres en produccion) |
| JWT_EXPIRES_IN | Cuanto dura la sesion (2h) |
| CORS_ORIGINS | Otros dominios que pueden usar la API (vacio = ninguno) |
| SEED_ADMIN_PASSWORD | Contrasena del admin cuando se crea la BD por primera vez |

## Como lo publique en Azure

Con Azure CLI y mi cuenta de Azure for Students:

```
az group create -n rg-depeerre -l westus
az appservice plan create -g rg-depeerre -n plan-depeerre-westus -l westus --is-linux --sku F1
az webapp create -g rg-depeerre -p plan-depeerre-westus -n depeerre-kenai --runtime "NODE:24-lts" --https-only true
az webapp config set -g rg-depeerre -n depeerre-kenai --min-tls-version 1.2 --ftps-state Disabled --startup-file "npm start"
az webapp update -g rg-depeerre -n depeerre-kenai --client-affinity-enabled false
az webapp config appsettings set -g rg-depeerre -n depeerre-kenai --settings NODE_ENV=production DB_CLIENT=sqlite SQLITE_PATH=/home/data/depeerre.db JWT_SECRET=... SEED_ADMIN_PASSWORD=... SCM_DO_BUILD_DURING_DEPLOYMENT=true
tar -a -c -f app.zip package.json package-lock.json backend frontend
az webapp deploy -g rg-depeerre -n depeerre-kenai --src-path app.zip --type zip
```

Azure corre `npm install` y despues `npm start`. La carpeta `/home` de App
Service no se borra cuando el servidor se reinicia, por eso la BD de SQLite va ahi.

Primero intente usar Azure SQL (SQL Server en la nube), pero mi suscripcion de
estudiante solo deja 5 regiones y en 4 no aceptaban servidores nuevos. En la
unica que funciono (Chile Central) no existe la base de datos gratis, asi que
use SQLite para no pagar.

## Endpoints

| Metodo | Ruta | Que hace | Quien |
|---|---|---|---|
| POST | /api/auth/register | Crear cuenta | publico |
| POST | /api/auth/login | Iniciar sesion (pone la cookie) | publico |
| GET | /api/auth/me | Quien tiene la sesion abierta | publico |
| POST | /api/auth/logout | Cerrar sesion | publico |
| GET | /api/categorias | Listar categorias | publico |
| POST | /api/categorias | Crear categoria | admin |
| GET | /api/destinos | Listar (?categoria= ?activo=) | publico |
| GET | /api/destinos/:id | Un destino | publico |
| GET | /api/destinos/categoria/:id | Destinos de una categoria | publico |
| POST | /api/destinos | Crear destino | admin |
| PUT | /api/destinos/:id | Editar destino | admin |
| DELETE | /api/destinos/:id | Borrar destino | admin |
| GET | /api/resenas | Listar resenas (?destino=) | publico |
| POST | /api/resenas | Escribir resena | usuario |
| DELETE | /api/resenas/:id | Borrar resena | admin |
| POST | /api/contacto | Mandar mensaje | publico |
| GET | /api/contacto | Ver mensajes | admin |
| GET | /api/health | Ver si la BD responde | publico |

Las rutas de usuario y admin necesitan la cookie de sesion y, si cambian
datos (POST, PUT, DELETE), el header `X-CSRF-Token` con el token que da el login.

## Pruebas

Con el servidor prendido:

```
npm run test:api
npm run test:seguridad
```

Contra la pagina publicada (poniendo antes la contrasena del admin):

```
$env:ADMIN_PASSWORD="..."
node backend/tests/test-api.js https://depeerre-kenai.azurewebsites.net
node backend/tests/test-seguridad.js https://depeerre-kenai.azurewebsites.net
```

`test-api.js` prueba el CRUD completo (15 pruebas) y `test-seguridad.js`
prueba HTTPS, headers, cookies, CSRF, inyeccion SQL, XSS y permisos.
Con `--rate-limit` tambien prueba el limite de intentos de login (bloquea la IP 15 minutos).
Los resultados y las capturas estan en `docs/evidencia`.

## Seguridad

El checklist completo con evidencia esta en `docs/Checklist de Seguridad - DE-PeERRE.pdf`.
En resumen: HTTPS obligatorio con HSTS y TLS 1.2 minimo, sesion en cookie
`HttpOnly`, `Secure` y `SameSite=Strict`, token anti-CSRF, consultas
parametrizadas, escape de HTML y CSP contra XSS, contrasenas con bcrypt,
limite de intentos de login y variables de entorno fuera de GitHub.
