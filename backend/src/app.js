// Configuracion de Express: seguridad, middlewares, rutas, front-end y errores.
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');

const config = require('./config');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const { revisarOrigen } = require('./middleware/csrf');

const authRoutes = require('./routes/auth');
const destinosRoutes = require('./routes/destinos');
const categoriasRoutes = require('./routes/categorias');
const contactoRoutes = require('./routes/contacto');
const resenasRoutes = require('./routes/resenas');
const usuariosRoutes = require('./routes/usuarios');

const app = express();

// Azure pone un proxy delante que es el que maneja el HTTPS. Con esto Express
// sabe que la conexion original fue https (req.secure) y la IP real del usuario.
app.set('trust proxy', 1);
app.disable('x-powered-by');

// Si alguien entra por http en produccion lo mando a https.
if (config.produccion) {
  app.use((req, res, next) => {
    if (req.secure) return next();
    res.redirect(301, `https://${req.headers.host}${req.originalUrl}`);
  });
}

// Headers de seguridad con helmet (CSP, HSTS, nosniff, frame, referrer, etc.).
app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: false,
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", 'https://cdnjs.cloudflare.com'],
      styleSrc: ["'self'"],
      imgSrc: ["'self'", 'data:'],
      connectSrc: ["'self'"],
      frameSrc: ['https://www.openstreetmap.org'],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      frameAncestors: ["'none'"],
      ...(config.produccion ? { upgradeInsecureRequests: [] } : {}),
    },
  },
  // HSTS solo en produccion (en localhost no hay https)
  strictTransportSecurity: config.produccion ? { maxAge: 31536000, includeSubDomains: true } : false,
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
}));

// CORS: el front y la API estan en el mismo dominio, asi que por defecto no se
// deja a ningun otro sitio. Si hace falta, se agregan en CORS_ORIGINS.
app.use(cors({
  origin: (origin, cb) => cb(null, !origin || config.corsOrigins.includes(origin)),
  credentials: true,
}));

app.use(express.json({ limit: '2mb' })); // 2mb por la imagen opcional de los destinos
app.use(cookieParser());
app.use(morgan(config.produccion ? 'combined' : 'dev'));

// Las peticiones que cambian datos tienen que venir de mi propio sitio.
app.use('/api', revisarOrigen);

// Chequeo rapido de que la BD responde.
app.get('/api/health', async (req, res, next) => {
  try {
    const { getPool } = require('./db');
    await getPool();
    res.json({ ok: true, estado: 'saludable', bd: 'conectada' });
  } catch (e) {
    next(e);
  }
});

// Info de la API.
app.get('/api', (req, res) => {
  res.json({
    ok: true,
    api: 'DE-PeERRE API',
    version: '2.0.0',
    autor: 'Kenai R. Caraballo Oliveras',
    documentacion: 'Ver README.md del repositorio',
  });
});

// Rutas de la API.
app.use('/api/auth', authRoutes);
app.use('/api/destinos', destinosRoutes);
app.use('/api/categorias', categoriasRoutes);
app.use('/api/contacto', contactoRoutes);
app.use('/api/resenas', resenasRoutes);
app.use('/api/usuarios', usuariosRoutes);

// El mismo servidor entrega el front-end (carpeta frontend). Asi la pagina y la
// API quedan en el mismo dominio con un solo certificado HTTPS.
// El HTML, CSS y JS se revisan en cada visita (si no cambiaron el servidor responde
// 304 y no se vuelven a bajar), asi nadie se queda con una version vieja despues de
// publicar cambios. Las fotos si se guardan un dia en el navegador.
app.use(express.static(path.join(__dirname, '..', '..', 'frontend'), {
  dotfiles: 'deny',
  setHeaders: (res, archivo) => {
    if (/\.(jpe?g|png|webp|svg|ico)$/i.test(archivo)) {
      res.setHeader('Cache-Control', 'public, max-age=86400');
    } else {
      res.setHeader('Cache-Control', 'no-cache');
    }
  },
}));

// 404 y manejo de errores (van al final).
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
