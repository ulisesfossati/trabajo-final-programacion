/* =============================================================================
   Cafetería Origen — pantalla de la barra
   Los pedidos pendientes y en preparación, con un botón para avanzar cada uno.
   Habla sólo con /graphql a través de consultar() (graphql.js).
   ============================================================================= */
(function () {
  'use strict';

  // Una sola consulta. Las dos primeras listas traen los 20 más viejos de cada
  // estado con lo que se muestra; las otras dos sólo cuentan (hasta 50), para
  // que un pedido que no entra en pantalla no pase desapercibido.
  var MOSTRADOS = 20;
  var CONTADOS = 50;
  var COLA_DE_LA_BARRA = [
    'query ColaDeLaBarra {',
    '  pendientes: pedidos(estado: PENDIENTE, limit: 20) { ...PedidoDeLaBarra }',
    '  enPreparacion: pedidos(estado: EN_PREPARACION, limit: 20) { ...PedidoDeLaBarra }',
    '  totalPendientes: pedidos(estado: PENDIENTE, limit: 50) { id }',
    '  totalEnPreparacion: pedidos(estado: EN_PREPARACION, limit: 50) { id }',
    '}',
    'fragment PedidoDeLaBarra on Pedido {',
    '  id',
    '  estado',
    '  creadoEn',
    '  mesa { numero }',
    '  items { cantidad producto { nombre } }',
    '}',
  ].join('\n');

  var AVANZAR_PEDIDO =
    'mutation AvanzarPedido($id: ID!, $estado: EstadoPedido!) { cambiarEstadoPedido(id: $id, estado: $estado) { id estado } }';

  var INGRESAR =
    'mutation IngresoALaBarra($usuario: String!, $contrasena: String!) { login(usuario: $usuario, contrasena: $contrasena) { nombre rol } }';

  var SALIR = 'mutation SalidaDeLaBarra { logout }';

  /** El paso siguiente de cada estado que muestra la barra. */
  var SIGUIENTE = {
    PENDIENTE: { estado: 'EN_PREPARACION', texto: 'Empezar a preparar' },
    EN_PREPARACION: { estado: 'LISTO', texto: 'Marcar como listo' },
  };

  var CADA_CUANTO = 10000; // la lista se actualiza sola cada 10 segundos
  var temporizador = null;
  var cargando = false;

  /* ---------------------------------------------------------------- utils */
  function $(sel) { return document.querySelector(sel); }

  /** Crea un elemento. El texto va SIEMPRE con textContent (fallas 5 y 7). */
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

  function reemplazar(nodo, hijos) {
    nodo.replaceChildren.apply(nodo, hijos || []);
  }

  function avisar(el, mensaje, ok) {
    el.className = 'form-feedback' + (mensaje ? (ok ? ' is-ok' : ' is-error') : '');
    el.textContent = mensaje || '';
  }

  function hora(iso) {
    var fecha = new Date(iso);
    if (isNaN(fecha.getTime())) return '';
    return fecha.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
  }

  /* ---------------------------------------------------------------- vistas */
  function mostrarLogin(mensaje) {
    detenerActualizacion();
    $('#vista-cola').hidden = true;
    $('#vista-login').hidden = false;
    reemplazar($('#barra-usuario'), []);
    avisar($('#login-feedback'), mensaje || '', false);
  }

  function mostrarCola(usuario) {
    $('#vista-login').hidden = true;
    $('#vista-cola').hidden = false;
    if (usuario) {
      reemplazar($('#barra-usuario'), [
        document.createTextNode('Sesión de '),
        crear('strong', null, usuario.nombre || 'personal'),
      ]);
    }
    iniciarActualizacion();
  }

  /* ------------------------------------------------------------------ cola */
  function tarjeta(pedido) {
    var siguiente = SIGUIENTE[pedido.estado];
    var destino = pedido.mesa ? 'Mesa ' + pedido.mesa.numero : 'Para retirar';

    var items = crear('ul', 'barra-items', pedido.items.map(function (item) {
      return crear('li', null, item.cantidad + ' × ' + item.producto.nombre);
    }));

    var hijos = [
      crear('div', 'barra-pedido-cabeza', [
        crear('strong', null, 'Pedido #' + pedido.id),
        crear('span', 'tag', destino),
        crear('span', 'muted small', hora(pedido.creadoEn)),
      ]),
      items,
    ];

    if (siguiente) {
      var boton = crear('button', 'btn btn-primary btn-avanzar', siguiente.texto);
      boton.type = 'button';
      boton.setAttribute('data-id', String(pedido.id));
      boton.setAttribute('data-estado', siguiente.estado);
      hijos.push(boton);
    }
    return crear('article', 'barra-pedido', hijos);
  }

  /** El total de un estado: si llega al tope de lo que se cuenta, puede haber más. */
  function textoDelTotal(total) {
    return total >= CONTADOS ? CONTADOS + ' o más' : String(total);
  }

  function pintarLista(lista, contador, pedidos, total, vacioTexto) {
    contador.textContent = textoDelTotal(total);
    var hijos = pedidos.length ? pedidos.map(tarjeta) : [crear('p', 'empty', vacioTexto)];
    if (total > pedidos.length) {
      hijos.unshift(crear('p', 'form-feedback is-error',
        'Se muestran los ' + MOSTRADOS + ' más viejos de ' + textoDelTotal(total) +
        '. Los demás aparecen a medida que avancen estos.'));
    }
    reemplazar(lista, hijos);
  }

  function pintarCola(data) {
    pintarLista($('#lista-pendientes'), $('#cantidad-pendientes'), data.pendientes,
      data.totalPendientes.length, 'No hay pedidos pendientes.');
    pintarLista($('#lista-en-preparacion'), $('#cantidad-en-preparacion'), data.enPreparacion,
      data.totalEnPreparacion.length, 'No hay pedidos en preparación.');
    $('#cola-actualizada').textContent = 'Actualizada ' + hora(new Date().toISOString());
  }

  /** Sin sesión o con un rol que no es del personal, se vuelve al login. */
  function manejarError(error, caja) {
    if (error.codigo === 'UNAUTHENTICATED') {
      mostrarLogin('');
    } else if (error.codigo === 'FORBIDDEN') {
      mostrarLogin('Esta pantalla es del personal de la barra.');
    } else {
      // El mensaje de la API es texto plano y entra con textContent.
      avisar(caja, error.message, false);
    }
  }

  function cargarCola() {
    if (cargando) return Promise.resolve();
    cargando = true;
    return consultar(COLA_DE_LA_BARRA).then(function (data) {
      avisar($('#cola-feedback'), '', true);
      if ($('#vista-cola').hidden) mostrarCola(null);
      pintarCola(data);
    }).catch(function (error) {
      manejarError(error, $('#cola-feedback'));
    }).then(function () {
      cargando = false;
    });
  }

  function iniciarActualizacion() {
    if (!temporizador) temporizador = setInterval(cargarCola, CADA_CUANTO);
  }

  function detenerActualizacion() {
    if (temporizador) clearInterval(temporizador);
    temporizador = null;
  }

  function avanzar(boton) {
    boton.disabled = true;
    consultar(AVANZAR_PEDIDO, {
      id: boton.getAttribute('data-id'),
      estado: boton.getAttribute('data-estado'),
    }).then(function () {
      return cargarCola();
    }).catch(function (error) {
      boton.disabled = false;
      if (error.codigo === 'FORBIDDEN') {
        // El mozo ve la cola pero no cambia estados: se queda en la pantalla.
        avisar($('#cola-feedback'), 'Tu rol puede ver la cola, pero no cambiar el estado de los pedidos.', false);
        return;
      }
      manejarError(error, $('#cola-feedback'));
      // Si otro lo movió antes, la cola se refresca para mostrar el estado real.
      cargarCola();
    });
  }

  /* ----------------------------------------------------------------- sesión */
  function ingresar(evento) {
    evento.preventDefault();
    var caja = $('#login-feedback');
    avisar(caja, 'Ingresando…', true);
    consultar(INGRESAR, {
      usuario: $('#login-usuario').value,
      contrasena: $('#login-contrasena').value,
    }).then(function (data) {
      $('#form-login').reset();
      avisar(caja, '', true);
      mostrarCola(data.login);
      return cargarCola();
    }).catch(function (error) {
      avisar(caja, error.message, false);
    });
  }

  function salir() {
    consultar(SALIR).catch(function () { /* la sesión ya no existía */ }).then(function () {
      mostrarLogin('');
    });
  }

  /* -------------------------------------------------------------- listeners */
  function init() {
    $('#form-login').addEventListener('submit', ingresar);
    $('#btn-actualizar').addEventListener('click', cargarCola);
    $('#btn-salir').addEventListener('click', salir);

    // Delegación: los botones se vuelven a crear en cada actualización.
    ['#lista-pendientes', '#lista-en-preparacion'].forEach(function (selector) {
      $(selector).addEventListener('click', function (e) {
        var boton = e.target.closest('.btn-avanzar');
        if (boton && !boton.disabled) avanzar(boton);
      });
    });

    // Con la pestaña oculta no hace falta consultar cada 10 segundos.
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        detenerActualizacion();
      } else if (!$('#vista-cola').hidden) {
        cargarCola();
        iniciarActualizacion();
      }
    });

    cargarCola();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
