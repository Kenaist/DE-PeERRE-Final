// Funciones de ayuda que uso en todas las pantallas:
//  - escapar() para evitar XSS
//  - Sesion (datos del usuario y token anti-CSRF en sessionStorage)
//  - Estados de la UI: cargando, error, vacio, toast y ventana de confirmar

// Escapar HTML
// Todo lo que viene de la API (o lo que escribe el usuario) pasa por aqui antes de
// meterlo en el HTML. Asi si alguien guarda "<script>..." se ve como texto y no se ejecuta.
function escapar(valor) {
    if (valor === null || valor === undefined) return '';
    return String(valor)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// Para ids que van en links (#/destino/5): me aseguro que sea un numero entero.
function idSeguro(valor) {
    const n = Number(valor);
    return Number.isInteger(n) && n > 0 ? n : 0;
}

function formatearFecha(iso) {
    if (!iso) return '';
    const fecha = new Date(iso);
    if (isNaN(fecha)) return '';
    return fecha.toLocaleDateString('es-PR', { year: 'numeric', month: 'long', day: 'numeric' });
}

function estrellas(rating) {
    const n = Math.max(0, Math.min(5, Math.round(Number(rating) || 0)));
    return '★'.repeat(n) + '☆'.repeat(5 - n);
}

// Quita acentos y pone en minuscula (para buscar y para escoger la imagen).
function normalizar(texto) {
    return String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function esImagenValida(valor) {
    return typeof valor === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(valor);
}

// Achica la foto que escoge el admin antes de mandarla a la API (max 1200px de ancho).
// Devuelve un texto data:image/jpeg;base64,... para mandarlo en el JSON.
function reducirImagen(archivo) {
    return new Promise((resolve, reject) => {
        const lector = new FileReader();
        lector.onerror = () => reject(new Error('No se pudo leer la imagen.'));
        lector.onload = () => {
            const img = new Image();
            img.onerror = () => reject(new Error('El archivo no es una imagen válida.'));
            img.onload = () => {
                const escala = Math.min(1, 1200 / img.width);
                const canvas = document.createElement('canvas');
                canvas.width = Math.round(img.width * escala);
                canvas.height = Math.round(img.height * escala);
                const ctx = canvas.getContext('2d');
                ctx.fillStyle = '#ffffff'; // por si el png tiene fondo transparente
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

                let calidad = 0.8;
                let resultado = canvas.toDataURL('image/jpeg', calidad);
                while (resultado.length > 1400000 && calidad > 0.4) {
                    calidad -= 0.15;
                    resultado = canvas.toDataURL('image/jpeg', calidad);
                }
                if (resultado.length > 1400000) reject(new Error('La imagen es muy pesada, prueba con otra.'));
                else resolve(resultado);
            };
            img.src = lector.result;
        };
        lector.readAsDataURL(archivo);
    });
}

// Escoge una foto (de las de la Parte 1) segun el nombre o la categoria del destino.
function imagenDe(destino) {
    // si el admin le subio una foto, uso esa (solo si es una imagen en base64 de verdad)
    if (esImagenValida(destino.imagen)) return destino.imagen;

    const nombre = normalizar(destino.nombre);
    const porNombre = [
        ['cabezas', 'cabezas-san-juan.jpeg'],
        ['buye', 'playa-buye.jpeg'],
        ['jaboncillo', 'playa-jaboncillo.jpg'],
        ['adjuntas', 'adjuntas.jpeg'],
        ['ponce', 'iglesia-ponce.jpeg'],
        ['san juan', 'iglesia-ponce.jpeg'],
        ['fajardo', 'playa-fajardo.jpeg'],
        ['cayey', 'bosque-cayey.jpg']
    ];
    for (const [clave, img] of porNombre) {
        if (nombre.includes(clave)) return 'img/' + img;
    }
    const categoria = normalizar(destino.categoria);
    if (categoria.includes('playa')) return 'img/playa-fajardo.jpeg';
    if (categoria.includes('montan')) return 'img/adjuntas.jpeg';
    if (categoria.includes('cultura')) return 'img/iglesia-ponce.jpeg';
    return 'img/bosque-cayey.jpg';
}

// Sesion
// En la Parte 4 el JWT ya no lo guardo yo: la API lo pone en una cookie HttpOnly
// que JavaScript no puede leer. Aqui solo guardo el nombre, el rol, cuando expira
// y el token anti-CSRF (que hay que mandar en cada POST/PUT/DELETE).
// OJO: el rol aqui es solo para mostrar u ocultar botones; quien de verdad
// protege las rutas es la API (revisa la cookie en cada request).
const Sesion = {
    CLAVE: 'depeerre_sesion',

    guardar(resp) {
        const datos = {
            csrf: resp.csrfToken,
            expira: resp.expira,
            usuario: { id: resp.usuario.id, nombre: resp.usuario.nombre, rol: resp.usuario.rol }
        };
        sessionStorage.setItem(this.CLAVE, JSON.stringify(datos));
    },

    obtener() {
        try {
            const datos = JSON.parse(sessionStorage.getItem(this.CLAVE));
            if (!datos || !datos.csrf) return null;
            if (Date.now() >= datos.expira) {
                this.cerrar();
                return null;
            }
            return datos;
        } catch (e) {
            return null;
        }
    },

    cerrar() {
        sessionStorage.removeItem(this.CLAVE);
    },

    estaLogueado() {
        return this.obtener() !== null;
    },

    idUsuario() {
        const s = this.obtener();
        return s ? Number(s.usuario.id) : 0;
    },

    esAdmin() {
        const s = this.obtener();
        return s !== null && s.usuario.rol === 'admin';
    }
};


// Estados de la pantalla
function htmlCargando(texto) {
    return `<div class="estado estado-cargando" role="status">
                <span class="spinner" aria-hidden="true"></span>
                <p>${escapar(texto || 'Cargando...')}</p>
            </div>`;
}

// Muestra un error con boton de "Reintentar" (si se pasa la funcion).
function mostrarError($contenedor, error, reintentar) {
    const $caja = $(`<div class="estado estado-error" role="alert">
                        <p class="estado-titulo"></p>
                        <p class="estado-detalle"></p>
                     </div>`);
    $caja.find('.estado-titulo').text(error.mensaje || 'Ocurrió un error.');
    $caja.find('.estado-detalle').text(error.status ? `Código HTTP: ${error.status}` : 'Sin respuesta del servidor');
    if (typeof reintentar === 'function') {
        $('<button type="button" class="btn btn-primario">Reintentar</button>')
            .on('click', reintentar)
            .appendTo($caja);
    }
    $contenedor.empty().append($caja);
}

function htmlVacio(texto) {
    return `<div class="estado estado-vacio"><p>${escapar(texto)}</p></div>`;
}

// Mensaje flotante abajo. tipo: 'exito' | 'error' | 'info'
let timerToast = null;
function avisar(texto, tipo) {
    const $toast = $('#toast');
    $toast.removeClass('exito error info visible').addClass(tipo || 'info').text(texto);
    // pequeno delay para que se vea la animacion
    setTimeout(() => $toast.addClass('visible'), 10);
    clearTimeout(timerToast);
    timerToast = setTimeout(() => $toast.removeClass('visible'), 4000);
}

// Ventana de confirmacion. Devuelve una promesa con true/false.
function confirmar(titulo, texto, textoBoton) {
    return new Promise((resolve) => {
        const dialogo = document.getElementById('dialogo-confirmar');
        $('#dialogo-titulo').text(titulo);
        $('#dialogo-texto').text(texto);
        $('#dialogo-aceptar').text(textoBoton || 'Aceptar');

        function cerrar(valor) {
            $('#dialogo-aceptar, #dialogo-cancelar').off('click');
            $(dialogo).off('cancel');
            dialogo.close();
            resolve(valor);
        }

        $('#dialogo-aceptar').on('click', () => cerrar(true));
        $('#dialogo-cancelar').on('click', () => cerrar(false));
        $(dialogo).on('cancel', (e) => { e.preventDefault(); cerrar(false); }); // tecla Esc
        dialogo.showModal();
        $('#dialogo-cancelar').trigger('focus'); // por defecto el foco en Cancelar
    });
}

// Pone el boton en modo "cargando" para que no le den doble click.
function botonCargando($boton, cargando, texto) {
    if (cargando) {
        $boton.data('texto-original', $boton.text());
        $boton.prop('disabled', true).addClass('cargando').text(texto || 'Enviando...');
    } else {
        $boton.prop('disabled', false).removeClass('cargando').text($boton.data('texto-original'));
    }
}

// Caja de error/exito arriba de un formulario.
function mensajeForm($caja, texto, tipo) {
    if (!texto) {
        $caja.removeClass('error exito').addClass('oculto').text('');
        return;
    }
    $caja.removeClass('oculto error exito').addClass(tipo).text(texto);
}
