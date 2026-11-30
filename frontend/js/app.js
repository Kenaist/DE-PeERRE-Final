// Archivo principal. Cada pantalla tiene su ruta con # :
//   #/inicio, #/servicios, #/mapa, #/destinos, #/destino/:id, #/nuevo, #/editar/:id,
//   #/confirmacion, #/login, #/contacto
// Los datos de la API siempre se ponen con escapar() o con .text() para evitar XSS.

$(function () {
    const $app = $('#app');

    // Numero de la pantalla actual, para ignorar respuestas que lleguen tarde
    // de una pantalla anterior.
    let vistaActual = 0;
    function nuevaVista() {
        vistaActual++;
        return vistaActual;
    }
    function sigueActiva(id) {
        return id === vistaActual;
    }

    // Router
    const rutas = [
        { patron: /^#\/(inicio|destinos|servicios|mapa)$/, vista: vistaListado, principal: true },
        { patron: /^#\/destino\/(\d+)$/, vista: vistaDetalle },
        { patron: /^#\/nuevo$/, vista: () => vistaFormulario(null), admin: true },
        { patron: /^#\/editar\/(\d+)$/, vista: vistaFormulario, admin: true },
        { patron: /^#\/confirmacion$/, vista: vistaConfirmacion },
        { patron: /^#\/login$/, vista: vistaLogin },
        { patron: /^#\/contacto$/, vista: vistaContacto },
        { patron: /^#\/usuarios$/, vista: vistaUsuarios, admin: true }
    ];

    function router() {
        const hash = location.hash || '#/inicio';
        cerrarMenu();
        marcarNav(hash);

        for (const ruta of rutas) {
            const m = ruta.patron.exec(hash);
            if (!m) continue;

            // Pantallas solo para admin
            if (ruta.admin && !Sesion.esAdmin()) {
                if (!Sesion.estaLogueado()) {
                    sessionStorage.setItem('depeerre_volver', hash);
                    avisar('Inicia sesión como administrador para continuar.', 'info');
                    location.hash = '#/login';
                } else {
                    vistaSinPermiso();
                }
                return;
            }

            if (ruta.principal && sigueActiva(idPaginaPrincipal) && $('#destinos').length) {
                irASeccion(m[1]);
                return;
            }

            ruta.vista(m[1]);
            window.scrollTo({ top: 0, behavior: 'instant' }); // al cambiar de pantalla sube sin animacion
            $app.trigger('focus');
            return;
        }
        vistaNoEncontrada();
    }

    // Nav / sesion
    function pintarNavSesion() {
        const sesion = Sesion.obtener();
        const $li = $('#nav-sesion').empty();

        if (sesion) {
            const $usuario = $('<span class="nav-usuario"></span>')
                .text(`Hola, ${sesion.usuario.nombre}` + (sesion.usuario.rol === 'admin' ? ' (admin)' : ''));
            const $salir = $('<button type="button" class="btn-salir">Salir</button>').on('click', async () => {
                // la API borra la cookie HttpOnly (desde JavaScript no se puede)
                try { await Api.post('/auth/logout'); } catch (e) { /* igual cierro aqui */ }
                Sesion.cerrar();
                pintarNavSesion();
                avisar('Cerraste sesión.', 'info');
                idPaginaPrincipal = -1; // para que se vuelva a pintar sin los botones de admin
                if (location.hash === '#/destinos') router(); // ya estaba ahi, solo repinto
                else location.hash = '#/destinos';
            });
            $li.append($usuario, $salir);
        } else {
            $li.append('<a href="#/login" data-ruta="login">Iniciar sesión</a>');
        }
        $('.solo-admin').toggleClass('oculto', !Sesion.esAdmin());
        marcarNav(location.hash);
    }

    function marcarNav(hash) {
        const ruta = (hash || '').split('/')[1] || 'destinos';
        $('.nav-principal a').removeClass('activo').removeAttr('aria-current');
        $(`.nav-principal a[data-ruta="${ruta === 'destino' ? 'destinos' : ruta}"]`)
            .addClass('activo').attr('aria-current', 'page');
    }

    // Menu hamburguesa (movil)
    $('#hamburger-btn').on('click', function () {
        const abierto = $('#nav-principal').toggleClass('abierto').hasClass('abierto');
        $(this).attr('aria-expanded', String(abierto));
    });
    function cerrarMenu() {
        $('#nav-principal').removeClass('abierto');
        $('#hamburger-btn').attr('aria-expanded', 'false');
    }

    // Contador de caracteres para los textarea con maxlength
    $(document).on('input', 'textarea[maxlength]', function () {
        $(this).closest('.campo-form').find('.contador-chars')
            .text(`${this.value.length}/${this.maxLength}`);
    });

    $(document).on('sesion:cambio', pintarNavSesion);

    // Pagina principal: portada, destinos, servicios y mapa (como la Parte 1).
    // #/inicio, #/destinos, #/servicios y #/mapa abren esta misma pagina y bajan a su seccion.
    let idPaginaPrincipal = -1;
    let categoriasCache = [];

    // La animacion al bajar/subir la pone el CSS (scroll-behavior: smooth).
    function irASeccion(seccion) {
        if (seccion === 'inicio') {
            window.scrollTo(0, 0);
            return;
        }
        const el = document.getElementById(seccion);
        if (el) el.scrollIntoView({ block: 'start' });
    }

    async function vistaListado(seccion) {
        const id = nuevaVista();
        idPaginaPrincipal = id;
        const admin = Sesion.esAdmin();
        let seccionPendiente = seccion && seccion !== 'inicio' ? seccion : null;

        $app.html(`
            <section class="hero">
                <div class="hero-overlay"></div>
                <div class="hero-contenido">
                    <h1>De-PeERRE: Descubre y cuida Puerto Rico</h1>
                    <p>Explora playas, montañas y cultura puertorriqueña mientras viajas de forma responsable
                       y ayudas a proteger nuestro ecosistema.</p>
                    <div class="acciones">
                        <a href="#/destinos" class="btn btn-primario">Explorar destinos</a>
                        <a href="#/servicios" class="btn btn-primario">Viaja responsablemente</a>
                    </div>
                    <p class="hero-nota">Proyecto final creado por <b>Kenai R. Caraballo Oliveras</b>.</p>
                </div>
            </section>

            <section id="destinos" class="seccion">
                <div class="contenedor">
                    <header class="encabezado-pagina">
                        <div>
                            <h2>Destinos destacados de la isla</h2>
                            <p>Puerto Rico lo tiene todo: playas cristalinas, rutas de montaña, festivales
                               culturales y reservas naturales. Elige qué te interesa y empieza a planificar.</p>
                        </div>
                        ${admin ? '<a href="#/nuevo" class="btn btn-primario">Nuevo destino</a>' : ''}
                    </header>

                    <div class="barra-filtros">
                        <div class="filtros" id="filtros" role="group" aria-label="Filtrar por categoría">
                            <button type="button" class="filter-btn activo" data-cat="" aria-pressed="true">Todos</button>
                        </div>
                        <div class="buscador">
                            <label for="buscar" class="sr-only">Buscar destino por nombre</label>
                            <input type="search" id="buscar" placeholder="Buscar por nombre..." maxlength="60" autocomplete="off">
                        </div>
                    </div>

                    <p id="contador" class="contador" aria-live="polite"></p>
                    <div id="zona-destinos">${htmlCargando('Cargando destinos...')}</div>

                    <div class="explorar">
                        <h3>Quieres explorar más la isla ?</h3>
                        <p>Haz clic en la imagen para ir rápidamente al mapa y ver que punto de isla quieres explorar.</p>
                        <a href="#/mapa" class="imagen-mapa">
                            <img src="img/bosque-cayey.jpg" alt="Paisaje del bosque de pinos en Cayey" width="1400" height="788">
                        </a>
                    </div>
                </div>
            </section>

            <section id="servicios" class="seccion seccion-alterna">
                <div class="contenedor">
                    <h2>Servicios y guías para un turismo responsable</h2>
                    <p>El objetivo de De-PeERRE es ayudarte a planificar tu viaje y, al mismo tiempo,
                       recordar que cada experiencia tiene un impacto en la isla.</p>

                    <div class="grid-servicios">
                        <article class="servicio-card">
                            <h3>Planificación de rutas básicas</h3>
                            <p>Sugerencias de combinaciones simples: playa + montaña, fin de semana
                               corto, road trips internos y escapadas familiares.</p>
                            <ul>
                                <li>Listas de lugares por región.</li>
                                <li>Ideas para viajes de 1 a 3 días.</li>
                                <li>Consejos para evitar el sobre-turismo en ciertas zonas.</li>
                            </ul>
                        </article>
                        <article class="servicio-card">
                            <h3>Guía de turismo responsable</h3>
                            <p>Principios y buenas prácticas para cuidar playas, bosques, ríos y
                               comunidades locales.</p>
                            <ul>
                                <li>Llevarse siempre la basura.</li>
                                <li>Usar productos amigables con el ambiente.</li>
                                <li>Respetar la señalización y áreas protegidas.</li>
                            </ul>
                        </article>
                        <article class="servicio-card">
                            <h3>Recursos prácticos</h3>
                            <p>Enlaces y recursos que puedes consultar al planificar tu estadía o
                               escapada por Puerto Rico.</p>
                            <ul>
                                <li>Mapas interactivos y rutas sugeridas.</li>
                                <li>Ideas de actividades según tipo de viajero.</li>
                                <li>Tips de seguridad básica en exteriores.</li>
                            </ul>
                        </article>
                    </div>

                    <aside class="advocacy-box">
                        <h3>Mensaje recordatorio responsable</h3>
                        <p>Puerto Rico no es solo un destino turístico: es nuestro hogar. El propósito
                           de <b>De-PeERRE</b> es motivar a turistas locales y extranjeros a
                           disfrutar la isla sin destruir lo que la hace especial.</p>
                    </aside>
                </div>
            </section>

            <section id="mapa" class="seccion">
                <div class="contenedor mapa-grid">
                    <div>
                        <h2>Cual sera tu proximo destino ?</h2>
                        <p>Usa este mapa como punto de partida para ubicar los destinos que quieres
                           visitar en la isla. Puedes acercar, alejar y moverte por el mapa.</p>
                        <ul>
                            <li>Planifica tus rutas con anticipación.</li>
                            <li>Ten en cuenta el tiempo de viaje entre regiones.</li>
                            <li>Respeta las reglas de tránsito y estacionamiento.</li>
                        </ul>
                    </div>
                    <div class="mapa">
                        <iframe title="Mapa de Puerto Rico" loading="lazy"
                                src="https://www.openstreetmap.org/export/embed.html?bbox=-67.5%2C17.5%2C-65.5%2C19.0&layer=mapnik&marker=18.2208%2C-66.5901"></iframe>
                        <p class="mapa-link">
                            <a href="https://www.openstreetmap.org/#map=9/18.2208/-66.5901" target="_blank" rel="noopener">Ver mapa en pantalla completa</a>
                        </p>
                    </div>
                </div>
            
            </section>`);

        // Si fue a #/servicios o #/mapa, bajo a la seccion cuando ya cargaron las tarjetas
        // (antes no, porque las tarjetas empujan todo para abajo).
        function bajarSiHaceFalta() {
            if (seccionPendiente) {
                irASeccion(seccionPendiente);
                seccionPendiente = null;
            }
        }

        let destinos = [];

        // Categorias (para los botones del filtro)
        try {
            const resp = await Api.get('/categorias');
            if (!sigueActiva(id)) return;
            categoriasCache = resp.data;
            const $filtros = $('#filtros');
            resp.data.forEach((c) => {
                $('<button type="button" class="filter-btn" aria-pressed="false"></button>')
                    .attr('data-cat', idSeguro(c.id_categoria))
                    .text(c.nombre)
                    .appendTo($filtros);
            });
        } catch (e) {
            // Si fallan las categorias igual intento los destinos (solo no habra filtros).
        }

        async function cargarDestinos(idCategoria) {
            const $zona = $('#zona-destinos').html(htmlCargando('Cargando destinos...'));
            $('#contador').text('');
            const params = [];
            if (idCategoria) params.push('categoria=' + encodeURIComponent(idCategoria));
            if (!admin) params.push('activo=true'); // los visitantes solo ven los activos
            try {
                const resp = await Api.get('/destinos' + (params.length ? '?' + params.join('&') : ''));
                if (!sigueActiva(id)) return;
                destinos = resp.data;
                pintarDestinos();
            } catch (error) {
                if (!sigueActiva(id)) return;
                mostrarError($zona, error, () => cargarDestinos(idCategoria));
            }
            bajarSiHaceFalta();
        }

        function pintarDestinos() {
            const texto = normalizar($('#buscar').val());
            const lista = destinos.filter((d) => normalizar(d.nombre).includes(texto));
            const $zona = $('#zona-destinos');

            $('#contador').text(`Mostrando ${lista.length} de ${destinos.length} destino(s)`);

            if (destinos.length === 0) {
                $zona.html(htmlVacio('Todavía no hay destinos en esta categoría.'));
                return;
            }
            if (lista.length === 0) {
                $zona.html(htmlVacio('Ningún destino coincide con tu búsqueda.'));
                return;
            }

            const tarjetas = lista.map((d) => `
                <a class="destino-card" href="#/destino/${idSeguro(d.id_destino)}">
                    <figure>
                        <img src="${escapar(imagenDe(d))}" alt="Foto de ${escapar(d.nombre)}" loading="lazy">
                    </figure>
                    <div class="destino-card-cuerpo">
                        <span class="etiqueta">${escapar(d.categoria)}</span>
                        ${d.activo ? '' : '<span class="etiqueta etiqueta-inactivo">Inactivo</span>'}
                        <h2>${escapar(d.nombre)}</h2>
                        <p>${escapar(recortar(d.descripcion, 120))}</p>
                        <span class="ver-mas">Ver detalle</span>
                    </div>
                </a>`).join('');

            $zona.html(`<div class="grid-destinos">${tarjetas}</div>`);
        }

        // Click en un filtro -> pide a la API solo esa categoria
        $('#filtros').on('click', '.filter-btn', function () {
            $('#filtros .filter-btn').removeClass('activo').attr('aria-pressed', 'false');
            $(this).addClass('activo').attr('aria-pressed', 'true');
            cargarDestinos($(this).attr('data-cat'));
        });

        // Buscar filtra lo que ya se cargo (no llama a la API en cada letra)
        $('#buscar').on('input', pintarDestinos);

        cargarDestinos('');
    }

    function recortar(texto, max) {
        texto = String(texto || '');
        return texto.length > max ? texto.slice(0, max).trim() + '...' : texto;
    }

    // Detalle
    async function vistaDetalle(idTexto) {
        const id = nuevaVista();
        const idDestino = idSeguro(idTexto);

        $app.html(`<section class="seccion"><div class="contenedor" id="zona-detalle">${htmlCargando('Cargando destino...')}</div></section>`);

        let destino;
        try {
            const resp = await Api.get('/destinos/' + idDestino);
            if (!sigueActiva(id)) return;
            destino = resp.data;
        } catch (error) {
            if (!sigueActiva(id)) return;
            if (error.status === 404) {
                $('#zona-detalle').html(`
                    <div class="estado estado-vacio">
                        <p class="estado-titulo">Este destino no existe o fue eliminado.</p>
                        <a href="#/destinos" class="btn btn-primario">Volver a destinos</a>
                    </div>`);
            } else {
                mostrarError($('#zona-detalle'), error, () => vistaDetalle(idTexto));
            }
            return;
        }

        const coords = parsearLatLon(destino.lat_lon);
        const admin = Sesion.esAdmin();

        // El mapa se arma solo con numeros ya validados (no con el texto tal cual).
        let mapa = '<p class="texto-suave">Este destino no tiene coordenadas registradas.</p>';
        if (coords) {
            const d = 0.03;
            const bbox = [coords.lon - d, coords.lat - d, coords.lon + d, coords.lat + d].map((n) => n.toFixed(4)).join('%2C');
            const src = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${coords.lat.toFixed(4)}%2C${coords.lon.toFixed(4)}`;
            mapa = `<div class="mapa"><iframe title="Mapa de ${escapar(destino.nombre)}" src="${src}" loading="lazy"></iframe></div>
                    <p class="texto-suave">Coordenadas: ${coords.lat}, ${coords.lon}</p>`;
        }

        $('#zona-detalle').html(`
            <a href="#/destinos" class="volver">Volver a destinos</a>
            <article class="detalle">
                <div class="detalle-imagen">
                    <img src="${escapar(imagenDe(destino))}" alt="Foto de ${escapar(destino.nombre)}">
                </div>
                <div class="detalle-info">
                    <span class="etiqueta">${escapar(destino.categoria)}</span>
                    ${destino.activo ? '' : '<span class="etiqueta etiqueta-inactivo">Inactivo</span>'}
                    <h1>${escapar(destino.nombre)}</h1>
                    <p class="descripcion">${escapar(destino.descripcion)}</p>
                    <p class="texto-suave">Agregado el ${escapar(formatearFecha(destino.fecha_creado))}</p>
                    ${admin ? `
                    <div class="acciones">
                        <a href="#/editar/${idDestino}" class="btn btn-primario">Editar</a>
                        <button type="button" id="btn-eliminar" class="btn btn-peligro">Eliminar</button>
                    </div>` : ''}
                </div>
            </article>

            <section class="bloque">
                <h2>Ubicación</h2>
                ${mapa}
            </section>

            <section class="bloque" aria-labelledby="titulo-resenas">
                <h2 id="titulo-resenas">Reseñas</h2>
                <div id="zona-resenas">${htmlCargando('Cargando reseñas...')}</div>
                <div id="zona-form-resena"></div>
            </section>`);

        // Eliminar (con confirmacion)
        $('#btn-eliminar').on('click', async function () {
            const ok = await confirmar(
                'Eliminar destino',
                `¿Seguro que quieres eliminar "${destino.nombre}"? También se borran sus reseñas. Esto no se puede deshacer.`,
                'Sí, eliminar'
            );
            if (!ok) return;

            const $btn = $(this);
            botonCargando($btn, true, 'Eliminando...');
            try {
                const resp = await Api.delete('/destinos/' + idDestino);
                guardarUltimaAccion('eliminado', resp.mensaje, { id_destino: idDestino, nombre: destino.nombre, categoria: destino.categoria });
                location.hash = '#/confirmacion';
            } catch (error) {
                botonCargando($btn, false);
                avisar(error.mensaje, 'error');
            }
        });

        cargarResenas(id, idDestino);
    }

    // Lista de resenas del destino. Cada persona puede tener una sola resena por
    // lugar; la suya sale marcada con (tú) y con botones para editarla o borrarla.
    async function cargarResenas(id, idDestino) {
        const $zona = $('#zona-resenas').html(htmlCargando('Cargando reseñas...'));
        try {
            const resp = await Api.get('/resenas?destino=' + idDestino);
            if (!sigueActiva(id)) return;

            const yo = Sesion.idUsuario();
            const mia = resp.data.find((r) => Number(r.id_usuario) === yo) || null;

            if (resp.data.length === 0) {
                $zona.html(htmlVacio('Este destino todavía no tiene reseñas.'));
                pintarFormResena(id, idDestino, null);
                return;
            }

            const admin = Sesion.esAdmin();
            const promedio = resp.data.reduce((suma, r) => suma + Number(r.rating), 0) / resp.data.length;
            const items = resp.data.map((r) => {
                const esMia = mia && r.id_resena === mia.id_resena;
                let botones = '';
                if (esMia) {
                    botones = `<button type="button" class="btn-editar-resena">Editar</button>
                               <button type="button" class="btn-borrar-resena" data-id="${idSeguro(r.id_resena)}" data-usuario="tu">Borrar</button>`;
                } else if (admin) {
                    botones = `<button type="button" class="btn-borrar-resena" data-id="${idSeguro(r.id_resena)}"
                                   data-usuario="${escapar(r.usuario)}">Eliminar</button>`;
                }
                return `
                <li class="resena ${esMia ? 'resena-mia' : ''}">
                    <div class="resena-cabeza">
                        <strong>${escapar(r.usuario)}${esMia ? ' (tú)' : ''}</strong>
                        <span class="estrellas" aria-label="${Number(r.rating)} de 5 estrellas">${estrellas(r.rating)}</span>
                    </div>
                    ${r.comentario ? `<p>${escapar(r.comentario)}</p>` : ''}
                    <div class="resena-pie">
                        <p class="texto-suave">${escapar(formatearFecha(r.fecha))}</p>
                        <div class="resena-botones">${botones}</div>
                    </div>
                </li>`;
            }).join('');

            $zona.html(`
                <p class="promedio"><span class="estrellas">${estrellas(promedio)}</span>
                   ${promedio.toFixed(1)} de 5 (${resp.data.length} ${resp.data.length === 1 ? 'reseña' : 'reseñas'})</p>
                <ul class="lista-resenas">${items}</ul>`);

            // Borrar la mia, o el admin borra la de otra persona
            $zona.find('.btn-borrar-resena').on('click', async function () {
                const $btn = $(this);
                const deQuien = $btn.attr('data-usuario') === 'tu' ? 'tu reseña' : `la reseña de ${$btn.attr('data-usuario')}`;
                const ok = await confirmar('Borrar reseña', `¿Seguro que quieres borrar ${deQuien}? Esto no se puede deshacer.`, 'Sí, borrar');
                if (!ok) return;

                botonCargando($btn, true, 'Borrando...');
                try {
                    await Api.delete('/resenas/' + idSeguro($btn.attr('data-id')));
                    avisar('Reseña borrada.', 'exito');
                    cargarResenas(id, idDestino);
                } catch (error) {
                    botonCargando($btn, false);
                    avisar(error.mensaje, 'error');
                }
            });

            // Editar la mia: el formulario de abajo se llena con lo que escribi
            $zona.find('.btn-editar-resena').on('click', () => {
                pintarFormResena(id, idDestino, mia, true);
                $('#form-resena')[0].scrollIntoView({ block: 'center' });
                $('#form-resena input[name="rating"]:checked').trigger('focus');
            });

            pintarFormResena(id, idDestino, mia);
        } catch (error) {
            if (!sigueActiva(id)) return;
            mostrarError($zona, error, () => cargarResenas(id, idDestino));
        }
    }

    // Formulario de resena.
    //   - sin sesion: aviso para iniciar sesion
    //   - ya tiene resena y no esta editando: aviso de que la puede editar o borrar
    //   - si no: formulario para crear, o para editar si editando = true
    function pintarFormResena(id, idDestino, mia, editando) {
        const $zona = $('#zona-form-resena');

        if (!Sesion.estaLogueado()) {
            $zona.html(`<p class="aviso-login"><a href="#/login" id="link-login-resena">Inicia sesión</a> para dejar una reseña.</p>`);
            $('#link-login-resena').on('click', () => sessionStorage.setItem('depeerre_volver', location.hash));
            return;
        }

        if (mia && !editando) {
            $zona.html('<p class="aviso-login">Ya escribiste una reseña de este lugar. Puedes editarla o borrarla con los botones de tu reseña.</p>');
            return;
        }

        $zona.html(`
            <form id="form-resena" class="form-tarjeta" novalidate>
                <h3>${editando ? 'Editar mi reseña' : 'Escribir una reseña'}</h3>
                <p id="msg-resena" class="mensaje-form oculto" role="alert"></p>

                <fieldset class="campo-form">
                    <legend>Calificación</legend>
                    <div class="rating">
                        ${[5, 4, 3, 2, 1].map((n) => `
                            <input type="radio" id="rating-${n}" name="rating" value="${n}">
                            <label for="rating-${n}" title="${n} estrella(s)">★<span class="sr-only">${n} estrellas</span></label>`).join('')}
                    </div>
                    <p class="campo-error" data-error-de="rating"></p>
                </fieldset>

                <div class="campo-form">
                    <label for="comentario">Comentario (opcional)</label>
                    <textarea id="comentario" name="comentario" rows="3" maxlength="500"></textarea>
                    <span class="contador-chars">0/500</span>
                    <p class="campo-error" data-error-de="comentario"></p>
                </div>

                <div class="acciones">
                    <button type="submit" class="btn btn-primario">${editando ? 'Guardar cambios' : 'Publicar reseña'}</button>
                    ${editando ? '<button type="button" id="btn-cancelar-resena" class="btn btn-secundario">Cancelar</button>' : ''}
                </div>
            </form>`);

        const $form = $('#form-resena');

        // Si estoy editando, lleno el formulario con lo que ya tenia
        if (editando) {
            $form.find(`input[name="rating"][value="${Number(mia.rating)}"]`).prop('checked', true);
            $form.find('#comentario').val(mia.comentario || '').trigger('input');
            $('#btn-cancelar-resena').on('click', () => pintarFormResena(id, idDestino, mia));
        }

        validarEnVivo($form, Validar.resena);

        $form.on('submit', async function (e) {
            e.preventDefault();
            $form.data('intentado', true);
            mensajeForm($('#msg-resena'), '');

            const datos = leerForm($form);
            if (!mostrarErroresForm($form, Validar.resena(datos))) return;

            const cuerpo = { rating: Number(datos.rating), comentario: datos.comentario || null };
            const $btn = $form.find('button[type="submit"]');
            botonCargando($btn, true, editando ? 'Guardando...' : 'Publicando...');
            try {
                if (editando) {
                    await Api.put('/resenas/' + idSeguro(mia.id_resena), cuerpo);
                    avisar('Reseña actualizada.', 'exito');
                } else {
                    await Api.post('/resenas', { id_destino: idDestino, ...cuerpo });
                    avisar('Reseña publicada.', 'exito');
                }
                // Quito el foco de la estrella para que no se quede el cuadrito verde
                if (document.activeElement) document.activeElement.blur();
                cargarResenas(id, idDestino);
            } catch (error) {
                botonCargando($btn, false);
                mostrarErroresForm($form, erroresDeApi(error));
                mensajeForm($('#msg-resena'), error.mensaje, 'error');
                if (error.status === 409) cargarResenas(id, idDestino);
            }
        });
    }

    // Crear / editar
    async function vistaFormulario(idTexto) {
        const id = nuevaVista();
        const idDestino = idTexto ? idSeguro(idTexto) : 0;
        const editando = idDestino > 0;

        $app.html(`<section class="seccion"><div class="contenedor contenedor-angosto" id="zona-form">${htmlCargando('Preparando formulario...')}</div></section>`);

        let destino = { id_categoria: '', nombre: '', descripcion: '', lat_lon: '', activo: true };
        try {
            const pedidos = [Api.get('/categorias')];
            if (editando) pedidos.push(Api.get('/destinos/' + idDestino));
            const [respCat, respDest] = await Promise.all(pedidos);
            if (!sigueActiva(id)) return;
            categoriasCache = respCat.data;
            if (respDest) destino = respDest.data;
        } catch (error) {
            if (!sigueActiva(id)) return;
            mostrarError($('#zona-form'), error, () => vistaFormulario(idTexto));
            return;
        }

        const opciones = categoriasCache.map((c) =>
            `<option value="${idSeguro(c.id_categoria)}">${escapar(c.nombre)}</option>`).join('');

        $('#zona-form').html(`
            <h1>${editando ? 'Editar destino' : 'Nuevo destino'}</h1>

            <form id="form-destino" class="form-tarjeta" novalidate>
                <p id="msg-destino" class="mensaje-form oculto" role="alert"></p>

                <div class="campo-form">
                    <label for="id_categoria">Categoría</label>
                    <select id="id_categoria" name="id_categoria" required>
                        <option value="">Selecciona una categoría</option>
                        ${opciones}
                    </select>
                    <p class="campo-error" data-error-de="id_categoria"></p>
                </div>

                <div class="campo-form">
                    <label for="nombre">Nombre del destino</label>
                    <input type="text" id="nombre" name="nombre" maxlength="100" required
                           placeholder="Ej: Playa Crash Boat, Aguadilla">
                    <p class="campo-error" data-error-de="nombre"></p>
                </div>

                <div class="campo-form">
                    <label for="descripcion">Descripción</label>
                    <textarea id="descripcion" name="descripcion" rows="5" maxlength="2000" required></textarea>
                    <span class="contador-chars">0/2000</span>
                    <p class="campo-error" data-error-de="descripcion"></p>
                </div>

                <div class="campo-form">
                    <label for="lat_lon">Coordenadas (opcional)</label>
                    <input type="text" id="lat_lon" name="lat_lon" maxlength="100" inputmode="decimal"
                           placeholder="18.4572,-67.1620" aria-describedby="ayuda-latlon">
                    <p id="ayuda-latlon" class="ayuda">Formato: latitud,longitud. Sirve para mostrar el mapa.</p>
                    <p class="campo-error" data-error-de="lat_lon"></p>
                </div>

                <div class="campo-form">
                    <label for="imagen">Foto del destino (opcional)</label>
                    <input type="file" id="imagen" name="imagen" accept="image/jpeg,image/png,image/webp"
                           aria-describedby="ayuda-imagen">
                    <p id="ayuda-imagen" class="ayuda">JPG, PNG o WEBP de hasta 8 MB. Si no pones una, se usa una foto según la categoría.</p>
                    <p class="campo-error" data-error-de="imagen"></p>
                    <div id="vista-imagen" class="vista-imagen oculto">
                        <img id="img-previa" alt="Vista previa de la foto del destino">
                        <button type="button" id="quitar-imagen" class="btn btn-secundario">Quitar foto</button>
                    </div>
                </div>

                <div class="campo-form campo-check">
                    <input type="checkbox" id="activo" name="activo" value="1">
                    <label for="activo">Destino activo (visible para los visitantes)</label>
                </div>

                <div class="acciones">
                    <button type="submit" class="btn btn-primario">${editando ? 'Guardar cambios' : 'Crear destino'}</button>
                    <a href="${editando ? '#/destino/' + idDestino : '#/destinos'}" class="btn btn-secundario">Cancelar</a>
                </div>
            </form>`);

        // Lleno los campos con .val() (asi no hay riesgo de XSS con los valores)
        const $form = $('#form-destino');
        $form.find('[name="id_categoria"]').val(destino.id_categoria ? String(destino.id_categoria) : '');
        $form.find('[name="nombre"]').val(destino.nombre || '');
        $form.find('[name="descripcion"]').val(destino.descripcion || '').trigger('input');
        $form.find('[name="lat_lon"]').val(destino.lat_lon || '');
        $form.find('[name="activo"]').prop('checked', !!destino.activo);

        // Foto opcional. imagenActual es la que se va a guardar (null = sin foto propia).
        // En editar solo se manda si el admin la cambio o la quito.
        let imagenActual = esImagenValida(destino.imagen) ? destino.imagen : null;
        let imagenCambio = false;
        let errorImagen = '';
        let procesandoImagen = false;
        const $inputImagen = $('#imagen');

        function pintarImagen() {
            if (imagenActual) $('#img-previa').attr('src', imagenActual);
            else $('#img-previa').removeAttr('src');
            $('#vista-imagen').toggleClass('oculto', !imagenActual);
            $form.find('[data-error-de="imagen"]').text(errorImagen);
            $inputImagen.toggleClass('invalido', !!errorImagen).attr('aria-invalid', errorImagen ? 'true' : null);
        }
        pintarImagen();

        // junta las validaciones normales con la de la foto
        const validarDestino = (datos) => {
            const errores = Validar.destino(datos);
            if (errorImagen) errores.imagen = errorImagen;
            return errores;
        };

        $inputImagen.on('change', async function () {
            const archivo = this.files && this.files[0];
            errorImagen = '';
            if (!archivo) { pintarImagen(); return; }

            if (!['image/jpeg', 'image/png', 'image/webp'].includes(archivo.type)) {
                errorImagen = 'La foto tiene que ser JPG, PNG o WEBP.';
            } else if (archivo.size > 8 * 1024 * 1024) {
                errorImagen = 'La foto no puede pesar más de 8 MB.';
            }
            if (errorImagen) {
                this.value = '';
                pintarImagen();
                return;
            }

            procesandoImagen = true;
            try {
                imagenActual = await reducirImagen(archivo);
                imagenCambio = true;
            } catch (err) {
                errorImagen = err.message;
                this.value = '';
            }
            procesandoImagen = false;
            pintarImagen();
        });

        $('#quitar-imagen').on('click', () => {
            imagenActual = null;
            imagenCambio = true;
            errorImagen = '';
            $inputImagen.val('');
            pintarImagen();
        });

        validarEnVivo($form, validarDestino);

        $form.on('submit', async function (e) {
            e.preventDefault();
            $form.data('intentado', true);
            mensajeForm($('#msg-destino'), '');

            if (procesandoImagen) {
                mensajeForm($('#msg-destino'), 'Espera un momento, se está cargando la foto.', 'error');
                return;
            }

            const datos = leerForm($form);
            const errores = validarDestino(datos);
            if (!mostrarErroresForm($form, errores)) {
                mensajeForm($('#msg-destino'), 'Revisa los campos marcados en rojo.', 'error');
                return;
            }

            const cuerpo = {
                id_categoria: Number(datos.id_categoria),
                nombre: datos.nombre,
                descripcion: datos.descripcion,
                lat_lon: datos.lat_lon || null,
                activo: $form.find('[name="activo"]').is(':checked')
            };
            if (!editando || imagenCambio) cuerpo.imagen = imagenActual;

            const $btn = $form.find('button[type="submit"]');
            botonCargando($btn, true, 'Guardando...');
            try {
                const resp = editando
                    ? await Api.put('/destinos/' + idDestino, cuerpo)
                    : await Api.post('/destinos', cuerpo);
                const cat = categoriasCache.find((c) => c.id_categoria === resp.data.id_categoria);
                guardarUltimaAccion(editando ? 'actualizado' : 'creado', resp.mensaje,
                    Object.assign({}, resp.data, { categoria: cat ? cat.nombre : '' }));
                location.hash = '#/confirmacion';
            } catch (error) {
                botonCargando($btn, false);
                mostrarErroresForm($form, erroresDeApi(error));
                mensajeForm($('#msg-destino'), error.mensaje, 'error');
            }
        });
    }

    // Confirmacion
    function guardarUltimaAccion(tipo, mensaje, destino) {
        sessionStorage.setItem('depeerre_ultima_accion', JSON.stringify({
            tipo, mensaje, fecha: new Date().toISOString(),
            destino: {
                id_destino: destino.id_destino, nombre: destino.nombre, categoria: destino.categoria,
                lat_lon: destino.lat_lon, activo: destino.activo
            }
        }));
    }

    function vistaConfirmacion() {
        nuevaVista();
        let accion = null;
        try {
            accion = JSON.parse(sessionStorage.getItem('depeerre_ultima_accion'));
        } catch (e) { /* nada */ }

        if (!accion) {
            $app.html(`<section class="seccion"><div class="contenedor contenedor-angosto">
                ${htmlVacio('No hay ninguna acción reciente para confirmar.')}
                <p class="centrado"><a href="#/destinos" class="btn btn-primario">Ir a destinos</a></p>
            </div></section>`);
            return;
        }

        const titulos = { creado: 'Destino creado', actualizado: 'Cambios guardados', eliminado: 'Destino eliminado' };
        const d = accion.destino;
        const idD = idSeguro(d.id_destino);

        $app.html(`
            <section class="seccion">
                <div class="contenedor contenedor-angosto">
                    <div class="confirmacion ${accion.tipo === 'eliminado' ? 'confirmacion-eliminado' : ''}">
                        <h1>${escapar(titulos[accion.tipo] || 'Listo')}</h1>

                        <table class="tabla-datos">
                            <tr><th scope="row">ID</th><td>${idD}</td></tr>
                            <tr><th scope="row">Nombre</th><td>${escapar(d.nombre)}</td></tr>
                            <tr><th scope="row">Categoría</th><td>${escapar(d.categoria)}</td></tr>
                            ${accion.tipo !== 'eliminado' ? `
                            <tr><th scope="row">Coordenadas</th><td>${escapar(d.lat_lon || 'Sin coordenadas')}</td></tr>
                            <tr><th scope="row">Estado</th><td>${d.activo ? 'Activo' : 'Inactivo'}</td></tr>` : ''}
                            <tr><th scope="row">Fecha</th><td>${escapar(new Date(accion.fecha).toLocaleString('es-PR'))}</td></tr>
                        </table>

                        <div class="acciones centrado">
                            ${accion.tipo !== 'eliminado' ? `<a href="#/destino/${idD}" class="btn btn-primario">Ver destino</a>` : ''}
                            <a href="#/destinos" class="btn btn-secundario">Volver al listado</a>
                            <a href="#/nuevo" class="btn btn-secundario">Crear otro</a>
                        </div>
                    </div>
                </div>
            </section>`);
    }

    // Login / registro
    function vistaLogin() {
        nuevaVista();
        const sesion = Sesion.obtener();

        if (sesion) {
            $app.html(`<section class="seccion"><div class="contenedor contenedor-angosto">
                <div class="estado"><p class="estado-titulo" id="ya-logueado"></p>
                <a href="#/destinos" class="btn btn-primario">Ir a destinos</a></div>
            </div></section>`);
            $('#ya-logueado').text(`Ya iniciaste sesión como ${sesion.usuario.nombre}.`);
            return;
        }

        $app.html(`
            <section class="seccion">
                <div class="contenedor grid-login">
                    <form id="form-login" class="form-tarjeta" novalidate>
                        <h1>Iniciar sesión</h1>
                        <p id="msg-login" class="mensaje-form oculto" role="alert"></p>

                        <div class="campo-form">
                            <label for="login-email">Correo electrónico</label>
                            <input type="email" id="login-email" name="email" maxlength="150" autocomplete="username" required>
                            <p class="campo-error" data-error-de="email"></p>
                        </div>
                        <div class="campo-form">
                            <label for="login-password">Contraseña</label>
                            <div class="campo-password">
                                <input type="password" id="login-password" name="password" maxlength="100" autocomplete="current-password" required>
                                <button type="button" class="btn-ver-pass" aria-controls="login-password" aria-pressed="false">Ver</button>
                            </div>
                            <p class="campo-error" data-error-de="password"></p>
                        </div>
                        <button type="submit" class="btn btn-primario btn-ancho">Entrar</button>
                    </form>

                    <form id="form-registro" class="form-tarjeta" novalidate>
                        <h2>¿No tienes cuenta?</h2>
                        <p id="msg-registro" class="mensaje-form oculto" role="alert"></p>

                        <div class="campo-form">
                            <label for="reg-nombre">Nombre</label>
                            <input type="text" id="reg-nombre" name="nombre" maxlength="100" autocomplete="name" required>
                            <p class="campo-error" data-error-de="nombre"></p>
                        </div>
                        <div class="campo-form">
                            <label for="reg-email">Correo electrónico</label>
                            <input type="email" id="reg-email" name="email" maxlength="150" autocomplete="email" required>
                            <p class="campo-error" data-error-de="email"></p>
                        </div>
                        <div class="campo-form">
                            <label for="reg-password">Contraseña</label>
                            <input type="password" id="reg-password" name="password" maxlength="100" autocomplete="new-password" required aria-describedby="ayuda-pass">
                            <p id="ayuda-pass" class="ayuda">Mínimo 6 caracteres, con letras y números.</p>
                            <p class="campo-error" data-error-de="password"></p>
                        </div>
                        <div class="campo-form">
                            <label for="reg-password2">Repite la contraseña</label>
                            <input type="password" id="reg-password2" name="password2" maxlength="100" autocomplete="new-password" required>
                            <p class="campo-error" data-error-de="password2"></p>
                        </div>
                        <button type="submit" class="btn btn-secundario btn-ancho">Crear cuenta</button>
                    </form>
                </div>
            </section>`);

        // Boton para ver/ocultar la contraseña
        $('.btn-ver-pass').on('click', function () {
            const $input = $('#' + $(this).attr('aria-controls'));
            const mostrar = $input.attr('type') === 'password';
            $input.attr('type', mostrar ? 'text' : 'password');
            $(this).text(mostrar ? 'Ocultar' : 'Ver').attr('aria-pressed', String(mostrar));
        });

        // ----- Login -----
        const $login = $('#form-login');
        validarEnVivo($login, Validar.login);
        $login.on('submit', async function (e) {
            e.preventDefault();
            $login.data('intentado', true);
            mensajeForm($('#msg-login'), '');

            const datos = leerForm($login);
            if (!mostrarErroresForm($login, Validar.login(datos))) return;

            const $btn = $login.find('button[type="submit"]');
            botonCargando($btn, true, 'Entrando...');
            try {
                const resp = await Api.post('/auth/login', { email: datos.email, password: datos.password });
                Sesion.guardar(resp);
                pintarNavSesion();
                avisar(`Sesión iniciada como ${resp.usuario.nombre}.`, 'exito');
                const volver = sessionStorage.getItem('depeerre_volver');
                sessionStorage.removeItem('depeerre_volver');
                // Solo vuelvo a rutas internas que empiecen con #/
                location.hash = volver && /^#\/[\w/]*$/.test(volver) ? volver : '#/destinos';
            } catch (error) {
                botonCargando($btn, false);
                $login.find('[name="password"]').val(''); // borro la contraseña si fallo
                mostrarErroresForm($login, erroresDeApi(error), false);
                mensajeForm($('#msg-login'), error.status === 401 ? 'Correo o contraseña incorrectos.' : error.mensaje, 'error');
            }
        });

        // ----- Registro -----
        const $reg = $('#form-registro');
        validarEnVivo($reg, Validar.registro);
        $reg.on('submit', async function (e) {
            e.preventDefault();
            $reg.data('intentado', true);
            mensajeForm($('#msg-registro'), '');

            const datos = leerForm($reg);
            if (!mostrarErroresForm($reg, Validar.registro(datos))) return;

            const $btn = $reg.find('button[type="submit"]');
            botonCargando($btn, true, 'Creando cuenta...');
            try {
                await Api.post('/auth/register', { nombre: datos.nombre, email: datos.email, password: datos.password });
                $reg[0].reset();
                $reg.data('intentado', false);
                mensajeForm($('#msg-registro'), 'Cuenta creada. Ahora inicia sesión con tu correo y contraseña.', 'exito');
                $('#login-email').val(datos.email);
                $('#login-password').trigger('focus');
            } catch (error) {
                mostrarErroresForm($reg, erroresDeApi(error));
                mensajeForm($('#msg-registro'), error.status === 409 ? 'Ya existe una cuenta con ese correo.' : error.mensaje, 'error');
            } finally {
                botonCargando($btn, false);
            }
        });
    }

    // Contacto
    function vistaContacto() {
        nuevaVista();
        $app.html(`
            <section class="seccion">
                <div class="contenedor contacto-grid">
                    <div>
                    <h1>Contacto</h1>
                    <p>¿Tienes sugerencias de lugares, comentarios sobre la página o ideas para
                       mejorar la experiencia? Déjame tu mensaje.</p>

                    <form id="form-contacto" class="form-tarjeta" novalidate>
                        <p id="msg-contacto" class="mensaje-form oculto" role="alert"></p>
                        <div class="campo-form">
                            <label for="c-nombre">Nombre completo</label>
                            <input type="text" id="c-nombre" name="nombre" maxlength="100" autocomplete="name" required>
                            <p class="campo-error" data-error-de="nombre"></p>
                        </div>
                        <div class="campo-form">
                            <label for="c-email">Correo electrónico</label>
                            <input type="email" id="c-email" name="email" maxlength="150" autocomplete="email" required>
                            <p class="campo-error" data-error-de="email"></p>
                        </div>
                        <div class="campo-form">
                            <label for="c-tipo">Tipo de viajero (opcional)</label>
                            <select id="c-tipo" name="tipo">
                                <option value="">Selecciona una opción</option>
                                <option value="Turista local">Turista local</option>
                                <option value="Turista extranjero">Turista extranjero</option>
                                <option value="Familia">Familia</option>
                                <option value="Pareja">Pareja</option>
                                <option value="Aventurero/a">Aventurero/a</option>
                            </select>
                        </div>
                        <div class="campo-form">
                            <label for="c-mensaje">Mensaje</label>
                            <textarea id="c-mensaje" name="mensaje" rows="5" maxlength="1000" required></textarea>
                            <span class="contador-chars">0/1000</span>
                            <p class="campo-error" data-error-de="mensaje"></p>
                        </div>
                        <button type="submit" class="btn btn-primario">Enviar mensaje</button>
                    </form>
                    </div>

                    <aside class="contacto-info">
                        <h3>Sobre el proyecto</h3>
                        <p><b>De-PeERRE</b> es un proyecto final para el curso
                           <b>COMP2051 – Web Dev Client-Side (Front-End)</b> de la
                           Universidad Interamericana de Puerto Rico, recinto de Ponce.</p>
                        <p>Autor: <b>Kenai R. Caraballo Oliveras</b><br>
                           Tema: Turismo responsable en Puerto Rico.</p>
                        <p>GitHub: <a href="https://github.com/Kenaist" target="_blank" rel="noopener">github.com/Kenaist</a><br>
                           Repositorio del proyecto:
                           <a href="https://github.com/Kenaist/DE-PeERRE-Final" target="_blank" rel="noopener">DE-PeERRE-Final</a></p>
                    </aside>
                </div>
            </section>`);

        const $form = $('#form-contacto');
        validarEnVivo($form, Validar.contacto);
        $form.on('submit', async function (e) {
            e.preventDefault();
            $form.data('intentado', true);
            mensajeForm($('#msg-contacto'), '');

            const datos = leerForm($form);
            if (!mostrarErroresForm($form, Validar.contacto(datos))) return;

            const $btn = $form.find('button[type="submit"]');
            botonCargando($btn, true, 'Enviando...');
            try {
                // La tabla Contacto no tiene columna para el tipo de viajero,
                // asi que lo agrego al final del mensaje.
                const mensaje = datos.tipo ? `${datos.mensaje}\n\nTipo de viajero: ${datos.tipo}` : datos.mensaje;
                const resp = await Api.post('/contacto', { nombre: datos.nombre, email: datos.email, mensaje });
                $form[0].reset();
                $form.data('intentado', false);
                $form.find('.contador-chars').text('0/1000');
                mensajeForm($('#msg-contacto'), resp.mensaje, 'exito');
            } catch (error) {
                mostrarErroresForm($form, erroresDeApi(error));
                mensajeForm($('#msg-contacto'), error.mensaje, 'error');
            } finally {
                botonCargando($btn, false);
            }
        });
    }

    // Usuarios (solo admin): quien esta registrado y cuando entro por ultima vez
    async function vistaUsuarios() {
        const id = nuevaVista();
        $app.html(`<section class="seccion"><div class="contenedor">
            <h1>Usuarios registrados</h1>
            <p>Aquí salen todas las cuentas y la última vez que cada una inició sesión.</p>
            <div id="zona-usuarios">${htmlCargando('Cargando usuarios...')}</div>
        </div></section>`);

        try {
            const resp = await Api.get('/usuarios');
            if (!sigueActiva(id)) return;
            const fecha = (iso) => (iso
                ? escapar(new Date(iso).toLocaleString('es-ES', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true }))
                : 'Nunca');
            const filas = resp.data.map((u) => `
                <tr>
                    <td>${escapar(u.nombre)}</td>
                    <td>${escapar(u.email)}</td>
                    <td>${u.rol === 'admin' ? 'Administrador' : 'Usuario'}</td>
                    <td>${fecha(u.fecha_registro)}</td>
                    <td>${fecha(u.ultimo_login)}</td>
                </tr>`).join('');
            $('#zona-usuarios').html(`
                <p>Total: ${resp.total}</p>
                <div class="tabla-scroll">
                    <table class="tabla-usuarios">
                        <thead><tr>
                            <th scope="col">Nombre</th><th scope="col">Correo</th><th scope="col">Rol</th>
                            <th scope="col">Se registró</th><th scope="col">Último inicio de sesión</th>
                        </tr></thead>
                        <tbody>${filas}</tbody>
                    </table>
                </div>`);
        } catch (error) {
            if (sigueActiva(id)) mostrarError($('#zona-usuarios'), error, vistaUsuarios);
        }
    }

    // Otras
    function vistaSinPermiso() {
        nuevaVista();
        $app.html(`<section class="seccion"><div class="contenedor contenedor-angosto">
            <div class="estado estado-error">
            <p class="estado-titulo">Esta pantalla es solo para administradores.</p>
            <a href="#/destinos" class="btn btn-primario">Volver a destinos</a></div>
        </div></section>`);
    }

    function vistaNoEncontrada() {
        nuevaVista();
        $app.html(`<section class="seccion"><div class="contenedor contenedor-angosto">
            <div class="estado">
            <p class="estado-titulo">Esta página no existe.</p>
            <a href="#/destinos" class="btn btn-primario">Ir a destinos</a></div>
        </div></section>`);
    }

    // Reviso si la API esta viva al abrir la página.
    async function revisarApi() {
        try {
            await Api.get('/health');
            $('#aviso-api').addClass('oculto');
        } catch (error) {
            $('#aviso-api').removeClass('oculto')
                .text('No hay conexión con el servidor en este momento. Recarga la página en unos segundos.');
        }
    }

    // Al abrir la pagina le pregunto a la API si la cookie de sesion sigue viva
    // (por si abrieron otra pestana o la sesion expiro en el servidor).
    async function sincronizarSesion() {
        const antes = Sesion.esAdmin() + '|' + Sesion.estaLogueado();
        try {
            const resp = await Api.get('/auth/me');
            if (resp.usuario) Sesion.guardar(resp);
            else Sesion.cerrar();
        } catch (error) {
            if (error.status === 401) Sesion.cerrar();
        }
        pintarNavSesion();
        if (antes !== Sesion.esAdmin() + '|' + Sesion.estaLogueado()) {
            idPaginaPrincipal = -1;
            router();
        }
    }

    // Boton para volver arriba (igual que en la Parte 1)
    const $btnArriba = $('#btn-arriba');
    $(window).on('scroll', () => $btnArriba.toggleClass('visible', window.scrollY > 300));
    $btnArriba.on('click', () => window.scrollTo(0, 0));

    // Arranque
    $('#anio-actual').text(new Date().getFullYear());

    // En el pie digo si la conexion va cifrada (en Azure siempre es https)
    if (location.protocol === 'https:') {
        $('#estado-conexion').addClass('segura').text('Conexión segura (HTTPS) ' + location.origin);
    } else {
        $('#estado-conexion').text('Conexión local sin cifrar (http). La página publicada usa HTTPS.');
    }
    pintarNavSesion();
    revisarApi();
    $(window).on('hashchange', router);
    if (!location.hash) history.replaceState(null, '', '#/inicio');
    router();
    sincronizarSesion();
});
