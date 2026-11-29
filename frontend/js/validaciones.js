// Validaciones del lado del cliente.
// Son para darle al usuario mensajes claros ANTES de enviar. No reemplazan las
// validaciones de la API (Parte 2): el servidor vuelve a validar todo.
// Cada funcion devuelve un objeto { campo: 'mensaje de error' }. Si esta vacio, todo bien.

const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// "18.0869,-67.1912" -> { lat: 18.0869, lon: -67.1912 }  (o null si esta mal)
function parsearLatLon(texto) {
    const m = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(texto || '');
    if (!m) return null;
    const lat = Number(m[1]);
    const lon = Number(m[2]);
    if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
    return { lat, lon };
}

function validarLargo(errores, campo, valor, min, max, nombreBonito, femenino) {
    if (!valor) {
        errores[campo] = `${nombreBonito} es ${femenino ? 'obligatoria' : 'obligatorio'}.`;
    } else if (valor.length < min) {
        errores[campo] = `${nombreBonito} debe tener al menos ${min} caracteres.`;
    } else if (valor.length > max) {
        errores[campo] = `${nombreBonito} no puede pasar de ${max} caracteres.`;
    }
}

const Validar = {
    destino(d) {
        const e = {};
        if (!idSeguro(d.id_categoria)) e.id_categoria = 'Selecciona una categoría.';
        validarLargo(e, 'nombre', d.nombre, 3, 100, 'El nombre');
        validarLargo(e, 'descripcion', d.descripcion, 10, 2000, 'La descripción', true);
        if (d.lat_lon && !parsearLatLon(d.lat_lon)) {
            e.lat_lon = 'Usa el formato latitud,longitud. Ejemplo: 18.0869,-67.1912';
        }
        return e;
    },

    login(d) {
        const e = {};
        if (!d.email) e.email = 'Escribe tu correo.';
        else if (!REGEX_EMAIL.test(d.email)) e.email = 'El correo no tiene un formato válido (ej. nombre@correo.com).';
        if (!d.password) e.password = 'Escribe tu contraseña.';
        return e;
    },

    registro(d) {
        const e = {};
        validarLargo(e, 'nombre', d.nombre, 2, 100, 'El nombre');
        if (!d.email) e.email = 'Escribe tu correo.';
        else if (!REGEX_EMAIL.test(d.email)) e.email = 'El correo no tiene un formato válido (ej. nombre@correo.com).';
        if (!d.password) e.password = 'Escribe una contraseña.';
        else if (d.password.length < 6) e.password = 'La contraseña debe tener al menos 6 caracteres.';
        else if (!/[A-Za-z]/.test(d.password) || !/\d/.test(d.password)) e.password = 'Usa letras y números en la contraseña.';
        if (d.password && d.password2 !== d.password) e.password2 = 'Las contraseñas no coinciden.';
        return e;
    },

    resena(d) {
        const e = {};
        const r = Number(d.rating);
        if (!Number.isInteger(r) || r < 1 || r > 5) e.rating = 'Escoge de 1 a 5 estrellas.';
        if (d.comentario && d.comentario.length > 500) e.comentario = 'El comentario no puede pasar de 500 caracteres.';
        return e;
    },

    contacto(d) {
        const e = {};
        validarLargo(e, 'nombre', d.nombre, 2, 100, 'El nombre');
        if (!d.email) e.email = 'Escribe tu correo.';
        else if (!REGEX_EMAIL.test(d.email)) e.email = 'El correo no tiene un formato válido (ej. nombre@correo.com).';
        validarLargo(e, 'mensaje', d.mensaje, 10, 1000, 'El mensaje');
        return e;
    }
};

// Lee los campos de un form y les quita espacios al principio y final.
// (La contraseña no se recorta, se deja como la escribio el usuario.)
function leerForm($form) {
    const datos = {};
    $form.serializeArray().forEach(({ name, value }) => {
        datos[name] = name.startsWith('password') ? value : value.trim();
    });
    return datos;
}

// Pinta los errores debajo de cada campo y marca el input en rojo.
function mostrarErroresForm($form, errores, enfocar) {
    $form.find('.campo-error').text('');
    $form.find('.invalido').removeClass('invalido').removeAttr('aria-invalid');

    let primero = null;
    Object.keys(errores).forEach((campo) => {
        if (!/^[a-z0-9_]+$/i.test(campo)) return; // por si acaso, solo nombres simples
        const $input = $form.find(`[name="${campo}"]`);
        $input.addClass('invalido').attr('aria-invalid', 'true');
        $form.find(`[data-error-de="${campo}"]`).text(errores[campo]);
        if (!primero && $input.length) primero = $input;
    });

    if (enfocar !== false && primero) primero.first().trigger('focus');
    return Object.keys(errores).length === 0;
}

// La API devuelve { detalles: [{campo, mensaje}] } cuando falla una validacion (400).
// Lo convierto al mismo formato para mostrarlo en los campos.
function erroresDeApi(error) {
    const errores = {};
    (error.detalles || []).forEach((d) => {
        if (d && d.campo) errores[d.campo] = d.mensaje;
    });
    return errores;
}

// Despues del primer intento de enviar, valida mientras el usuario escribe.
function validarEnVivo($form, funcionValidar) {
    $form.on('input change', 'input, select, textarea', () => {
        if ($form.data('intentado')) {
            mostrarErroresForm($form, funcionValidar(leerForm($form)), false);
        }
    });
}
