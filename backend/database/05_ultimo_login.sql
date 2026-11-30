/*
  DE-PeERRE - Parte 4
  Agrega la columna ultimo_login (fecha del ultimo inicio de sesion) a Usuarios.
  Solo hace falta si la base de datos se creo antes de la Parte 4.
  Correr en SSMS (F5) conectado con autenticacion de Windows.
*/

USE DE_PeERRE;
GO

IF COL_LENGTH('dbo.Usuarios', 'ultimo_login') IS NULL
    ALTER TABLE dbo.Usuarios ADD ultimo_login DATETIME2 NULL;
GO

PRINT 'Columna ultimo_login lista.';
GO
