/*
  DE-PeERRE - Parte 3
  Agrega la columna imagen a Destinos (opcional).
  Guarda la foto como texto (data:image/jpeg;base64,...) que manda el front-end
  ya reducida. Si es NULL la pagina usa una de las fotos de la Parte 1.

  Para correrlo:
    sqlcmd -S localhost\SQLEXPRESS -E -i 04_imagen_destinos.sql
*/

USE DE_PeERRE;
GO

IF COL_LENGTH('dbo.Destinos', 'imagen') IS NULL
    ALTER TABLE dbo.Destinos ADD imagen NVARCHAR(MAX) NULL;
GO

PRINT 'Columna imagen lista.';
GO
