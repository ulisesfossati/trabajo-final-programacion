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
    cookieCruda,
    MARCA_PRUEBA,
    limpiarDatosDePrueba,
} from '../helpers';
import { autenticar, conSesion, obtenerTokenCsrf, unirCookies, valorSid } from './utils';

before(async () => {
    await limpiarDatosDePrueba();
});

describe('Seguridad · Autenticación y sesiones', () => {
    before(async () => {
        await prepararBase();
    });

    after(async () => {
        await limpiarDatosDePrueba();
    });

    test('las contraseñas NO se guardan en texto plano', async () => {
        const { rows } = await db.query('SELECT username, password FROM usuarios');

        const enClaro = rows.filter(
        (u) => typeof u.password !== 'string' || !/^\$2[aby]\$\d{2}\$/.test(u.password)
        );

        assert.equal(
        enClaro.length,
        0,
        `Contraseñas sin hashear: ${enClaro.map((u) => u.username).join(', ')}. ` +
            'Usá bcryptjs (bcrypt.hash / bcrypt.compare). Si la base ya tenía las contraseñas en claro, ' +
            'regenerala con `docker compose down -v && docker compose up -d` o hacé que la carga inicial ' +
            'actualice los hashes.'
        );
    });

    test('la cookie de sesión lleva HttpOnly, Secure y SameSite', async () => {
        await crearUsuarioDePrueba('sec_cookie', 'Sec_Clave_2024!', 'barista');
        const res = await request(app)
        .post('/api/auth/login')
        .send({ username: 'sec_cookie', password: 'Sec_Clave_2024!' });

        const cookie = cookieCruda(res);
        assert.ok(/HttpOnly/i.test(cookie), `La cookie de sesión no tiene HttpOnly: ${cookie}`);
        assert.ok(/SameSite/i.test(cookie), `La cookie de sesión no tiene SameSite: ${cookie}`);

        if (process.env.NODE_ENV === 'production') {
        assert.ok(/Secure/i.test(cookie), `La cookie de sesión no tiene Secure: ${cookie}`);
        } else {
        const fuente = fs.readFileSync(
            path.join(__dirname, '..', '..', 'src', 'middleware', 'sesion.ts'),
            'utf8'
        );
        assert.ok(
            /secure\s*:/.test(fuente),
            'La cookie de sesión no configura la bandera Secure (src/middleware/sesion.ts).'
        );
        }
    });

    test('el identificador de sesión es aleatorio y no predecible', async () => {
        await crearUsuarioDePrueba('sec_sid', 'Sec_Clave_2024!', 'barista');

        const ids = [];
        for (let i = 0; i < 3; i++) {
        const res = await request(app)
            .post('/api/auth/login')
            .send({ username: 'sec_sid', password: 'Sec_Clave_2024!' });
        ids.push(valorSid(cookieCruda(res)));
        }

        assert.equal(
        new Set(ids).size,
        3,
        `Dos sesiones comparten identificador: ${ids.join(', ')}`
        );

        ids.forEach((id) => {
        assert.ok(id, 'No se pudo leer el identificador de la cookie de sesión.');
        assert.ok(!/^\d+$/.test(id), `El identificador de sesión "${id}" es numérico: se adivina al instante.`);
        assert.ok(!/^sesion[-_]?\d+$/i.test(id), `El identificador de sesión "${id}" es un contador.`);
        assert.ok(id.length >= 16, `El identificador de sesión "${id}" es demasiado corto (${id.length} caracteres).`);
        });
    });

    test('el logout invalida la sesión en el servidor', async () => {
        await crearUsuarioDePrueba('sec_logout', 'Sec_Clave_2024!', 'barista');

        const { res: loginRes, cookies, sid } = await autenticar('sec_logout', 'Sec_Clave_2024!');
        assert.equal(loginRes.status, 200, 'No se pudo iniciar sesión con el usuario de prueba.');
        assert.ok(sid, 'No se pudo leer la cookie de sesión.');

        const antes = await request(app).get('/api/auth/yo').set('Cookie', `sid=${sid}`);
        assert.equal(antes.status, 200, 'La sesión no estaba activa antes del logout.');

        const info = await obtenerTokenCsrf(conSesion(cookies));
        await request(app)
        .post('/api/auth/logout')
        .set('Cookie', unirCookies(cookies, info ? info.cookies : ''))
        .set('X-CSRF-Token', info ? info.token : '')
        .send(info ? { _csrf: info.token } : {});

        const despues = await request(app).get('/api/auth/yo').set('Cookie', `sid=${sid}`);
        assert.equal(
        despues.status,
        401,
        'La sesión sigue viva en el servidor después del logout: hay que borrarla del almacén de sesiones, no sólo la cookie.'
        );
    });

    test('no se aceptan reseñas sin límite de longitud', async () => {
        const res = await agente().post('/api/comentarios').send({
        autor: MARCA_PRUEBA,
        texto: 'A'.repeat(5000),
        calificacion: 5,
        });

        if (res.status === 201) {
        assert.ok(
            (res.body.texto || '').length <= 1000,
            `Se guardó una reseña de ${(res.body.texto || '').length} caracteres: falta el límite de longitud en el servidor.`
        );
        } else {
        assert.ok(
            res.status >= 400 && res.status < 500,
            `La API respondió ${res.status} en vez de rechazar la reseña.`
        );
        }
    });
});