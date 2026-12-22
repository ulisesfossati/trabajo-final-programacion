import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { crearServidor } from '../../src/graphql/servidor';
import { crearLoaders } from '../../src/graphql/loaders';
import type { Contexto } from '../../src/graphql/contexto';

const servidor = crearServidor('test');

function contextoConRol(rol: 'admin' | 'barista' | 'mozo' | 'cliente' | null, id = 1): Contexto {
    return {
        usuario: rol
        ? { id, username: `test_${rol}`, nombre: `Test ${rol}`, rol }
        : null,
        loaders: crearLoaders(),
        req: {} as Contexto['req'],
        res: {} as Contexto['res'],
    };
}

describe('#30 · Autorización por campo (Mesa.pedidos)', () => {
    let pedidoId: string;

    beforeAll(async () => {
        await servidor.start();

        // Buscamos un producto existente y creamos un pedido asociado a la mesa 1
        const resProductos = await servidor.executeOperation(
        { query: `query { productos(limit: 1) { id } }` },
        { contextValue: contextoConRol(null) }
        );

        const productoId =
        resProductos.body.kind === 'single'
            ? (resProductos.body.singleResult.data?.productos as { id: string }[] | undefined)?.[0]?.id
            : undefined;

        if (!productoId) {
        throw new Error('No hay productos en la base de test para crear un pedido.');
        }

        const resCrear = await servidor.executeOperation(
        {
            query: `mutation($input: NuevoPedidoInput!) { crearPedido(input: $input) { id } }`,
            variables: {
            input: {
                mesaId: 1,
                items: [{ productoId, cantidad: 1 }],
            },
            },
        },
        { contextValue: contextoConRol('cliente', 10) }
        );

        if (resCrear.body.kind !== 'single' || !resCrear.body.singleResult.data?.crearPedido) {
        throw new Error('No se pudo crear el pedido de prueba en beforeAll.');
        }

        pedidoId = (resCrear.body.singleResult.data.crearPedido as { id: string }).id;
    });

    afterAll(async () => {
        await servidor.stop();
    });

    const QUERY_MESA_PEDIDOS = `
        query($id: ID!) {
        pedido(id: $id) {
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
        query($id: ID!) {
        pedido(id: $id) {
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
        { query: QUERY_MESA_PEDIDOS, variables: { id: pedidoId } },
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
        { query: QUERY_MESA_PEDIDOS, variables: { id: pedidoId } },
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
            { query: QUERY_MESA_PEDIDOS, variables: { id: pedidoId } },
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
        { query: QUERY_MESA_NUMERO, variables: { id: pedidoId } },
        { contextValue: anon }
        );

        expect(res.body.kind).toBe('single');
        if (res.body.kind === 'single') {
        expect(res.body.singleResult.errors).toBeUndefined();
        }
    });
});