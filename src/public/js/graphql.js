/* =============================================================================
   Cafetería Origen — cliente de la API
   Es el ÚNICO archivo del sitio que hace fetch: las pantallas llaman a
   consultar() y a subirImagen().
   ============================================================================= */
(function () {
  'use strict';

  var RUTA_GRAPHQL = '/graphql';
  // La subida de imágenes sigue siendo REST: GraphQL no transporta archivos.
  var RUTA_IMAGENES = '/api/admin/subir-archivo';
  var RUTA_TOKEN_CSRF = '/api/csrf-token';

  // La ruta REST avisa el error con el estado HTTP: se traduce al código de GraphQL.
  var CODIGO_POR_ESTADO = { 400: 'BAD_USER_INPUT', 401: 'UNAUTHENTICATED', 403: 'FORBIDDEN', 413: 'BAD_USER_INPUT' };

  var SIN_CONEXION = 'No se pudo conectar con el servidor. Probá de nuevo.';
  var ERROR_GENERICO = 'Ocurrió un error. Probá de nuevo.';

  /**
   * Error de la API. `codigo` es el extensions.code del primer error y
   * `errores` trae la lista completa. `message` se puede mostrar tal cual,
   * siempre con textContent.
   */
  function errorDeApi(mensaje, codigo, errores) {
    var error = new Error(mensaje);
    error.codigo = codigo || 'INTERNAL_SERVER_ERROR';
    error.errores = errores || [];
    return error;
  }

  function sinConexion() {
    throw errorDeApi(SIN_CONEXION, 'SIN_CONEXION');
  }

  function leerJson(res) {
    return res.json().catch(function () { return null; });
  }

  /**
   * Ejecuta una operación de GraphQL.
   *
   * `operacion` es una constante con nombre. Los valores del usuario viajan
   * SIEMPRE en `variables`: concatenarlos en el texto de la operación es la
   * inyección de GraphQL.
   *
   * Resuelve con `data`. Si la respuesta trae `errors` rechaza con un Error,
   * aunque el HTTP sea 200: en GraphQL el estado HTTP no dice si salió bien.
   */
  function consultar(operacion, variables) {
    return fetch(RUTA_GRAPHQL, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: operacion, variables: variables || {} }),
    }).then(leerJson, sinConexion).then(function (cuerpo) {
      if (!cuerpo) throw errorDeApi(ERROR_GENERICO);
      if (cuerpo.errors && cuerpo.errors.length) {
        var primero = cuerpo.errors[0];
        throw errorDeApi(
          primero.message || ERROR_GENERICO,
          primero.extensions && primero.extensions.code,
          cuerpo.errors
        );
      }
      return cuerpo.data;
    });
  }

  /* ------------------------------------------------------------- imágenes */
  // La ruta REST conserva el token anti-CSRF del TP4 (#8).
  var tokenCsrf = null;

  function obtenerTokenCsrf() {
    if (!tokenCsrf) {
      tokenCsrf = fetch(RUTA_TOKEN_CSRF, { credentials: 'same-origin' })
        .then(function (res) { return res.json(); })
        .then(function (data) { return data.token || ''; })
        .catch(function () { tokenCsrf = null; return ''; });
    }
    return tokenCsrf;
  }

  function leerComoBase64(archivo) {
    return new Promise(function (resolver, rechazar) {
      var lector = new FileReader();
      lector.onload = function () {
        resolver(String(lector.result).split(',')[1] || '');
      };
      lector.onerror = function () {
        rechazar(errorDeApi('No se pudo leer el archivo.', 'BAD_USER_INPUT'));
      };
      lector.readAsDataURL(archivo);
    });
  }

  /**
   * Sube una imagen (un File de un <input type="file">) por la ruta REST.
   * Resuelve con { url, bytes }. Rechaza con un Error igual al de consultar().
   */
  function subirImagen(archivo) {
    return Promise.all([leerComoBase64(archivo), obtenerTokenCsrf()]).then(function (partes) {
      return fetch(RUTA_IMAGENES, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': partes[1] },
        body: JSON.stringify({ nombre: archivo.name, contenidoBase64: partes[0] }),
      }).catch(sinConexion);
    }).then(function (res) {
      // Si el token venció se pide otro para la próxima vez.
      if (res.status === 403) tokenCsrf = null;
      return leerJson(res).then(function (cuerpo) {
        if (!res.ok || !cuerpo) {
          throw errorDeApi((cuerpo && cuerpo.error) || ERROR_GENERICO, CODIGO_POR_ESTADO[res.status]);
        }
        return { url: cuerpo.url, bytes: cuerpo.bytes };
      });
    });
  }

  window.consultar = consultar;
  window.subirImagen = subirImagen;
})();
