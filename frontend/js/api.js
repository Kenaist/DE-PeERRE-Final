// Comunicacion con la API usando AJAX de jQuery ($.ajax) y JSON.
// Todas las llamadas pasan por Api.pedir() para:
//   - mandar el token anti-CSRF (header X-CSRF-Token) si hay sesion
//   - convertir los errores a un formato comun { status, mensaje, detalles }
// La sesion (JWT) va sola en la cookie HttpOnly, no la toco desde aqui.

const Api = (function () {

    // Mensajes entendibles para cada tipo de error.
    function construirError(xhr, textoEstado) {
        const resp = xhr.responseJSON || {};
        let mensaje = resp.error;

        if (textoEstado === 'timeout') {
            mensaje = 'El servidor tardó demasiado en responder. Intenta de nuevo.';
        } else if (xhr.status === 0) {
            mensaje = 'No se pudo conectar con el servidor. Revisa tu conexión a internet.';
        } else if (!mensaje) {
            const porCodigo = {
                400: 'Los datos enviados no son válidos.',
                401: 'Necesitas iniciar sesión.',
                403: 'No tienes permiso para hacer esto.',
                404: 'No se encontró lo que buscabas.',
                409: 'Ese dato ya existe.',
                429: 'Demasiados intentos. Espera unos minutos.',
                500: 'Error interno del servidor. Intenta mas tarde.'
            };
            mensaje = porCodigo[xhr.status] || 'Ocurrió un error inesperado.';
        }

        return { status: xhr.status, mensaje: mensaje, detalles: resp.detalles || [] };
    }

    function pedir(metodo, ruta, datos) {
        const headers = {};
        const sesion = Sesion.obtener();
        if (sesion && metodo !== 'GET') headers['X-CSRF-Token'] = sesion.csrf;

        return $.ajax({
            url: CONFIG.API_URL + ruta,
            method: metodo,
            dataType: 'json',
            contentType: 'application/json; charset=utf-8',
            data: datos ? JSON.stringify(datos) : undefined,
            headers: headers,
            timeout: CONFIG.TIMEOUT_MS
        }).then(
            // Exito
            (respuesta) => respuesta,
            // Error
            (xhr, textoEstado) => {
                const error = construirError(xhr, textoEstado);

                // Si la sesion ya no sirve, la cierro y mando al login.
                if (error.status === 401 && sesion && ruta !== '/auth/login' && ruta !== '/auth/me') {
                    Sesion.cerrar();
                    $(document).trigger('sesion:cambio');
                    avisar('Tu sesión expiró. Inicia sesión otra vez.', 'error');
                    sessionStorage.setItem('depeerre_volver', location.hash);
                    location.hash = '#/login';
                }
                throw error; // para que lo agarre el catch de quien llamo
            }
        );
    }

    return {
        get: (ruta) => pedir('GET', ruta),
        post: (ruta, datos) => pedir('POST', ruta, datos),
        put: (ruta, datos) => pedir('PUT', ruta, datos),
        delete: (ruta) => pedir('DELETE', ruta)
    };
})();
