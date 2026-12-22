/* =============================================================================
   Cafetería Origen — lógica del sitio público
   ============================================================================= */
(function () {
  'use strict';

  var CARRITO_KEY = 'origen.carrito';

  // Operaciones de GraphQL: constantes con nombre, los valores van en variables.
  // El menú pide sólo los campos que muestra.
  var MENU_DEL_SITIO = [
    'query MenuDelSitio($filtro: FiltroProductos) {',
    '  productos(filtro: $filtro, limit: 50) {',
    '    id nombre tipo descripcion tamanio precio variedad { nombre }',
    '  }',
    '}',
  ].join('\n');

  var CREAR_PEDIDO = [
    'mutation CrearPedido($input: NuevoPedidoInput!) {',
    '  crearPedido(input: $input) { id estado total mesa { numero } }',
    '}',
  ].join('\n');

  var QUERY_YO = 'query Yo { yo { id usuario nombre rol } }';

  var MUTATION_LOGIN = [
    'mutation Login($usuario: String!, $contrasena: String!) {',
    '  login(usuario: $usuario, contrasena: $contrasena) { id usuario nombre rol }',
    '}',
  ].join('\n');

  var MUTATION_LOGOUT = 'mutation Logout { logout }';

  var QUERY_RESENAS = 'query Resenas { resenas(limit: 20) { id autor texto puntaje } }';

  var MUTATION_CREAR_RESENA = [
    'mutation CrearResena($texto: String!, $puntaje: Int!) {',
    '  crearResena(texto: $texto, puntaje: $puntaje) { id autor texto puntaje }',
    '}',
  ].join('\n');

  var NOMBRE_DEL_TIPO = { EXPRESO: 'Espresso', FILTRADO: 'Filtrado', PASTELERIA: 'Pastelería' };

  // Los mismos topes que valida el servidor (specs/004).
  var MAX_CANTIDAD = 20;
  var MAX_TEXTO_BUSQUEDA = 60;

  var estado = {
    tipo: '',
    variedad: '',
    q: '',
    carrito: cargarCarrito(),
  };

  /* ---------------------------------------------------------------- utils */
  function $(sel) { return document.querySelector(sel); }

  function money(valor) {
    var n = Number(valor || 0);
    return n.toLocaleString('es-AR', { style: 'currency', currency: 'ARS' });
  }

  /**
   * Crea un elemento del DOM. El texto se asigna SIEMPRE con textContent:
   * el navegador lo trata como texto plano y nunca lo interpreta como HTML,
   * así que un "<script>" o un "<img onerror>" se ve escrito, no se ejecuta.
   *
   *   crear('span', 'tag', p.tipo)
   *   crear('div', 'fila', [hijo1, hijo2])
   */
  function crear(tag, clase, contenido) {
    var el = document.createElement(tag);
    if (clase) el.className = clase;
    if (Array.isArray(contenido)) {
      contenido.forEach(function (hijo) { if (hijo) el.appendChild(hijo); });
    } else if (contenido != null) {
      el.textContent = String(contenido);
    }
    return el;
  }

  /** Reemplaza todo el contenido de un nodo por los hijos dados. */
  function reemplazar(nodo, hijos) {
    nodo.replaceChildren.apply(nodo, hijos || []);
  }

  /** Párrafo de "lista vacía" con el estilo del sitio. */
  function vacio(texto) {
    return crear('p', 'empty', texto);
  }

  function guardarCarrito() {
    try {
      localStorage.setItem(CARRITO_KEY, JSON.stringify(estado.carrito));
    } catch (e) { /* almacenamiento no disponible */ }
  }

  function cargarCarrito() {
    try {
      return JSON.parse(localStorage.getItem(CARRITO_KEY)) || [];
    } catch (e) {
      return [];
    }
  }

  /* ------------------------------------------------------------- catálogo */
  /** El filtro del menú: sólo los campos elegidos, o null si no hay ninguno. */
  function filtroActual() {
    var filtro = {};
    var texto = estado.q.trim().slice(0, MAX_TEXTO_BUSQUEDA);
    if (estado.tipo) filtro.tipo = estado.tipo;
    if (estado.variedad) filtro.origen = estado.variedad;
    if (texto) filtro.texto = texto;
    return Object.keys(filtro).length ? filtro : null;
  }

  // Al escribir en el buscador salen varias consultas: sólo vale la última.
  var ultimaConsulta = 0;

  function cargarProductos() {
    var esta = ++ultimaConsulta;
    return consultar(MENU_DEL_SITIO, { filtro: filtroActual() }).then(function (data) {
      if (esta !== ultimaConsulta) return;
      data.productos.forEach(function (p) { window.__productos[p.id] = p; });
      renderProductos(data.productos);
      renderResultado(data.productos.length);
    }).catch(function () {
      if (esta === ultimaConsulta) renderErrorProductos();
    });
  }

  function renderProductos(productos) {
    var grid = $('#productos-grid');

    if (!productos || productos.length === 0) {
      reemplazar(grid, [vacio('No encontramos productos con esos filtros.')]);
      return;
    }

    // Corrección XSS (#5): cada dato del servidor entra al DOM con
    // textContent (a través de crear()), nunca concatenado en un string HTML.
    reemplazar(grid, productos.map(function (p) {
      window.__productos[p.id] = p;

      var tags = [crear('span', 'tag', NOMBRE_DEL_TIPO[p.tipo] || p.tipo)];
      if (p.variedad) tags.push(crear('span', 'tag tag-origen', p.variedad.nombre));
      if (p.tamanio) tags.push(crear('span', 'tag', p.tamanio));

      var boton = crear('button', 'btn btn-ghost btn-agregar', 'Agregar');
      boton.setAttribute('data-id', String(p.id));

      return crear('article', 'product-card', [
        crear('div', 'product-top', [
          crear('h3', 'product-name', p.nombre),
          crear('span', 'product-price', money(p.precio)),
        ]),
        crear('div', 'product-tags', tags),
        crear('p', 'product-desc', p.descripcion),
        boton,
      ]);
    }));
  }

  function renderResultado(total) {
    var el = $('#resultado-busqueda');
    var buscado = estado.q.trim();

    // Corrección XSS reflejado (#5): el texto buscado va dentro de un
    // <strong> creado a mano y asignado con textContent.
    if (buscado) {
      reemplazar(el, [
        document.createTextNode('Resultados para '),
        crear('strong', null, buscado),
        document.createTextNode(' — ' + total + ' producto(s)'),
      ]);
    } else {
      el.textContent = total + ' producto(s) en el menú';
    }
  }

  function renderErrorProductos() {
    // No se repite el mensaje del servidor: un texto fijo no se puede inyectar.
    reemplazar($('#productos-grid'), [vacio('No se pudo cargar el menú. Probá de nuevo en un momento.')]);
  }

  /* --------------------------------------------------------------- carrito */
  function agregarAlCarrito(productoId) {
    var existente = null;
    for (var i = 0; i < estado.carrito.length; i++) {
      if (String(estado.carrito[i].id) === String(productoId)) existente = estado.carrito[i];
    }
    if (existente) {
      existente.cantidad = Math.min(MAX_CANTIDAD, existente.cantidad + 1);
    } else {
      estado.carrito.push({
        id: productoId,
        nombre: window.__productos[productoId] ? window.__productos[productoId].nombre : 'Producto',
        precio: window.__productos[productoId] ? window.__productos[productoId].precio : 0,
        cantidad: 1,
      });
    }
    guardarCarrito();
    renderCarrito();
  }

  function cambiarCantidad(indice, delta) {
    var item = estado.carrito[indice];
    if (!item) return;
    item.cantidad = Math.min(MAX_CANTIDAD, item.cantidad + delta);
    if (item.cantidad <= 0) estado.carrito.splice(indice, 1);
    guardarCarrito();
    renderCarrito();
  }

  function quitarDelCarrito(indice) {
    estado.carrito.splice(indice, 1);
    guardarCarrito();
    renderCarrito();
  }

  function renderCarrito() {
    var cont = $('#carrito');
    var lista = $('#resumen-carrito');
    var total = 0;

    if (estado.carrito.length === 0) {
      reemplazar(cont, [vacio('El carrito está vacío.')]);
      reemplazar(lista, []);
      $('#resumen-total').textContent = money(0);
      return;
    }

    // El carrito sale de localStorage: también es entrada no confiable.
    function botonCarrito(accion, i, texto, clase) {
      var b = crear('button', clase || null, texto);
      b.type = 'button';
      b.setAttribute('data-acc', accion);
      b.setAttribute('data-i', String(i));
      return b;
    }

    reemplazar(cont, estado.carrito.map(function (item, i) {
      var subtotal = item.precio * item.cantidad;
      total += subtotal;
      return crear('div', 'cart-item', [
        crear('div', null, [
          crear('div', 'cart-item-name', item.nombre),
          crear('div', 'cart-item-meta', money(item.precio) + ' c/u'),
        ]),
        crear('div', 'qty-control', [
          botonCarrito('menos', i, '−'),
          crear('span', null, item.cantidad),
          botonCarrito('mas', i, '+'),
        ]),
        crear('div', null, [
          crear('div', 'cart-item-price', money(subtotal)),
          botonCarrito('quitar', i, 'Quitar', 'link-danger'),
        ]),
      ]);
    }));

    reemplazar(lista, estado.carrito.map(function (item) {
      return crear('li', null, [
        crear('span', null, item.nombre + ' × ' + item.cantidad),
        crear('span', null, money(item.precio * item.cantidad)),
      ]);
    }));

    $('#resumen-total').textContent = money(total);
  }

  /* ---------------------------------------------------------------- pedidos */
  function enviarPedido(evento) {
    evento.preventDefault();
    var feedback = $('#pedido-feedback');

    if (estado.carrito.length === 0) {
      feedback.className = 'form-feedback is-error';
      feedback.textContent = 'Agregá al menos un producto del menú.';
      return;
    }

    feedback.className = 'form-feedback';
    feedback.textContent = 'Enviando…';

    var mesa = $('#pedido-mesa').value;
    consultar(CREAR_PEDIDO, {
      input: {
        // Vacío: para retirar en la barra.
        mesaId: mesa ? Number(mesa) : null,
        items: estado.carrito.map(function (item) {
          return { productoId: String(item.id), cantidad: item.cantidad };
        }),
      },
    }).then(function (data) {
      var pedido = data.crearPedido;
      feedback.className = 'form-feedback is-ok';
      feedback.textContent = '¡Pedido #' + pedido.id + ' recibido! Total ' + money(pedido.total) + '. ' +
        (pedido.mesa ? 'Te lo llevamos a la mesa ' + pedido.mesa.numero + '.' : 'Retiralo en la barra cuando esté listo.');
      estado.carrito = [];
      guardarCarrito();
      renderCarrito();
      $('#form-pedido').reset();
    }).catch(function (error) {
      // Si se rechaza, el carrito queda como estaba para corregirlo.
      // Corrección XSS reflejado (#5): el mensaje de la API va como texto.
      feedback.className = 'form-feedback is-error';
      feedback.textContent = 'No pudimos enviar el pedido: ' + error.message;
    });
  }

  /* ---------------------------------------------------------------- sesión */
  /** Muestra el login o el formulario de reseña según haya o no una sesión. */
  function mostrarSesion(usuario) {
    $('#form-login').hidden = !!usuario;
    $('#form-resena').hidden = !usuario;
    // El nombre viene del servidor: textContent, nunca HTML.
    $('#sesion-nombre').textContent = usuario ? usuario.nombre || usuario.usuario : '';
  }

  function consultarSesion() {
    return consultar(QUERY_YO).then(function (data) {
      mostrarSesion(data.yo);
    }).catch(function () {
      mostrarSesion(null);
    });
  }

  function iniciarSesion(evento) {
    evento.preventDefault();
    var feedback = $('#login-feedback');
    feedback.className = 'form-feedback';
    feedback.textContent = 'Entrando…';

    consultar(MUTATION_LOGIN, {
      usuario: $('#login-usuario').value,
      contrasena: $('#login-contrasena').value,
    }).then(function (data) {
      $('#form-login').reset();
      feedback.textContent = '';
      mostrarSesion(data.login);
    }).catch(function (error) {
      feedback.className = 'form-feedback is-error';
      feedback.textContent = error.message;
    });
  }

  function cerrarSesion() {
    consultar(MUTATION_LOGOUT).then(function () {
      mostrarSesion(null);
    }).catch(function () {
      mostrarSesion(null);
    });
  }

  /* --------------------------------------------------------------- reseñas */
  function cargarReseñas() {
    return consultar(QUERY_RESENAS).then(function (data) {
      var cont = $('#lista-resenas');
      if (data.resenas.length === 0) {
        reemplazar(cont, [vacio('Todavía no hay reseñas. ¡Sé el primero!')]);
        return;
      }
      // Corrección XSS almacenado (#6): autor y texto los escribió cualquier
      // visitante. Se pintan con textContent: un "<script>" se lee como texto.
      reemplazar(cont, data.resenas.map(function (r) {
        // El puntaje se acota a 0..5 por si en la base quedó algo raro.
        var n = Math.max(0, Math.min(5, Math.floor(Number(r.puntaje) || 0)));
        return crear('article', 'review', [
          crear('div', 'review-head', [
            crear('span', 'review-author', r.autor),
            crear('span', 'review-stars', '★'.repeat(n)),
          ]),
          crear('p', 'review-text', r.texto),
        ]);
      }));
    }).catch(function () {
      reemplazar($('#lista-resenas'), [vacio('No se pudieron cargar las reseñas.')]);
    });
  }

  function enviarReseña(evento) {
    evento.preventDefault();
    var feedback = $('#resena-feedback');
    feedback.className = 'form-feedback';
    feedback.textContent = 'Publicando…';

    consultar(MUTATION_CREAR_RESENA, {
      texto: $('#resena-texto').value,
      puntaje: Number($('#resena-calificacion').value),
    }).then(function () {
      feedback.className = 'form-feedback is-ok';
      feedback.textContent = '¡Gracias por tu reseña!';
      $('#form-resena').reset();
      cargarReseñas();
    }).catch(function (error) {
      feedback.className = 'form-feedback is-error';
      feedback.textContent = 'No se pudo publicar: ' + error.message;
      // Si la sesión venció, se vuelve a pedir el login.
      if (error.codigo === 'UNAUTHENTICATED') mostrarSesion(null);
    });
  }

  /* ------------------------------------------------------------- listeners */
  function init() {
    window.__productos = {};

    // Filtros
    document.querySelectorAll('.chip').forEach(function (chip) {
      chip.addEventListener('click', function () {
        document.querySelectorAll('.chip').forEach(function (c) { c.classList.remove('is-active'); });
        chip.classList.add('is-active');
        estado.tipo = chip.getAttribute('data-tipo');
        cargarProductos();
      });
    });

    $('#filtro-variedad').addEventListener('change', function (e) {
      estado.variedad = e.target.value;
      cargarProductos();
    });

    var temporizador = null;
    $('#filtro-busqueda').addEventListener('input', function (e) {
      estado.q = e.target.value;
      clearTimeout(temporizador);
      temporizador = setTimeout(cargarProductos, 250);
    });

    // Carrito (delegación de eventos)
    $('#productos-grid').addEventListener('click', function (e) {
      var btn = e.target.closest('.btn-agregar');
      if (!btn) return;
      agregarAlCarrito(btn.getAttribute('data-id'));
    });

    $('#carrito').addEventListener('click', function (e) {
      var btn = e.target.closest('button');
      if (!btn) return;
      var i = Number(btn.getAttribute('data-i'));
      var accion = btn.getAttribute('data-acc');
      if (accion === 'mas') cambiarCantidad(i, 1);
      else if (accion === 'menos') cambiarCantidad(i, -1);
      else if (accion === 'quitar') quitarDelCarrito(i);
    });

    $('#form-pedido').addEventListener('submit', enviarPedido);
    $('#form-resena').addEventListener('submit', enviarReseña);
    $('#form-login').addEventListener('submit', iniciarSesion);
    $('#boton-logout').addEventListener('click', cerrarSesion);

    // Carga inicial
    cargarProductos();
    cargarReseñas();
    consultarSesion();
    renderCarrito();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
