// Conexion a la base de datos.
// Hay dos opciones y se escoge con DB_CLIENT:
//
//   mssql  -> SQL Server, como en la Parte 2. Es lo que uso en mi computadora.
//             Driver tedious (JavaScript puro, viene con el paquete mssql).
//
//   sqlite -> SQLite (un archivo). Es lo que usa la pagina publicada en Azure,
//             porque Azure for Students no me dejo crear SQL Server gratis en
//             ninguna region permitida. Usa node:sqlite, que ya viene con Node.
//
// Las rutas no cambian: las dos opciones tienen la misma forma
// (pool.request().input(...).query(...)) y las consultas de SQL Server se
// adaptan a SQLite en traducirASqlite(). Los parametros (@nombre) se siguen
// mandando aparte, nunca se pegan dentro del texto de la consulta.
const fs = require('fs');
const path = require('path');

const CLIENTE = (process.env.DB_CLIENT || 'mssql').toLowerCase();

// SQL Server
function poolMssql() {
  const sql = require('mssql');
  const config = {
    server: process.env.DB_SERVER || 'localhost',
    port: Number(process.env.DB_PORT || 1433),
    database: process.env.DB_DATABASE || 'DE_PeERRE',
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    pool: { max: Number(process.env.DB_POOL_MAX || 10), min: 0, idleTimeoutMillis: 30000 },
    options: {
      encrypt: process.env.DB_ENCRYPT === 'true',
      trustServerCertificate: process.env.DB_ENCRYPT !== 'true',
    },
  };
  return new sql.ConnectionPool(config).connect().then((p) => {
    console.log(`Conectado a SQL Server -> ${config.server} / ${config.database}`);
    return p;
  });
}

// SQLite
// Los tipos (sql.Int, sql.NVarChar...) en SQLite no hacen falta, pero las rutas
// los usan, asi que pongo unos que no hacen nada.
const tipoVacio = () => tipoVacio;
const sqlFalso = new Proxy({ MAX: 'MAX' }, { get: (obj, k) => (k in obj ? obj[k] : tipoVacio) });

// Cambia lo que es propio de SQL Server por lo equivalente en SQLite:
//   dbo.Tabla                      -> Tabla
//   OUTPUT INSERTED.x / DELETED.x  -> RETURNING x (al final)
function traducirASqlite(consulta) {
  let s = consulta.replace(/\bdbo\./g, '');
  const output = s.match(/\s+OUTPUT\s+([\s\S]+?)(?=\s+(VALUES|WHERE)\b)/i);
  if (output) {
    const columnas = output[1].replace(/\b(INSERTED|DELETED)\./gi, '').replace(/\s+/g, ' ').trim();
    s = s.replace(output[0], '').replace(/;\s*$/, '') + ` RETURNING ${columnas};`;
  }
  return s;
}

// Codigos de error de SQLite -> los mismos numeros de SQL Server que ya maneja errorHandler.js
function adaptarError(e) {
  if (e.errcode === 2067 || e.errcode === 1555) e.number = 2627; // UNIQUE
  if (e.errcode === 787 || e.errcode === 275) e.number = 547; // FOREIGN KEY o CHECK
  return e;
}

async function poolSqlite() {
  const { DatabaseSync } = require('node:sqlite');
  const archivo = path.resolve(process.env.SQLITE_PATH || path.join(__dirname, '..', '..', 'data', 'depeerre.db'));
  fs.mkdirSync(path.dirname(archivo), { recursive: true });

  const db = new DatabaseSync(archivo);
  db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');

  // La primera vez (BD vacia) creo las tablas y meto los datos de prueba.
  const hayTablas = db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'Usuarios'").get();
  if (!hayTablas) {
    const script = fs.readFileSync(path.join(__dirname, '..', 'database', 'sqlite', 'schema-y-datos.sql'), 'utf8');
    db.exec(script);
    // En la pagina publica el admin no puede tener la contrasena del README.
    if (process.env.SEED_ADMIN_PASSWORD) {
      const hash = require('bcryptjs').hashSync(process.env.SEED_ADMIN_PASSWORD, 10);
      db.prepare("UPDATE Usuarios SET password_hash = @hash WHERE email = 'admin@depeerre.com'").run({ hash });
    }
    console.log('Base de datos SQLite creada con los datos de prueba.');
  }

  // Columna nueva (Parte 4): ultimo inicio de sesion. Si la BD ya existia, la agrego.
  const columnas = db.prepare('PRAGMA table_info(Usuarios)').all().map((c) => c.name);
  if (!columnas.includes('ultimo_login')) db.exec('ALTER TABLE Usuarios ADD COLUMN ultimo_login TEXT;');

  // Una resena por usuario en cada destino (la API tambien lo revisa).
  // Si alguien tenia dos del mismo lugar (de antes de esta regla), dejo la mas nueva.
  const tieneIndice = db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'index' AND name = 'UQ_Resenas_usuario_destino'").get();
  if (!tieneIndice) {
    db.exec(`DELETE FROM Resenas WHERE id_resena NOT IN (
               SELECT MAX(id_resena) FROM Resenas GROUP BY id_usuario, id_destino);
             CREATE UNIQUE INDEX UQ_Resenas_usuario_destino ON Resenas (id_usuario, id_destino);`);
  }

  const pool = {
    request() {
      const params = {};
      const req = {
        input(nombre, tipo, valor) {
          if (typeof valor === 'boolean') valor = Number(valor);
          if (valor instanceof Date) valor = valor.toISOString();
          params[nombre] = valor === undefined ? null : valor;
          return req;
        },
        async query(consulta) {
          const texto = traducirASqlite(consulta);
          // solo mando los parametros que de verdad aparecen en la consulta
          const usados = {};
          for (const [, n] of texto.matchAll(/@(\w+)/g)) if (n in params) usados[n] = params[n];
          try {
            const filas = db.prepare(texto).all(usados);
            for (const f of filas) if ('activo' in f) f.activo = f.activo === 1;
            return { recordset: filas };
          } catch (e) {
            throw adaptarError(e);
          }
        },
        async batch(texto) {
          db.exec(traducirASqlite(texto));
          return { recordset: [] };
        },
      };
      return req;
    },
    async close() {
      db.close();
    },
  };
  console.log(`Usando SQLite -> ${archivo}`);
  return pool;
}

const sql = CLIENTE === 'sqlite' ? sqlFalso : require('mssql');

let poolPromise;

// La primera vez abre la conexion; despues reutiliza la misma.
function getPool() {
  if (!poolPromise) {
    poolPromise = (CLIENTE === 'sqlite' ? poolSqlite() : poolMssql()).catch((err) => {
      poolPromise = undefined;
      console.error('Error al conectar a la BD:', err.message);
      throw err;
    });
  }
  return poolPromise;
}

module.exports = { sql, getPool, traducirASqlite };
