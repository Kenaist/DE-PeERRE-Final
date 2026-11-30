/*
  DE-PeERRE - Parte 4
  Cambios de la Parte 4 para una base de datos creada antes:
    - columna ultimo_login (fecha del ultimo inicio de sesion) en Usuarios
    - una sola resena por usuario en cada destino
  Correr en SSMS (F5) conectado con autenticacion de Windows.
*/

USE DE_PeERRE;
GO

IF COL_LENGTH('dbo.Usuarios', 'ultimo_login') IS NULL
    ALTER TABLE dbo.Usuarios ADD ultimo_login DATETIME2 NULL;
GO

-- Si alguien tenia dos resenas del mismo lugar, dejo solo la mas nueva.
DELETE r FROM dbo.Resenas r
WHERE EXISTS (
    SELECT 1 FROM dbo.Resenas r2
    WHERE r2.id_usuario = r.id_usuario AND r2.id_destino = r.id_destino AND r2.id_resena > r.id_resena
);
GO

IF NOT EXISTS (SELECT 1 FROM sys.key_constraints WHERE name = 'UQ_Resenas_usuario_destino')
    ALTER TABLE dbo.Resenas ADD CONSTRAINT UQ_Resenas_usuario_destino UNIQUE (id_usuario, id_destino);
GO

PRINT 'Cambios de la Parte 4 listos.';
GO
