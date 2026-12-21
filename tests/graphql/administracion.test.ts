import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { crearServidor } from '../../src/graphql/servidor';
import type { Contexto } from '../../src/graphql/contexto';

const servidor = crearServidor('test');

function contextoConRol(rol: 'admin' | 'barista' | 'mozo' | 'cliente' | null, id = 1): Contexto {
    return {
        usuario: rol
        ? { id, username: `test_${rol}`, nombre: `Test ${rol}`, rol }
        : null,
        loaders: {} as Contexto['loaders'],
        req: {} as Contexto['req'],
        res: {} as Contexto['res'],
    };
}

describe('F9 · Administración por GraphQL', () => {
    beforeAll(async () => {
        await servidor.start();
    });

    afterAll(async () => {
        await servidor.stop();
    });

    const QUERY_USUARIOS = `query { usuarios { id usuario rol } }`;
    const QUERY_REPORTE = `query($desde: String, $hasta: String) { reportePorOrigen(desde: $desde, hasta: $hasta) { origen unidades facturado } }`;
    const MUTATION_CAMBIAR_ROL = `mutation($usuarioId: ID!, $rol: Rol!) { cambiarRol(usuarioId: $usuarioId, rol: $rol) { id rol } }`;
    const MUTATION_PROBAR_CONEXION = `mutation($host: String!) { probarConexion(host: $host) }`;

    it('CA-2: anónimo recibe UNAUTHENTICATED en las 4 operaciones de administración', async () => {
        const anon = contextoConRol(null);

        const ops = [
        { query: QUERY_USUARIOS },
        { query: QUERY_REPORTE, variables: { desde: '2026-01-01', hasta: '2026-12-31' } },
        { query: MUTATION_CAMBIAR_ROL, variables: { usuarioId: '2', rol: 'BARISTA' } },
        { query: MUTATION_PROBAR_CONEXION, variables: { host: 'localhost' } },
        ];

        for (const op of ops) {
        const res = await servidor.executeOperation(op as any, { contextValue: anon });
        expect(res.body.kind).toBe('single');
        if (res.body.kind === 'single') {
            expect(res.body.singleResult.errors?.[0].extensions?.code).toBe('UNAUTHENTICATED');
        }
        }
    });

    it('CA-3: cliente y barista reciben FORBIDDEN en las 4 operaciones de administración', async () => {
        for (const rol of ['cliente', 'barista'] as const) {
        const ctx = contextoConRol(rol, 10);

        const ops = [
            { query: QUERY_USUARIOS },
            { query: QUERY_REPORTE, variables: { desde: '2026-01-01', hasta: '2026-12-31' } },
            { query: MUTATION_CAMBIAR_ROL, variables: { usuarioId: '2', rol: 'BARISTA' } },
            { query: MUTATION_PROBAR_CONEXION, variables: { host: 'localhost' } },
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

    it('CA-1: admin puede ejecutar usuarios y reportePorOrigen', async () => {
        const admin = contextoConRol('admin', 1);

        const resUsuarios = await servidor.executeOperation(
        { query: QUERY_USUARIOS },
        { contextValue: admin }
        );
        expect(resUsuarios.body.kind).toBe('single');
        if (resUsuarios.body.kind === 'single') {
        expect(resUsuarios.body.singleResult.errors).toBeUndefined();
        expect(Array.isArray(resUsuarios.body.singleResult.data?.usuarios)).toBe(true);
        }

        const resReporte = await servidor.executeOperation(
        { query: QUERY_REPORTE, variables: { desde: '2026-01-01', hasta: '2026-12-31' } },
        { contextValue: admin }
        );
        expect(resReporte.body.kind).toBe('single');
        if (resReporte.body.kind === 'single') {
        expect(resReporte.body.singleResult.errors).toBeUndefined();
        expect(Array.isArray(resReporte.body.singleResult.data?.reportePorOrigen)).toBe(true);
        }
    });

    it('CA-4: un admin que intenta cambiar su propio rol recibe FORBIDDEN', async () => {
        const admin = contextoConRol('admin', 1);

        const res = await servidor.executeOperation(
        { query: MUTATION_CAMBIAR_ROL, variables: { usuarioId: '1', rol: 'CLIENTE' } },
        { contextValue: admin }
        );

        expect(res.body.kind).toBe('single');
        if (res.body.kind === 'single') {
        expect(res.body.singleResult.errors?.[0].extensions?.code).toBe('FORBIDDEN');
        }
    });

    it('CA-5: cambiarRol con un usuarioId inexistente devuelve NOT_FOUND', async () => {
        const admin = contextoConRol('admin', 1);

        const res = await servidor.executeOperation(
        { query: MUTATION_CAMBIAR_ROL, variables: { usuarioId: '999999', rol: 'BARISTA' } },
        { contextValue: admin }
        );

        expect(res.body.kind).toBe('single');
        if (res.body.kind === 'single') {
        expect(res.body.singleResult.errors?.[0].extensions?.code).toBe('NOT_FOUND');
        }
    });

    it('CA-6: probarConexion con un host fuera de la lista blanca devuelve BAD_USER_INPUT', async () => {
        const admin = contextoConRol('admin', 1);

        const res = await servidor.executeOperation(
        { query: MUTATION_PROBAR_CONEXION, variables: { host: '8.8.8.8; ls' } },
        { contextValue: admin }
        );

        expect(res.body.kind).toBe('single');
        if (res.body.kind === 'single') {
        expect(res.body.singleResult.errors?.[0].extensions?.code).toBe('BAD_USER_INPUT');
        }
    });

    it('CA-7: reportePorOrigen con fechas mal escritas devuelve BAD_USER_INPUT', async () => {
        const admin = contextoConRol('admin', 1);

        const res = await servidor.executeOperation(
        { query: QUERY_REPORTE, variables: { desde: 'fecha-mala', hasta: '2026-12-31' } },
        { contextValue: admin }
        );

        expect(res.body.kind).toBe('single');
        if (res.body.kind === 'single') {
        expect(res.body.singleResult.errors?.[0].extensions?.code).toBe('BAD_USER_INPUT');
        }
    });
});