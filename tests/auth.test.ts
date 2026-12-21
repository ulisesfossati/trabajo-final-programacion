import { it, beforeAll, describe, expect } from 'vitest';
import {
  agente,
  prepararBase,
  login,
  crearUsuarioDePrueba,
  postConToken,
} from './helpers';

/**
 * Tests de autenticación.
 *
 * NO dependen de las contraseñas de la carga inicial: cada usuario de prueba
 * se crea con una contraseña conocida. Así el grupo puede cambiar (o
 * strengthen) las credenciales de ejemplo sin romper la suite.
 */

describe('Autenticación', () => {
  beforeAll(async () => {
    await prepararBase();
  });
  
  it('el login con credenciales válidas devuelve la sesión', async () => {
    await crearUsuarioDePrueba('func_admin', 'Clave_Funcional_2024!', 'admin');
    const res = await login(agente(), 'func_admin', 'Clave_Funcional_2024!');

    expect(res.status).toBe(200);
    expect(res.body.usuario.username).toBe('func_admin');
    expect(res.body.usuario.rol).toBe('admin');
  });

  it('GET /api/auth/yo devuelve el usuario de la sesión', async () => {
    await crearUsuarioDePrueba('func_barista', 'Clave_Funcional_2024!', 'barista');

    const http = agente();
    await login(http, 'func_barista', 'Clave_Funcional_2024!');

    const res = await http.get('/api/auth/yo');
    expect(res.status).toBe(200);
    expect(res.body.usuario.username).toBe('func_barista');
    expect(res.body.usuario.rol).toBe('barista');
  });

  it('un password incorrecto es rechazado', async () => {
    await crearUsuarioDePrueba('func_mal', 'Clave_Funcional_2024!', 'barista');
    const res = await login(agente(), 'func_mal', 'contraseña-equivocada');
    expect(res.status).toBe(401);
  });

  it('un usuario inexistente es rechazado', async () => {
    const res = await login(agente(), 'usuario-fantasma', 'loquesea');
    expect(res.status).toBe(401);
  });

  it('sin sesión, /api/auth/yo responde 401', async () => {
    const res = await agente().get('/api/auth/yo');
    expect(res.status).toBe(401);
  });

  it('el logout responde 200', async () => {
    await crearUsuarioDePrueba('func_logout', 'Clave_Funcional_2024!', 'mozo');

    const http = agente();
    await login(http, 'func_logout', 'Clave_Funcional_2024!');

    const res = await postConToken(http, '/api/auth/logout', {});
    expect(res.status).toBe(200);
  });
});