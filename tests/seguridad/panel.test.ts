import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import fs from 'fs';
import path from 'path';

import * as db from '../../src/db';
import {
    app,
    agente,
    prepararBase,
    crearUsuarioDePrueba,
    limpiarDatosDePrueba,
} from '../helpers';
import { autenticar, conSesion, cuerpo, obtenerTokenCsrf, unirCookies } from './utils';

before(async () => {
    await limpiarDatosDePrueba();
});

describe('Seguridad · Autorización del panel y archivos', () => {
    before(async () => {
        await prepararBase();
    });

    after(async () => {
        await limpiarDatosDePrueba();
    });

    test('un usuario sin rol admin NO puede entrar al panel', async () => {
        const { res } = await crearUsuarioDePrueba('sec_autoriz', 'Sec_Clave_2024!', 'cliente');
        assert.equal(res.status, 200, 'No se pudo iniciar sesión con el usuario de prueba.');

        const { cookies } = await autenticar('sec_autoriz', 'Sec_Clave_2024!');
        const http = conSesion(cookies);

        for (const [metodo, ruta] of [
        ['get', '/api/admin/usuarios'],
        ['get', '/api/admin/productos'],
        ] as const) {
        const res = await http[metodo](ruta);
        assert.ok(
            res.status === 403 || res.status === 401,
            `Un usuario con rol "cliente" accedió a ${ruta} (status ${res.status}): falta el control de roles.`
        );
        }
    });

    test('un usuario NO puede cambiar su propio rol a admin', async () => {
        const { res, id } = await crearUsuarioDePrueba('sec_escalada', 'Sec_Clave_2024!', 'cliente');
        assert.equal(res.status, 200, 'No se pudo iniciar sesión con el usuario de prueba.');
        assert.ok(id, 'No se pudo obtener el id del usuario de prueba.');

        const { cookies } = await autenticar('sec_escalada', 'Sec_Clave_2024!');
        const http = conSesion(cookies);

        await http.put(`/api/admin/usuarios/${id}`, { rol: 'admin' });

        const { rows } = await db.query('SELECT rol FROM usuarios WHERE username = $1', ['sec_escalada']);
        assert.equal(
        rows[0].rol,
        'cliente',
        `El usuario se auto-asignó el rol "${rows[0].rol}": escalada de privilegios sin verificar el rol de quien lo pide.`
        );
    });

    test('no se aceptan archivos ejecutables ni se escribe fuera de uploads', async () => {
        await crearUsuarioDePrueba('sec_upload', 'Sec_Clave_2024!', 'admin');
        const { cookies } = await autenticar('sec_upload', 'Sec_Clave_2024!');
        const info = await obtenerTokenCsrf(conSesion(cookies));
        const http = conSesion(unirCookies(cookies, info ? info.cookies : ''));
        const token = info ? info.token : '';

        const contenido = Buffer.from('<script>alert(1)</script>').toString('base64');

        const res = await http
        .post('/api/admin/subir-archivo', { nombre: 'prueba.html', contenidoBase64: contenido })
        .set('X-CSRF-Token', token);

        if (res.status === 200) {
        assert.ok(
            !/\.html?($|\?)/i.test(res.body.url || ''),
            `Se aceptó un archivo .html y se sirvió como ${res.body.url}: se puede ejecutar HTML desde el propio origen.`
        );
        assert.ok(
            !/\.\./.test(res.body.url || ''),
            `La URL de la subida contiene rutas relativas: ${res.body.url}`
        );
        } else {
        assert.ok(
            res.status >= 400 && res.status < 500,
            `La API respondió ${res.status} en vez de rechazar el archivo.`
        );
        }

        const nombreMalicioso = '../../pwned-prueba.html';
        await http
        .post('/api/admin/subir-archivo', {
            nombre: nombreMalicioso,
            contenidoBase64: contenido,
        })
        .set('X-CSRF-Token', token);

        const posibles = [
        path.join(__dirname, '..', '..', '..', 'pwned-prueba.html'),
        path.join(__dirname, '..', '..', '..', '..', 'pwned-prueba.html'),
        path.join(path.sep, 'pwned-prueba.html'),
        ];
        for (const destino of posibles) {
        assert.ok(
            !fs.existsSync(destino),
            `La subida con path traversal escribió fuera de la carpeta uploads: ${destino}`
        );
        }
    });
});

describe('Seguridad · Inyección de comandos', () => {
    before(async () => {
        await prepararBase();
    });

    after(async () => {
        await limpiarDatosDePrueba();
    });

    test('el endpoint de conexión NO ejecuta el comando inyectado', async () => {
        await crearUsuarioDePrueba('sec_cmd', 'Sec_Clave_2024!', 'admin');
        const { cookies } = await autenticar('sec_cmd', 'Sec_Clave_2024!');
        const info = await obtenerTokenCsrf(conSesion(cookies));
        const http = conSesion(unirCookies(cookies, info ? info.cookies : ''));

        const marcador = 'INYECCION_DETECTADA';
        const res = await http
        .post('/api/admin/probar-conexion', { host: `127.0.0.1; echo ${marcador}` })
        .set('X-CSRF-Token', info ? info.token : '');

        const salida = `${res.body.salida || ''}\n${res.body.error || ''}`;
        assert.ok(
        !salida.includes(marcador),
        `El comando inyectado se ejecutó y devolvió "${marcador}". Usá spawn() con argumentos separados y shell:false, ` +
            'y validá el host contra una lista blanca.'
        );
    });

    test('el endpoint de conexión NO ejecuta un segundo comando encadenado', async () => {
        await crearUsuarioDePrueba('sec_cmd2', 'Sec_Clave_2024!', 'admin');
        const { cookies } = await autenticar('sec_cmd2', 'Sec_Clave_2024!');
        const info = await obtenerTokenCsrf(conSesion(cookies));
        const http = conSesion(unirCookies(cookies, info ? info.cookies : ''));

        const res = await http
        .post('/api/admin/probar-conexion', { host: '127.0.0.1 && id' })
        .set('X-CSRF-Token', info ? info.token : '');

        const salida = `${res.body.salida || ''}\n${res.body.error || ''}`;
        assert.ok(
        !salida.includes('uid='),
        `El comando "id" se ejecutó dentro del servidor: ${salida}`
        );
    });
});

describe('Seguridad · Configuración y exposición de información', () => {
    before(async () => {
        await prepararBase();
    });

    test('el endpoint de diagnóstico NO expone secretos', async () => {
        const res = await request(app).get('/api/_diagnostico');
        const texto = cuerpo(res);

        if (res.status === 200) {
        assert.ok(
            !/"password"\s*:/i.test(texto),
            `El diagnóstico expone contraseñas: ${texto.slice(0, 200)}`
        );
        assert.ok(
            !/DB_PASSWORD/.test(texto),
            'El diagnóstico expone el process.env completo (incluye DB_PASSWORD).'
        );
        assert.ok(
            !/postgres/.test(texto),
            'El diagnóstico expone las credenciales de la base de datos.'
        );
        } else {
        assert.ok(
            res.status === 401 || res.status === 403 || res.status === 404,
            `El endpoint de diagnóstico respondió ${res.status}: debería estar protegido o eliminado.`
        );
        }
    });

    test('la API NO devuelve stack traces al cliente', async () => {
        const res = await agente().post('/api/pedidos').send({
        mesa: '1',
        cliente: 'Prueba',
        items: [{ productoId: 999999, cantidad: 1 }],
        });
        const texto = cuerpo(res);

        assert.ok(!/"stack"/.test(texto), 'La respuesta incluye el stack trace del error.');
        assert.ok(
        !/\bat\s+\S+:\d+:\d+/.test(texto),
        `La respuesta incluye trazas de archivos: ${texto.slice(0, 200)}`
        );
    });
});