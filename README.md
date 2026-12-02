# DE-PeERRE

Página de turismo responsable en Puerto Rico. Puedes ver destinos, leer
reseñas y escribir las tuyas. El administrador añade, edita y borra los
destinos. Es mi proyecto final de COMP2051 en la Inter de Ponce.

Página publicada: https://depeerre-kenai.azurewebsites.net

Repositorio: https://github.com/Kenaist/DE-PeERRE-Final

Autor: Kenai R. Caraballo Oliveras

## Cómo está hecho

La página usa HTML, CSS y jQuery, y le pide los datos a una API hecha en
Node.js con Express. El mismo servidor entrega la página y la API.

En mi computadora la base de datos es SQL Server. En Azure uso SQLite,
porque mi cuenta de estudiante no me dejó crear SQL Server gratis.

- `backend`: el servidor, la base de datos y las pruebas
- `frontend`: la página
- `docs`: el informe, el checklist de seguridad y la presentación

## Cómo usarla

No hay que instalar nada. La página ya está publicada, solo hay que abrir
https://depeerre-kenai.azurewebsites.net en el navegador. Cualquiera puede
crear una cuenta desde "Iniciar sesión".

## Correrlo en tu computadora (opcional)

Esto no hace falta para ver ni para evaluar la página. Solo es por si alguien
quiere correr el código en su propia computadora. Necesitas Node.js 22.13 o
más nuevo.

```
npm install
copy .env.example .env
npm start
```

Antes de `npm start`, ponle un valor largo a `JWT_SECRET` en el `.env`.
Después abre http://localhost:3000. La base de datos se crea sola con datos
de prueba, y las contraseñas de prueba están en
`backend/database/02_seed.sql`. Esas solo sirven en tu computadora, la página
publicada usa otras.

## Seguridad

La página funciona solo con HTTPS. La sesión va en una cookie `HttpOnly`,
`Secure` y `SameSite=Strict`, hay un token contra CSRF, las consultas usan
parámetros contra la inyección SQL y todo se escapa antes de mostrarse
contra el XSS. Las claves están en variables de entorno, nunca en el código.

El detalle está en el checklist de seguridad, en `docs`.

## Pruebas

Las pruebas también se pueden correr contra la página publicada, sin
instalar la base de datos (solo hace falta el `npm install`). Antes hay que
poner la contraseña del admin de la página publicada:

```
$env:ADMIN_PASSWORD="..."
node backend/tests/test-api.js https://depeerre-kenai.azurewebsites.net
node backend/tests/test-seguridad.js https://depeerre-kenai.azurewebsites.net
```

Si lo estás corriendo en tu computadora, con el servidor prendido usa
`npm run test:api` y `npm run test:seguridad`.

## Licencia

MIT. Todas las fotos de la página las tomé yo y no entran en esa licencia.
Lo que usé de otros está en `RECURSOS.md`.
