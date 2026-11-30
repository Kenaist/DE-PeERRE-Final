# DE-PeERRE

Página de turismo responsable en Puerto Rico. Puedes ver destinos, leer
reseñas y escribir las tuyas. El administrador añade, edita y borra los
destinos. Es mi proyecto final de COMP2051 en la Inter de Ponce.

Página publicada: https://depeerre-kenai.azurewebsites.net

Autor: Kenai R. Caraballo Oliveras

## Cómo está hecho

La página usa HTML, CSS y jQuery, y le pide los datos a una API hecha en
Node.js con Express. El mismo servidor entrega la página y la API.

En mi computadora la base de datos es SQL Server. En Azure uso SQLite,
porque mi cuenta de estudiante no me dejó crear SQL Server gratis.

- `backend`: el servidor, la base de datos y las pruebas
- `frontend`: la página
- `docs`: el informe, el checklist de seguridad y la presentación

## Cómo correrlo

Necesitas Node.js 22.13 o más nuevo.

```
npm install
copy .env.example .env
npm start
```

Antes de `npm start`, ponle un valor largo a `JWT_SECRET` en el `.env`.
Después abre http://localhost:3000. La base de datos se crea sola con datos
de prueba.

Las contraseñas de prueba están en `backend/database/02_seed.sql` y solo
sirven en tu computadora. La página publicada usa otras.

## Seguridad

La página funciona solo con HTTPS. La sesión va en una cookie `HttpOnly`,
`Secure` y `SameSite=Strict`, hay un token contra CSRF, las consultas usan
parámetros contra la inyección SQL y todo se escapa antes de mostrarse
contra el XSS. Las claves están en variables de entorno, nunca en el código.

El detalle está en el checklist de seguridad, en `docs`.

## Pruebas

Con el servidor prendido:

```
npm run test:api
npm run test:seguridad
```

## Licencia

MIT. Lo que usé de otros está en `RECURSOS.md`.
