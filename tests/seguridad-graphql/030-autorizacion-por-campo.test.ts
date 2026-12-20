import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { crearServidor } from '../../src/graphql/servidor';
import type { Contexto } from '../../src/graphql/contexto';

const servidor = crearServidor('test');

function contextoConRol(rol: 'admin' | 'barista' | 'mozo' | 'cliente' | null, id = 1): Contexto {
    return {
        usuario: rol
        ? { id, usuario: `test_${rol}`, nombre: `Test ${rol}`, rol }
        : null,
        loaders: {} as Contexto['loaders'],
        req: {} as Contexto['req'],
        res: {} as Contexto['res'],
    };
}

describe('#30 · Autorización por campo (Mesa.pedidos)', () => {
    beforeAll(async () => {
        await servidor.start();
    });

    afterAll(async () => {
        await servidor.stop();
    });

    const QUERY_MESA_PEDIDOS = `
        query {
        pedido(id: "1") {
            id
            mesa {
            numero
            pedidos {
                id
                total
            }
            }
        }
        }
    `;

    const QUERY_MESA_NUMERO = `
        query {
        pedido(id: "1") {
            id
            mesa {
            numero
            }
        }
        }
    `;

    it('CA-1: anónimo recibe UNAUTHENTICATED al pedir Mesa.pedidos', async () => {
        const anon = contextoConRol(null);
        const res = await servidor.executeOperation(
        { query: QUERY_MESA_PEDIDOS },
        { contextValue: anon }
        );

        expect(res.body.kind).toBe('single');
        if (res.body.kind === 'single') {
        expect(res.body.singleResult.errors?.[0].extensions?.code).toBe('UNAUTHENTICATED');
        }
    });

    it('CA-2: CLIENTE recibe FORBIDDEN al pedir Mesa.pedidos', async () => {
        const cliente = contextoConRol('cliente', 10);
        const res = await servidor.executeOperation(
        { query: QUERY_MESA_PEDIDOS },
        { contextValue: cliente }
        );

        expect(res.body.kind).toBe('single');
        if (res.body.kind === 'single') {
        expect(res.body.singleResult.errors?.[0].extensions?.code).toBe('FORBIDDEN');
        }
    });

    it('CA-3: BARISTA, MOZO y ADMIN pueden consultar Mesa.pedidos sin errores', async () => {
        for (const rol of ['barista', 'mozo', 'admin'] as const) {
        const ctx = contextoConRol(rol, 1);
        const res = await servidor.executeOperation(
            { query: QUERY_MESA_PEDIDOS },
            { contextValue: ctx }
        );

        expect(res.body.kind).toBe('single');
        if (res.body.kind === 'single') {
            expect(res.body.singleResult.errors).toBeUndefined();
        }
        }
    });

    it('CA-4: anónimo puede consultar pedido(id) { mesa { numero } } sin errores', async () => {
        const anon = contextoConRol(null);
        const res = await servidor.executeOperation(
        { query: QUERY_MESA_NUMERO },
        { contextValue: anon }
        );

        expect(res.body.kind).toBe('single');
        if (res.body.kind === 'single') {
        expect(res.body.singleResult.errors).toBeUndefined();
        }
    });
});