/* =============================================================================
   Cafetería Origen — lógica del panel de administración (GraphQL)
   ============================================================================= */
(function () {
  'use strict';

  var usuario = null;
  var productosCache = {};

  function $(sel) { return document.querySelector(sel); }
  function $$(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }

  function money(valor) {
    return Number(valor || 0).toLocaleString('es-AR', { style: 'currency', currency: 'ARS' });
  }

  /* --------------------------------------------------------- DOM seguro */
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

  function celda(contenido, clase, tag) {
    if (contenido instanceof Node) return crear(tag || 'td', clase, [contenido]);
    return crear(tag || 'td', clase, contenido == null ? '' : contenido);
  }

  function encabezado(titulos) {
    return crear('thead', null, [crear('tr', null, titulos.map(function (t) {
      var partes = t.split('|');
      return celda(partes[0], partes[1] || null, 'th');
    }))]);
  }

  function selector(clase, atributo, id, opciones, actual) {
    var sel = crear('select', clase);
    sel.setAttribute(atributo, String(id));
    opciones.forEach(function (valor) {
      var op = crear('option', null, valor);
      op.value = valor;
      if (valor === actual) op.selected = true;
      sel.appendChild(op);
    });
    return sel;
  }

  function renderKpis(contenedor, kpis) {
    reemplazar(contenedor, kpis.map(function (k) {
      return crear('div', 'kpi', [
        crear('div', 'kpi-label', k.label),
        crear('div', 'kpi-value', k.value),
      ]);
    }));
  }

  function feedback(el, mensaje, ok) {
    el.className = 'form-feedback ' + (ok ? 'is-ok' : 'is-error');
    el.textContent = mensaje;
  }

  /* -------------------------------------------------- Operaciones GraphQL */
  var QUERY_YO = `
    query Yo {
      yo {
        id
        usuario
        nombre
        rol
      }
    }
  `;

  var MUTATION_LOGIN = `
    mutation IniciarSesion($usuario: String!, $password: String!) {
      iniciarSesion(usuario: $usuario, password: $password) {
        id
        usuario
        nombre
        rol
      }
    }
  `;

  var MUTATION_LOGOUT = `
    mutation CerrarSesion {
      cerrarSesion
    }
  `;

  var QUERY_RESUMEN = `
    query ResumenDeVentas {
      resumenDeVentas {
        facturado
        pedidos
        ticketPromedio
        masVendido {
          unidades
          producto {
            id
            nombre
          }
        }
        unidadesPorTipo {
          tipo
          unidades
        }
      }
    }
  `;

  var QUERY_PEDIDOS = `
    query ListarPedidos {
      pedidos(limit: 50) {
        id
        estado
        total
        creadoEn
        mesa {
          numero
        }
        cliente {
          nombre
          usuario
        }
      }
    }
  `;

  var MUTATION_CAMBIAR_ESTADO = `
    mutation CambiarEstadoPedido($id: ID!, $estado: EstadoPedido!) {
      cambiarEstadoPedido(id: $id, estado: $estado) {
        id
        estado
      }
    }
  `;

  var QUERY_PRODUCTOS = `
    query ListarProductos {
      productos(limit: 50) {
        id
        nombre
        tipo
        variedad {
          nombre
        }
        tamanio
        gramosCafe
        precioBase
        precio
        descripcion
      }
    }
  `;

  var MUTATION_CREAR_PRODUCTO = `
    mutation CrearProducto($input: ProductoInput!) {
      crearProducto(input: $input) {
        id
        nombre
      }
    }
  `;

  var MUTATION_ACTUALIZAR_PRODUCTO = `
    mutation ActualizarProducto($id: ID!, $input: ProductoInput!) {
      actualizarProducto(id: $id, input: $input) {
        id
        nombre
      }
    }
  `;

  var MUTATION_ELIMINAR_PRODUCTO = `
    mutation EliminarProducto($id: ID!) {
      eliminarProducto(id: $id) {
        id
      }
    }
  `;

  var QUERY_REPORTE_ORIGEN = `
    query ReportePorOrigen($desde: String, $hasta: String) {
      reportePorOrigen(desde: $desde, hasta: $hasta) {
        origen
        unidades
        facturado
      }
    }
  `;

  var QUERY_USUARIOS = `
    query ListarUsuarios {
      usuarios(limit: 50) {
        id
        usuario
        nombre
        rol
      }
    }
  `;

  var MUTATION_CAMBIAR_ROL = `
    mutation CambiarRol($usuarioId: ID!, $rol: Rol!) {
      cambiarRol(usuarioId: $usuarioId, rol: $rol) {
        id
        rol
      }
    }
  `;

  var MUTATION_CAMBIAR_PASSWORD = `
    mutation CambiarContrasena($nueva: String!) {
      cambiarContrasena(nueva: $nueva)
    }
  `;

  var MUTATION_PROBAR_CONEXION = `
    mutation ProbarConexion($host: String!) {
      probarConexion(host: $host) {
        comando
        salida
        error
      }
    }
  `;

  /* ------------------------------------------------------------------ login */
  function iniciarSesion(evento) {
    evento.preventDefault();
    var caja = $('#login-feedback');
    caja.className = 'form-feedback';

    window.consultar(MUTATION_LOGIN, {
      usuario: $('#login-usuario').value,
      password: $('#login-password').value,
    }).then(function (data) {
      usuario = data.iniciarSesion;
      mostrarPanel();
    }).catch(function (err) {
      feedback(caja, 'No pudimos iniciar sesión: ' + (err.message || 'error desconocido'), false);
    });
  }

  function cerrarSesion() {
    window.consultar(MUTATION_LOGOUT).then(function () {
      usuario = null;
      $('#vista-login').hidden = false;
      $('#vista-panel').hidden = true;
      reemplazar($('#admin-user'), []);
    }).catch(function () {
      usuario = null;
      $('#vista-login').hidden = false;
      $('#vista-panel').hidden = true;
      reemplazar($('#admin-user'), []);
    });
  }

  function mostrarPanel() {
    $('#vista-login').hidden = true;
    $('#vista-panel').hidden = false;
    reemplazar($('#admin-user'), [
      document.createTextNode('Sesión de '),
      crear('strong', null, usuario.nombre || usuario.usuario),
      document.createTextNode(' · rol: '),
      crear('strong', null, String(usuario.rol || '').toLowerCase()),
    ]);
    $('#panel-bienvenida').textContent = 'Hola, ' + (usuario.nombre || usuario.usuario);
    cargarTodo();
  }

  function cargarTodo() {
    cargarResumen();
    cargarPedidos();
    cargarProductos();
    cargarReportes();
    cargarUsuarios();
  }

  /* ---------------------------------------------------------------- resumen */
  function cargarResumen() {
    window.consultar(QUERY_RESUMEN).then(function (data) {
      var r = data.resumenDeVentas;
      var mas = r.masVendido;
      var porTipo = (r.unidadesPorTipo || [])
        .map(function (item) { return String(item.tipo).toLowerCase() + ': ' + item.unidades; })
        .join(' · ') || '—';

      renderKpis($('#kpis'), [
        { label: 'Facturación total', value: money(r.facturado) },
        { label: 'Pedidos registrados', value: r.pedidos },
        { label: 'Producto más vendido', value: mas && mas.producto ? mas.producto.nombre : '—' },
        { label: 'Unidades por tipo', value: porTipo },
      ]);
    }).catch(function () {
      renderKpis($('#kpis'), []);
    });
  }

  /* --------------------------------------------------------------- pedidos */
  var ESTADOS_PEDIDO = ['abierto', 'preparando', 'listo', 'entregado'];

  function tablaPedidos(filas, conAcciones) {
    if (!filas || filas.length === 0) return [crear('p', 'empty', 'No hay pedidos.')];

    var titulos = ['#', 'Mesa', 'Cliente', 'Estado', 'Total|num', 'Fecha'];
    if (conAcciones) titulos.push('Acciones');

    var cuerpo = crear('tbody', null, filas.map(function (p) {
      var estadoActual = String(p.estado || '').toLowerCase();
      var claseEstado = ESTADOS_PEDIDO.indexOf(estadoActual) >= 0 ? ' badge-' + estadoActual : '';
      var mesa = p.mesa ? p.mesa.numero : '—';
      var cliente = p.cliente ? (p.cliente.nombre || p.cliente.usuario) : '—';
      var celdas = [
        celda(p.id),
        celda(mesa),
        celda(cliente),
        celda(crear('span', 'badge' + claseEstado, estadoActual)),
        celda(money(p.total), 'num'),
        celda(new Date(p.creadoEn).toLocaleString('es-AR')),
      ];
      if (conAcciones) {
        celdas.push(celda(selector('sel-estado', 'data-pedido', p.id, ESTADOS_PEDIDO, estadoActual)));
      }
      return crear('tr', null, celdas);
    }));

    return [encabezado(titulos), cuerpo];
  }

  function cargarPedidos() {
    window.consultar(QUERY_PEDIDOS).then(function (data) {
      var pedidos = data.pedidos || [];
      reemplazar($('#tabla-pedidos'), tablaPedidos(pedidos, true));
      reemplazar($('#tabla-ultimos'), tablaPedidos(pedidos.slice(0, 5), false));
    }).catch(function () {
      reemplazar($('#tabla-pedidos'), [crear('p', 'empty', 'No se pudieron cargar los pedidos.')]);
    });
  }

  function cambiarEstado(evento) {
    var select = evento.target.closest('.sel-estado');
    if (!select) return;
    var id = select.getAttribute('data-pedido');
    window.consultar(MUTATION_CAMBIAR_ESTADO, {
      id: String(id),
      estado: String(select.value).toUpperCase(),
    }).then(function () {
      cargarPedidos();
    }).catch(function (err) {
      alert('No se pudo cambiar el estado: ' + (err.message || 'error'));
      cargarPedidos();
    });
  }

  /* ------------------------------------------------------------- productos */
  function cargarProductos() {
    window.consultar(QUERY_PRODUCTOS).then(function (data) {
      var productos = data.productos || [];
      productosCache = {};

      var cuerpo = crear('tbody', null, productos.map(function (p) {
        productosCache[p.id] = p;
        var borrar = crear('button', 'link-danger', 'Borrar');
        borrar.setAttribute('data-borrar', String(p.id));
        return crear('tr', null, [
          celda(p.id),
          celda(p.nombre),
          celda(String(p.tipo || '').toLowerCase()),
          celda(p.variedad ? p.variedad.nombre : '—'),
          celda(money(p.precio), 'num'),
          celda(borrar),
        ]);
      }));

      reemplazar($('#tabla-productos'), [
        encabezado(['#', 'Nombre', 'Tipo', 'Origen', 'Precio|num', 'Acciones']),
        cuerpo,
      ]);
    }).catch(function () {
      reemplazar($('#tabla-productos'), [crear('p', 'empty', 'No se pudieron cargar los productos.')]);
    });
  }

  function guardarProducto(evento) {
    evento.preventDefault();
    var caja = $('#producto-feedback');
    var id = $('#producto-id').value;

    var input = {
      nombre: $('#p-nombre').value,
      tipo: String($('#p-tipo').value || '').toUpperCase(),
      origen: $('#p-variedad').value || null,
      tamanio: $('#p-tamano').value || null,
      gramosCafe: $('#p-gramos').value ? Number($('#p-gramos').value) : null,
      precioBase: Number($('#p-precio-base').value || 0),
      descripcion: $('#p-descripcion').value || '',
    };

    var peticion = id
      ? window.consultar(MUTATION_ACTUALIZAR_PRODUCTO, { id: String(id), input: input })
      : window.consultar(MUTATION_CREAR_PRODUCTO, { input: input });

    peticion.then(function () {
      feedback(caja, 'Producto guardado correctamente.', true);
      $('#form-producto').reset();
      $('#producto-id').value = '';
      cargarProductos();
    }).catch(function (err) {
      feedback(caja, 'No se pudo guardar: ' + (err.message || 'error desconocido'), false);
    });
  }

  function borrarProducto(evento) {
    var btn = evento.target.closest('[data-borrar]');
    if (!btn) return;
    var id = btn.getAttribute('data-borrar');
    if (!confirm('¿Borrar el producto #' + id + '?')) return;

    window.consultar(MUTATION_ELIMINAR_PRODUCTO, { id: String(id) }).then(function () {
      cargarProductos();
    }).catch(function (err) {
      alert('No se pudo borrar: ' + (err.message || 'error'));
      cargarProductos();
    });
  }

  function limpiarFormularioProducto() {
    $('#form-producto').reset();
    $('#producto-id').value = '';
  }

  /* ---------------------------------------------------------------- upload */
  function subirArchivo(evento) {
    evento.preventDefault();
    var caja = $('#upload-feedback');
    var input = $('#archivo-subida');
    if (!input.files || !input.files[0]) {
      feedback(caja, 'Elegí un archivo primero.', false);
      return;
    }

    window.subirImagen(input.files[0]).then(function (resp) {
      feedback(caja, 'Archivo subido a ' + resp.url, true);
    }).catch(function (err) {
      feedback(caja, 'No se pudo subir: ' + (err.message || 'error desconocido'), false);
    });
  }

  /* -------------------------------------------------------------- reportes */
  function cargarReportes() {
    window.consultar(QUERY_RESUMEN).then(function (data) {
      var r = data.resumenDeVentas;
      var mas = r.masVendido;
      renderKpis($('#kpis-reportes'), [
        { label: 'Facturación', value: money(r.facturado) },
        { label: 'Pedidos', value: r.pedidos },
        { label: 'Ticket promedio', value: money(r.ticketPromedio) },
        { label: 'Más vendido', value: mas && mas.producto ? mas.producto.nombre + ' (' + mas.unidades + ')' : '—' },
      ]);
    }).catch(function () {
      renderKpis($('#kpis-reportes'), []);
    });
  }

  function consultarVentas() {
    var caja = $('#reporte-feedback');

    window.consultar(QUERY_REPORTE_ORIGEN, {}).then(function (data) {
      var filas = data.reportePorOrigen || [];
      reemplazar($('#tabla-ventas'), [
        encabezado(['Origen', 'Unidades|num', 'Total|num']),
        crear('tbody', null, filas.map(function (v) {
          return crear('tr', null, [
            celda(v.origen),
            celda(v.unidades, 'num'),
            celda(money(v.facturado), 'num'),
          ]);
        })),
      ]);
      feedback(caja, 'Consulta realizada.', true);
    }).catch(function (err) {
      feedback(caja, 'Error: ' + (err.message || 'desconocido'), false);
      reemplazar($('#tabla-ventas'), []);
    });
  }

  /* -------------------------------------------------------------- usuarios */
  function cargarUsuarios() {
    window.consultar(QUERY_USUARIOS).then(function (data) {
      var usuarios = data.usuarios || [];
      reemplazar($('#tabla-usuarios'), [
        encabezado(['#', 'Usuario', 'Nombre', 'Rol', 'Acciones']),
        crear('tbody', null, usuarios.map(function (u) {
          var rolActual = String(u.rol || '').toLowerCase();
          return crear('tr', null, [
            celda(u.id),
            celda(u.usuario),
            celda(u.nombre || '—'),
            celda(crear('span', 'badge' + (rolActual === 'admin' ? ' badge-admin' : ''), rolActual)),
            celda(selector('sel-rol', 'data-usuario', u.id, ['cliente', 'mozo', 'barista', 'admin'], rolActual)),
          ]);
        })),
      ]);
    }).catch(function () {
      reemplazar($('#tabla-usuarios'), [crear('p', 'empty', 'No se pudieron cargar los usuarios.')]);
    });
  }

  function cambiarRol(evento) {
    var select = evento.target.closest('.sel-rol');
    if (!select) return;
    var id = select.getAttribute('data-usuario');

    window.consultar(MUTATION_CAMBIAR_ROL, {
      usuarioId: String(id),
      rol: String(select.value).toUpperCase(),
    }).then(function () {
      cargarUsuarios();
    }).catch(function (err) {
      alert('No se pudo actualizar: ' + (err.message || 'error'));
      cargarUsuarios();
    });
  }

  function cambiarPassword(evento) {
    evento.preventDefault();
    var caja = $('#password-feedback');
    window.consultar(MUTATION_CAMBIAR_PASSWORD, {
      nueva: $('#nueva-password').value,
    }).then(function () {
      feedback(caja, 'Contraseña actualizada.', true);
      $('#nueva-password').value = '';
    }).catch(function (err) {
      feedback(caja, 'No se pudo cambiar: ' + (err.message || 'error desconocido'), false);
    });
  }

  /* ----------------------------------------------------------- herramientas */
  function probarConexion(evento) {
    evento.preventDefault();
    var salida = $('#salida-conexion');
    salida.textContent = 'Probando…';

    window.consultar(MUTATION_PROBAR_CONEXION, {
      host: $('#conexion-host').value,
    }).then(function (data) {
      var resp = data.probarConexion;
      salida.textContent =
        '$ ' + resp.comando + '\n\n' +
        (resp.salida || '') +
        (resp.error ? '\n[stderr]\n' + resp.error : '');
    }).catch(function (err) {
      salida.textContent = 'Error: ' + (err.message || 'desconocido');
    });
  }

  /* ------------------------------------------------------------------ tabs */
  function activarTab(evento) {
    var tab = evento.target.closest('.tab');
    if (!tab) return;
    mostrarVista(tab.getAttribute('data-vista'));
  }

  var VISTAS = {
    resumen: 'Resumen',
    pedidos: 'Pedidos',
    productos: 'Productos',
    reportes: 'Reportes',
    usuarios: 'Usuarios',
    herramientas: 'Herramientas',
  };

  function mostrarVista(vista) {
    if (!Object.prototype.hasOwnProperty.call(VISTAS, vista)) return;
    var tab = $('.tab[data-vista="' + vista + '"]');
    $$('.tab').forEach(function (t) { t.classList.remove('is-active'); });
    tab.classList.add('is-active');
    $$('.tab-panel').forEach(function (p) {
      p.classList.toggle('is-active', p.getAttribute('data-panel') === vista);
    });
  }

  /* ------------------------------------------------------------------ init */
  function init() {
    var params = new URLSearchParams(window.location.search);
    var objetivo = params.get('vista');
    if (objetivo && Object.prototype.hasOwnProperty.call(VISTAS, objetivo)) {
      $('#panel-bienvenida').textContent = 'Panel ' + VISTAS[objetivo];
      mostrarVista(objetivo);
    }

    $('#form-login').addEventListener('submit', iniciarSesion);
    $('#btn-logout').addEventListener('click', cerrarSesion);
    $('#btn-refrescar').addEventListener('click', cargarTodo);
    $('#tabs').addEventListener('click', activarTab);
    $('#tabla-pedidos').addEventListener('change', cambiarEstado);
    $('#tabla-productos').addEventListener('click', borrarProducto);
    $('#form-producto').addEventListener('submit', guardarProducto);
    $('#btn-limpiar-producto').addEventListener('click', limpiarFormularioProducto);
    $('#form-upload').addEventListener('submit', subirArchivo);
    $('#form-password').addEventListener('submit', cambiarPassword);
    $('#btn-reporte-variedad').addEventListener('click', consultarVentas);
    $('#tabla-usuarios').addEventListener('change', cambiarRol);
    $('#form-conexion').addEventListener('submit', probarConexion);

    // ¿Ya hay sesión?
    window.consultar(QUERY_YO).then(function (data) {
      if (data && data.yo) {
        usuario = data.yo;
        mostrarPanel();
      }
    }).catch(function () {});
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();