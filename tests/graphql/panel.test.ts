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

describe('F10 · Operaciones del panel por GraphQL', () => {
    beforeAll(async () => {
        await servidor.start();
    });

    afterAll(async () => {
        await servidor.stop();
    });

    const QUERY_RESUMEN = `
        query {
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

    const MUTATION_CREAR_PRODUCTO = `
        mutation($input: ProductoInput!) {
        crearProducto(input: $input) {
            id
            nombre
            tipo
            precio
        }
        }
    `;

    const MUTATION_ACTUALIZAR_PRODUCTO = `
        mutation($id: ID!, $input: ProductoInput!) {
        actualizarProducto(id: $id, input: $input) {
            id
            nombre
            precio
        }
        }
    `;

    const MUTATION_ELIMINAR_PRODUCTO = `
        mutation($id: ID!) {
        eliminarProducto(id: $id) {
            id
        }
        }
    `;

    const MUTATION_CAMBIAR_CONTRASENA = `
        mutation($nueva: String!) {
        cambiarContrasena(nueva: $nueva)
        }
    `;

    const MUTATION_ELIMINAR_RESENA = `
        mutation($id: ID!) {
        eliminarResena(id: $id) {
            id
        }
        }
    `;

    const PRODUCTO_VALIDO = {
        nombre: `Cafe Test ${Date.now()}`,
        tipo: 'EXPRESO',
        origen: 'Colombia',
        tamanio: 'chico',
        gramosCafe: 18,
        precioBase: 2500,
        descripcion: 'Producto creado por test',
    };

    it('CA-1: anónimo recibe UNAUTHENTICATED en las 6 operaciones del panel', async () => {
        const anon = contextoConRol(null);

        const ops = [
        { query: QUERY_RESUMEN },
        { query: MUTATION_CREAR_PRODUCTO, variables: { input: PRODUCTO_VALIDO } },
        { query: MUTATION_ACTUALIZAR_PRODUCTO, variables: { id: '1', input: PRODUCTO_VALIDO } },
        { query: MUTATION_ELIMINAR_PRODUCTO, variables: { id: '1' } },
        { query: MUTATION_CAMBIAR_CONTRASENA, variables: { nueva: 'PasswordSegura123!' } },
        { query: MUTATION_ELIMINAR_RESENA, variables: { id: '1' } },
        ];

        for (const op of ops) {
        const res = await servidor.executeOperation(op as any, { contextValue: anon });
        expect(res.body.kind).toBe('single');
        if (res.body.kind === 'single') {
            expect(res.body.singleResult.errors?.[0].extensions?.code).toBe('UNAUTHENTICATED');
        }
        }
    });

    it('CA-2: CLIENTE y BARISTA reciben FORBIDDEN en las 6 operaciones del panel', async () => {
        for (const rol of ['cliente', 'barista'] as const) {
        const ctx = contextoConRol(rol, 10);

        const ops = [
            { query: QUERY_RESUMEN },
            { query: MUTATION_CREAR_PRODUCTO, variables: { input: PRODUCTO_VALIDO } },
            { query: MUTATION_ACTUALIZAR_PRODUCTO, variables: { id: '1', input: PRODUCTO_VALIDO } },
            { query: MUTATION_ELIMINAR_PRODUCTO, variables: { id: '1' } },
            { query: MUTATION_CAMBIAR_CONTRASENA, variables: { nueva: 'PasswordSegura123!' } },
            { query: MUTATION_ELIMINAR_RESENA, variables: { id: '1' } },
        ];

        for (const op of ops) {
            const res = await servidor.executeOperation(op as any, { contextValue: ctx });
            expect(res.body.kind).toBe('single');
            if (res.body.kind === 'single') {
            expect(res.body.singleResult.errors?.[0].extensions?.code).toBe('FORBIDDEN');
            }
        }
        }
    });

    it('CA-3: ADMIN puede consultar resumenDeVentas', async () => {
        const admin = contextoConRol('admin', 1);

        const res = await servidor.executeOperation(
        { query: QUERY_RESUMEN },
        { contextValue: admin }
        );

        expect(res.body.kind).toBe('single');
        if (res.body.kind === 'single') {
        expect(res.body.singleResult.errors).toBeUndefined();
        const resumen = res.body.singleResult.data?.resumenDeVentas as {
            facturado: number;
            pedidos: number;
            ticketPromedio: number;
            unidadesPorTipo: unknown[];
        };
        expect(typeof resumen.facturado).toBe('number');
        expect(typeof resumen.pedidos).toBe('number');
        expect(typeof resumen.ticketPromedio).toBe('number');
        expect(Array.isArray(resumen.unidadesPorTipo)).toBe(true);
        }
    });

    it('CA-4: ADMIN puede crear, actualizar y eliminar un producto', async () => {
        const admin = contextoConRol('admin', 1);

        const resCrear = await servidor.executeOperation(
        { query: MUTATION_CREAR_PRODUCTO, variables: { input: PRODUCTO_VALIDO } },
        { contextValue: admin }
        );
        expect(resCrear.body.kind).toBe('single');
        let idCreado = '';
        if (resCrear.body.kind === 'single') {
        expect(resCrear.body.singleResult.errors).toBeUndefined();
        const prod = resCrear.body.singleResult.data?.crearProducto as { id: string; nombre: string };
        expect(prod.nombre).toBe(PRODUCTO_VALIDO.nombre);
        idCreado = prod.id;
        }

        const resActualizar = await servidor.executeOperation(
        {
            query: MUTATION_ACTUALIZAR_PRODUCTO,
            variables: {
            id: idCreado,
            input: { ...PRODUCTO_VALIDO, nombre: `${PRODUCTO_VALIDO.nombre} Editado` },
            },
        },
        { contextValue: admin }
        );
        expect(resActualizar.body.kind).toBe('single');
        if (resActualizar.body.kind === 'single') {
        expect(resActualizar.body.singleResult.errors).toBeUndefined();
        const prod = resActualizar.body.singleResult.data?.actualizarProducto as { nombre: string };
        expect(prod.nombre).toBe(`${PRODUCTO_VALIDO.nombre} Editado`);
        }

        const resEliminar = await servidor.executeOperation(
        { query: MUTATION_ELIMINAR_PRODUCTO, variables: { id: idCreado } },
        { contextValue: admin }
        );
        expect(resEliminar.body.kind).toBe('single');
        if (resEliminar.body.kind === 'single') {
        expect(resEliminar.body.singleResult.errors).toBeUndefined();
        const prod = resEliminar.body.singleResult.data?.eliminarProducto as { id: string };
        expect(prod.id).toBe(idCreado);
        }
    });

    it('CA-5: actualizarProducto, eliminarProducto y eliminarResena con id inexistente devuelven NOT_FOUND', async () => {
        const admin = contextoConRol('admin', 1);

        const ops = [
        { query: MUTATION_ACTUALIZAR_PRODUCTO, variables: { id: '999999', input: PRODUCTO_VALIDO } },
        { query: MUTATION_ELIMINAR_PRODUCTO, variables: { id: '999999' } },
        { query: MUTATION_ELIMINAR_RESENA, variables: { id: '999999' } },
        ];

        for (const op of ops) {
        const res = await servidor.executeOperation(op as any, { contextValue: admin });
        expect(res.body.kind).toBe('single');
        if (res.body.kind === 'single') {
            expect(res.body.singleResult.errors?.[0].extensions?.code).toBe('NOT_FOUND');
        }
        }
    });

    it('CA-6: cambiarContrasena con una contraseña vacía o inválida devuelve BAD_USER_INPUT', async () => {
        const admin = contextoConRol('admin', 1);

        const res = await servidor.executeOperation(
        { query: MUTATION_CAMBIAR_CONTRASENA, variables: { nueva: '' } },
        { contextValue: admin }
        );

        expect(res.body.kind).toBe('single');
        if (res.body.kind === 'single') {
        expect(res.body.singleResult.errors?.[0].extensions?.code).toBe('BAD_USER_INPUT');
        }
    });
});