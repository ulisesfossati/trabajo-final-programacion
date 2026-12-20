import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';

import * as db from '../../src/db';
import {
    agente,
    prepararBase,
    productoPorNombre,
    MARCA_PRUEBA,
    limpiarDatosDePrueba,
} from '../helpers';
import { cuerpo } from './utils';
import type { Pedido, PedidoItem, ProductoConPrecio } from '../../src/tipos';

before(async () => {
    await limpiarDatosDePrueba();
});

describe('Seguridad · Inyección SQL', () => {
    before(async () => {
        await prepararBase();
    });

    test('la búsqueda del catálogo NO se puede ampliar con SQL', async () => {
        const payload = "' or '1'='1";
        const res = await agente().get(`/api/productos?q=${encodeURIComponent(payload)}`);
        const productos: ProductoConPrecio[] = res.body.productos || [];

        const escaparon = productos.filter(
        (p) => !`${p.nombre} ${p.descripcion}`.toLowerCase().includes(payload)
        );
        assert.equal(
        escaparon.length,
        0,
        `La búsqueda devolvió ${productos.length} productos (${escaparon.length} que no contienen el texto buscado): el payload sigue inyectando SQL en el catálogo.`
        );
    });

    test('el filtro por origen NO se puede ampliar con SQL', async () => {
        const res = await agente().get(
        `/api/productos?variedad=${encodeURIComponent("Colombia' OR '1'='1")}`
        );
        const productos: ProductoConPrecio[] = res.body.productos || [];

        const fueraDeColombia = productos.filter((p) => p.variedad !== 'Colombia');
        assert.equal(
        fueraDeColombia.length,
        0,
        `El filtro por origen devolvió ${productos.length} productos (${fueraDeColombia.length} de otros orígenes): el payload sigue inyectando SQL.`
        );
    });

    test('el filtro por mesa NO se puede ampliar con SQL', async () => {
        const res = await agente().get(
        `/api/pedidos?mesa=${encodeURIComponent("' OR '1'='1")}`
        );
        const pedidos: Pedido[] = res.body.pedidos || [];

        const otrasMesas = pedidos.filter((p) => !String(p.mesa).includes("' OR '1'='1"));
        assert.equal(
        otrasMesas.length,
        0,
        `El filtro por mesa devolvió ${pedidos.length} pedidos de otras mesas: el payload sigue inyectando SQL.`
        );
    });

    test('el reporte por origen NO filtra otras tablas con UNION', async () => {
        const res = await agente().get(
        `/api/reportes/ventas-por-variedad?variedad=${encodeURIComponent(
            "Brasil' UNION SELECT username, password, 1, 1 FROM usuarios--"
        )}`
        );

        const { rows: usuarios } = await db.query('SELECT username, password FROM usuarios');
        const texto = cuerpo(res);
        const filtradas = usuarios.filter(
        (u) => u.password && u.password.length >= 6 && texto.includes(u.password)
        );

        assert.equal(
        filtradas.length,
        0,
        `El reporte devolvió datos de la tabla usuarios mediante UNION (${filtradas
            .map((u) => u.username)
            .join(', ')}): la inyección SQL del reporte sigue abierta.`
        );
    });

    test('la aplicación NO se conecta con un superusuario de la base', async () => {
        const { rows } = await db.query(
        `SELECT current_user AS usuario,
                (SELECT rolsuper FROM pg_roles WHERE rolname = current_user) AS es_superusuario`
        );
        assert.equal(
        rows[0].es_superusuario,
        false,
        `La aplicación se conecta como "${rows[0].usuario}", que es superusuario: usá el usuario origen_app con permisos reducidos (mínimos privilegios).`
        );
    });
});

describe('Seguridad · Validación de pedidos', () => {
    before(async () => {
        await prepararBase();
    });

    after(async () => {
        await limpiarDatosDePrueba();
    });

    test('no se aceptan cantidades negativas', async () => {
        const producto = await productoPorNombre('Espresso Pocillo Colombia');
        const res = await agente().post('/api/pedidos').send({
        mesa: '1',
        cliente: MARCA_PRUEBA,
        items: [{ productoId: producto.id, cantidad: -5 }],
        });

        if (res.status === 201) {
        assert.ok(
            Number(res.body.total) >= 0,
            `Se creó un pedido con total NEGATIVO (${res.body.total}): la cantidad no se valida en el servidor.`
        );
        const items: PedidoItem[] = res.body.items || [];
        const cantidades = items.map((i) => Number(i.cantidad));
        assert.ok(
            cantidades.every((c) => c > 0),
            `Se guardó una cantidad no positiva (${cantidades.join(', ')}).`
        );
        } else {
        assert.ok(
            res.status >= 400 && res.status < 500,
            `La API respondió ${res.status} en vez de rechazar la entrada inválida (debería ser 4xx).`
        );
        }
    });

    test('no se aceptan cantidades no numéricas', async () => {
        const producto = await productoPorNombre('Espresso Pocillo Colombia');
        const res = await agente().post('/api/pedidos').send({
        mesa: '1',
        cliente: MARCA_PRUEBA,
        items: [{ productoId: producto.id, cantidad: 'muchos' }],
        });

        if (res.status === 201) {
        assert.ok(
            Number.isFinite(Number(res.body.total)),
            `Se creó un pedido con total inválido (${res.body.total}).`
        );
        } else {
        assert.ok(
            res.status >= 400 && res.status < 500,
            `La API respondió ${res.status} (500 = el servidor no validó el tipo de la cantidad).`
        );
        }
    });
});