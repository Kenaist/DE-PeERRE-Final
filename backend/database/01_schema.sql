/*
  DE-PeERRE - Parte 2
  Esquema de la base de datos (SQL Server / T-SQL)
  Autor: Kenai R. Caraballo Oliveras

  Crea la base de datos y las 5 tablas con sus llaves y restricciones.
  Se puede volver a correr porque borra las tablas antes de crearlas.

  Para correrlo:
    - SSMS: abrir y presionar F5.
    - Consola: sqlcmd -S localhost\SQLEXPRESS -E -i 01_schema.sql
*/

IF DB_ID('DE_PeERRE') IS NULL
    CREATE DATABASE DE_PeERRE;
GO

USE DE_PeERRE;
GO

-- Borro las tablas hijas antes que las padres (por las llaves foraneas).
IF OBJECT_ID('dbo.Resenas',   'U') IS NOT NULL DROP TABLE dbo.Resenas;
IF OBJECT_ID('dbo.Destinos',  'U') IS NOT NULL DROP TABLE dbo.Destinos;
IF OBJECT_ID('dbo.Categorias','U') IS NOT NULL DROP TABLE dbo.Categorias;
IF OBJECT_ID('dbo.Contacto',  'U') IS NOT NULL DROP TABLE dbo.Contacto;
IF OBJECT_ID('dbo.Usuarios',  'U') IS NOT NULL DROP TABLE dbo.Usuarios;
GO

-- Usuarios
CREATE TABLE dbo.Usuarios (
    id_usuario     INT            IDENTITY(1,1) NOT NULL,
    nombre         NVARCHAR(100)  NOT NULL,
    email          NVARCHAR(150)  NOT NULL,
    password_hash  NVARCHAR(255)  NOT NULL,
    rol            NVARCHAR(20)    NOT NULL CONSTRAINT DF_Usuarios_rol DEFAULT ('usuario'),
    fecha_registro DATETIME2       NOT NULL CONSTRAINT DF_Usuarios_fecha DEFAULT (SYSDATETIME()),
    ultimo_login   DATETIME2       NULL,
    CONSTRAINT PK_Usuarios       PRIMARY KEY (id_usuario),
    CONSTRAINT UQ_Usuarios_email  UNIQUE (email),
    CONSTRAINT CK_Usuarios_rol    CHECK (rol IN ('usuario', 'admin'))
);
GO

-- Categorias
CREATE TABLE dbo.Categorias (
    id_categoria INT           IDENTITY(1,1) NOT NULL,
    nombre       NVARCHAR(50)  NOT NULL,
    CONSTRAINT PK_Categorias       PRIMARY KEY (id_categoria),
    CONSTRAINT UQ_Categorias_nombre UNIQUE (nombre)
);
GO

-- Destinos (recurso principal del CRUD).
-- lat_lon guarda "latitud,longitud" como texto (ej. 18.0869,-67.1912).
CREATE TABLE dbo.Destinos (
    id_destino   INT            IDENTITY(1,1) NOT NULL,
    id_categoria INT            NOT NULL,
    nombre       NVARCHAR(100)  NOT NULL,
    descripcion  NVARCHAR(MAX)  NOT NULL,
    lat_lon      NVARCHAR(100)  NULL,
    imagen       NVARCHAR(MAX)  NULL,  -- foto opcional (data:image/...;base64)
    activo      BIT            NOT NULL CONSTRAINT DF_Destinos_activo DEFAULT (1),
    fecha_creado DATETIME2       NOT NULL CONSTRAINT DF_Destinos_fecha DEFAULT (SYSDATETIME()),
    CONSTRAINT PK_Destinos PRIMARY KEY (id_destino),
    CONSTRAINT FK_Destinos_Categorias FOREIGN KEY (id_categoria)
        REFERENCES dbo.Categorias (id_categoria) ON DELETE NO ACTION
);
GO

-- Contacto
CREATE TABLE dbo.Contacto (
    id_mensaje INT           IDENTITY(1,1) NOT NULL,
    nombre     NVARCHAR(100) NOT NULL,
    email      NVARCHAR(150) NOT NULL,
    mensaje    NVARCHAR(MAX) NOT NULL,
    fecha      DATETIME2      NOT NULL CONSTRAINT DF_Contacto_fecha DEFAULT (SYSDATETIME()),
    CONSTRAINT PK_Contacto PRIMARY KEY (id_mensaje)
);
GO

-- Resenas (rating de 1 a 5). Relaciona Usuarios con Destinos.
CREATE TABLE dbo.Resenas (
    id_resena  INT           IDENTITY(1,1) NOT NULL,
    id_usuario INT           NOT NULL,
    id_destino INT           NOT NULL,
    rating     TINYINT       NOT NULL,
    comentario NVARCHAR(MAX) NULL,
    fecha      DATETIME2      NOT NULL CONSTRAINT DF_Resenas_fecha DEFAULT (SYSDATETIME()),
    CONSTRAINT PK_Resenas          PRIMARY KEY (id_resena),
    CONSTRAINT CK_Resenas_rating   CHECK (rating BETWEEN 1 AND 5),
    CONSTRAINT UQ_Resenas_usuario_destino UNIQUE (id_usuario, id_destino),
    CONSTRAINT FK_Resenas_Usuarios FOREIGN KEY (id_usuario)
        REFERENCES dbo.Usuarios (id_usuario) ON DELETE NO ACTION,
    CONSTRAINT FK_Resenas_Destinos FOREIGN KEY (id_destino)
        REFERENCES dbo.Destinos (id_destino) ON DELETE CASCADE
);
GO

PRINT 'Esquema DE_PeERRE creado.';
GO
