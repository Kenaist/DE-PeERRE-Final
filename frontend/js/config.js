// Configuracion del front-end.
// La pagina y la API estan en el mismo servidor, por eso la ruta es relativa
// (sirve igual en http://localhost:3000 y en la URL publica de Azure).
const CONFIG = {
    API_URL: '/api',
    TIMEOUT_MS: 70000       // Azure SQL gratis se duerme y la primera vez tarda en despertar
};
