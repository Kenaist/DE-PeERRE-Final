/*
  DE-PeERRE - Login de SQL Server para la API (driver tedious)
  Autor: Kenai R. Caraballo Oliveras

  Lo necesito porque Smart App Control de Windows bloquea el driver nativo
  msnodesqlv8, y el driver tedious no soporta autenticacion de Windows.

  ANTES de correrlo: cambia LA_CLAVE_QUE_ESCOJAS por tu propia contrasena
  (minimo 8 caracteres, con mayuscula, minuscula y numero) y pon la misma
  en DB_PASSWORD del archivo .env.

  Correr en SSMS (F5) conectado con autenticacion de Windows.
*/

USE master;
GO

IF NOT EXISTS (SELECT 1 FROM sys.server_principals WHERE name = 'depeerre_app')
    CREATE LOGIN depeerre_app WITH PASSWORD = 'LA_CLAVE_QUE_ESCOJAS', CHECK_POLICY = ON;
GO

USE DE_PeERRE;
GO

IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE name = 'depeerre_app')
    CREATE USER depeerre_app FOR LOGIN depeerre_app;
GO

-- Solo puede leer y escribir datos (no puede borrar tablas ni cambiar la BD).
ALTER ROLE db_datareader ADD MEMBER depeerre_app;
ALTER ROLE db_datawriter ADD MEMBER depeerre_app;
GO

PRINT 'Login depeerre_app listo.';
GO
