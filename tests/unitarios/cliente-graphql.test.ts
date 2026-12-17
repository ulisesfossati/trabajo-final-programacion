import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { describe, expect, it, vi } from 'vitest';

const RUTA_DEL_CLIENTE = path.join(__dirname, '../../src/public/js/graphql.js');

interface Peticion {
  method?: string;
  credentials?: string;
  headers?: Record<string, string>;
  body?: string;
}

interface Respuesta {
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
}

type FetchFalso = (url: string, peticion?: Peticion) => Promise<Respuesta>;

interface Cliente {
  consultar: (operacion: string, variables?: Record<string, unknown>) => Promise<unknown>;
  subirImagen: (archivo: { name: string }) => Promise<{ url: string; bytes: number }>;
}

/** El FileReader del navegador, reducido a lo que usa el cliente. */
class LectorFalso {
  result = 'data:image/png;base64,QUJD';
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;

  readAsDataURL(): void {
    this.onload?.();
  }
}

function respuesta(cuerpo: unknown, status = 200): Respuesta {
  return { ok: status < 400, status, json: async () => cuerpo };
}

/** Carga el archivo tal como lo hace el navegador: sin módulos, sobre `window`. */
function cargarCliente(fetchFalso: FetchFalso): Cliente {
  const ventana: Partial<Cliente> = {};
  vm.runInNewContext(fs.readFileSync(RUTA_DEL_CLIENTE, 'utf8'), {
    window: ventana,
    fetch: fetchFalso,
    FileReader: LectorFalso,
    Promise,
    Error,
  });
  if (!ventana.consultar || !ventana.subirImagen) {
    throw new Error('graphql.js no expone consultar y subirImagen en window.');
  }
  return { consultar: ventana.consultar, subirImagen: ventana.subirImagen };
}

const MENU = 'query MenuDelSitio($filtro: FiltroProductos) { productos(filtro: $filtro) { id nombre precio } }';

describe('consultar', () => {
  it('manda la operación y las variables por POST a /graphql, con la cookie de sesión', async () => {
    const fetchFalso = vi.fn<FetchFalso>(async () => respuesta({ data: { productos: [] } }));
    const { consultar } = cargarCliente(fetchFalso);

    await consultar(MENU, { filtro: { tipo: 'EXPRESO' } });

    expect(fetchFalso).toHaveBeenCalledTimes(1);
    const [url, peticion] = fetchFalso.mock.calls[0];
    expect(url).toBe('/graphql');
    expect(peticion?.method).toBe('POST');
    expect(peticion?.credentials).toBe('same-origin');
    expect(peticion?.headers?.['Content-Type']).toBe('application/json');
    expect(JSON.parse(peticion?.body ?? '')).toEqual({ query: MENU, variables: { filtro: { tipo: 'EXPRESO' } } });
  });

  it('resuelve con data', async () => {
    const productos = [{ id: '1', nombre: 'Espresso', precio: 3200 }];
    const { consultar } = cargarCliente(async () => respuesta({ data: { productos } }));

    await expect(consultar(MENU)).resolves.toEqual({ productos });
  });

  it('con errors rechaza aunque el HTTP sea 200, con el mensaje y el código del primero', async () => {
    const errores = [
      { message: 'No tenés permisos para esta operación.', extensions: { code: 'FORBIDDEN' } },
      { message: 'Otro error.', extensions: { code: 'NOT_FOUND' } },
    ];
    const { consultar } = cargarCliente(async () => respuesta({ data: null, errors: errores }));

    await expect(consultar(MENU)).rejects.toMatchObject({
      message: 'No tenés permisos para esta operación.',
      codigo: 'FORBIDDEN',
      errores,
    });
  });

  it('un error sin código queda como INTERNAL_SERVER_ERROR', async () => {
    const { consultar } = cargarCliente(async () => respuesta({ errors: [{ message: 'Falló.' }] }));

    await expect(consultar(MENU)).rejects.toMatchObject({ message: 'Falló.', codigo: 'INTERNAL_SERVER_ERROR' });
  });

  it('sin conexión rechaza con SIN_CONEXION y un mensaje que no es el de la red', async () => {
    const { consultar } = cargarCliente(async () => {
      throw new TypeError('Failed to fetch');
    });

    const error = await consultar(MENU).catch((e: unknown) => e);

    expect(error).toMatchObject({ codigo: 'SIN_CONEXION' });
    expect(error).not.toMatchObject({ message: 'Failed to fetch' });
  });

  it('una respuesta que no es JSON rechaza en vez de resolver con nada', async () => {
    const { consultar } = cargarCliente(async () => ({
      ok: false,
      status: 502,
      json: async () => {
        throw new SyntaxError('Unexpected token <');
      },
    }));

    await expect(consultar(MENU)).rejects.toMatchObject({ codigo: 'INTERNAL_SERVER_ERROR' });
  });
});

describe('subirImagen', () => {
  const archivo = { name: 'medialuna.png' };

  it('manda la imagen en base64 con el token anti-CSRF y resuelve con la url', async () => {
    const fetchFalso = vi.fn<FetchFalso>(async (url) =>
      url === '/api/csrf-token'
        ? respuesta({ token: 'token-de-prueba' })
        : respuesta({ url: '/uploads/abc.png', bytes: 3 })
    );
    const { subirImagen } = cargarCliente(fetchFalso);

    await expect(subirImagen(archivo)).resolves.toEqual({ url: '/uploads/abc.png', bytes: 3 });

    const subida = fetchFalso.mock.calls.find(([url]) => url !== '/api/csrf-token');
    expect(subida?.[1]?.method).toBe('POST');
    expect(subida?.[1]?.headers?.['X-CSRF-Token']).toBe('token-de-prueba');
    expect(JSON.parse(subida?.[1]?.body ?? '')).toEqual({ nombre: 'medialuna.png', contenidoBase64: 'QUJD' });
  });

  it('un rechazo de la ruta llega con el mismo formato que los errores de consultar', async () => {
    const { subirImagen } = cargarCliente(async (url) =>
      url === '/api/csrf-token'
        ? respuesta({ token: 'token-de-prueba' })
        : respuesta({ error: 'Extensión de archivo no permitida.' }, 400)
    );

    await expect(subirImagen(archivo)).rejects.toMatchObject({
      message: 'Extensión de archivo no permitida.',
      codigo: 'BAD_USER_INPUT',
    });
  });
});
