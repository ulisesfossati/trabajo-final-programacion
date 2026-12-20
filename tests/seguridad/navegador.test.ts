import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import fs from 'fs';
import path from 'path';

import {
    app,
    agente,
    prepararBase,
    login,
    productoPorNombre,
    crearUsuarioDePrueba,
    MARCA_PRUEBA,
    limpiarDatosDePrueba,
} from '../helpers';
import { autenticar, conSesion, cuerpo, obtenerTokenCsrf, unirCookies } from './utils';

before(async () => {
    await limpiarDatosDePrueba();
});

describe('Seguridad · Cross-Site Scripting', () => {
    before(async () => {
        await prepararBase();
    });

    test('el servidor NO devuelve HTML sin escapar en los errores', async () => {
        const payload = '<script>alert(1)</script>';
        const res = await agente().get(`/api/productos/${encodeURIComponent(payload)}`);
        const texto = cuerpo(res);

        assert.ok(
        !/<script/i.test(texto),
        `La respuesta del servidor devuelve el HTML recibido tal cual: ${texto}`
        );
    });

    test('el login NO devuelve HTML sin escapar en el mensaje de error', async () => {
        const res = await login(agente(), '<img src=x onerror=alert(1)>', 'x');
        const texto = cuerpo(res);

        assert.ok(
        !/<img/i.test(texto),
        `El mensaje de error del login devuelve HTML sin escapar: ${texto}`
        );
    });

    test('el cliente NO inserta datos con innerHTML', () => {
        const dir = path.join(__dirname, '..', '..', 'src', 'public', 'js');
        const archivos = fs.readdirSync(dir).filter((f) => f.endsWith('.js'));

        const conInnerHtml = [];
        for (const archivo of archivos) {
        const contenido = fs.readFileSync(path.join(dir, archivo), 'utf8');
        if (/DOMPurify/i.test(contenido)) continue;
        if (/\.innerHTML\s*=/.test(contenido)) {
            conInnerHtml.push(`src/public/js/${archivo}`);
        }
        }

        assert.deepEqual(
        conInnerHtml,
        [],
        `Estos archivos siguen inyectando con innerHTML: ${conInnerHtml.join(', ')}. Usá textContent o document.createElement.`
        );
    });
});

describe('Seguridad · CSRF', () => {
    before(async () => {
        await prepararBase();
    });

    after(async () => {
        await limpiarDatosDePrueba();
    });

    test('existe un token anti-CSRF y las peticiones sin token se rechazan', async () => {
        await crearUsuarioDePrueba('sec_csrf', 'Sec_Clave_2024!', 'admin');
        const { res: loginRes, cookies } = await autenticar('sec_csrf', 'Sec_Clave_2024!');
        assert.equal(loginRes.status, 200, 'No se pudo iniciar sesión con el usuario de prueba.');

        const info = await obtenerTokenCsrf(conSesion(cookies));
        assert.ok(
        info && info.token,
        'No se encontró ningún token anti-CSRF. La app debe generar un token aleatorio por sesión, ' +
            'exponerlo (por ejemplo GET /api/csrf-token) y validarlo en el servidor.'
        );

        const producto = await productoPorNombre('Espresso Pocillo Brasil');
        const cuerpoPedido = {
        mesa: '1',
        cliente: MARCA_PRUEBA,
        items: [{ productoId: producto.id, cantidad: 1 }],
        };

        const sinToken = await conSesion(cookies).post('/api/pedidos', cuerpoPedido);
        assert.ok(
        sinToken.status >= 400,
        `La API aceptó un POST sin token anti-CSRF (status ${sinToken.status}).`
        );

        const conToken = await conSesion(unirCookies(cookies, info.cookies))
        .post('/api/pedidos', Object.assign({}, cuerpoPedido, { _csrf: info.token }))
        .set('X-CSRF-Token', info.token);
        assert.ok(
        conToken.status < 500,
        `La API devolvió ${conToken.status} al enviar el token: revisá la verificación.`
        );
    });
});

describe('Seguridad · Cabeceras', () => {
    before(async () => {
        await prepararBase();
    });

    test('el sitio envía cabeceras de seguridad', async () => {
        const res = await request(app).get('/');
        const headers = res.headers;

        assert.ok(
        headers['content-security-policy'],
        'Falta la cabecera Content-Security-Policy (probá helmet con contentSecurityPolicy).'
        );
        assert.ok(
        /nosniff/i.test(headers['x-content-type-options'] || ''),
        'Falta X-Content-Type-Options: nosniff.'
        );
        assert.ok(
        headers['x-frame-options'] || /frame-ancestors/i.test(headers['content-security-policy'] || ''),
        'Falta la protección contra clickjacking (X-Frame-Options o frame-ancestors).'
        );
        assert.ok(headers['referrer-policy'], 'Falta la cabecera Referrer-Policy.');
    });
});