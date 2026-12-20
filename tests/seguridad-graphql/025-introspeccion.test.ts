import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../../src/app';
import { crearServidor } from '../../src/graphql/servidor';

describe('F1 · Único endpoint GraphQL', () => {
    it('CA-1: acepta una query válida por POST /graphql con JSON', async () => {
        const res = await request(app)
        .post('/graphql')
        .set('Content-Type', 'application/json')
        .send({ query: '{ __typename }' });

        expect(res.status).toBe(200);
        expect(res.body.data).toBeDefined();
    });

    it('CA-2: rechaza una mutación enviada por GET /graphql', async () => {
        const res = await request(app)
        .get('/graphql')
        .query({ query: 'mutation { logout }' });

        expect(res.status).not.toBe(200);
    });

    it('CA-3: no devuelve Sandbox ni Playground en GET /graphql con Accept: text/html', async () => {
        const res = await request(app)
        .get('/graphql')
        .set('Accept', 'text/html');

        expect(res.text).not.toContain('Apollo Sandbox');
        expect(res.text).not.toContain('GraphQL Playground');
    });

    it('CA-4: GET /api/salud sigue respondiendo ok', async () => {
        const res = await request(app).get('/api/salud');
        expect(res.status).toBe(200);
        expect(res.body.ok).toBe(true);
    });
});

describe('#25 · Introspección en producción', () => {
    it('CA-1: rechaza __schema cuando NODE_ENV=production', async () => {
        const servidorProd = crearServidor('production');
        await servidorProd.start();
        try {
        const res = await servidorProd.executeOperation({
            query: '{ __schema { mutationType { fields { name } } } }',
        });

        expect(res.body.kind).toBe('single');
        if (res.body.kind === 'single') {
            expect(res.body.singleResult.errors).toBeDefined();
            expect(res.body.singleResult.errors?.[0].extensions?.code).toBe('GRAPHQL_VALIDATION_FAILED');
            expect(res.body.singleResult.data?.__schema).toBeUndefined();
        }
        } finally {
        await servidorProd.stop();
        }
    });

    it('CA-2: rechaza __type cuando NODE_ENV=production', async () => {
        const servidorProd = crearServidor('production');
        await servidorProd.start();
        try {
        const res = await servidorProd.executeOperation({
            query: '{ __type(name: "Query") { fields { name } } }',
        });

        expect(res.body.kind).toBe('single');
        if (res.body.kind === 'single') {
            expect(res.body.singleResult.errors).toBeDefined();
            expect(res.body.singleResult.data?.__type).toBeUndefined();
        }
        } finally {
        await servidorProd.stop();
        }
    });

    it('CA-3: permite __schema en desarrollo', async () => {
        const servidorDev = crearServidor('development');
        await servidorDev.start();
        try {
        const res = await servidorDev.executeOperation({
            query: '{ __schema { queryType { name } } }',
        });

        expect(res.body.kind).toBe('single');
        if (res.body.kind === 'single') {
            expect(res.body.singleResult.errors).toBeUndefined();
            expect(res.body.singleResult.data?.__schema).toBeDefined();
        }
        } finally {
        await servidorDev.stop();
        }
    });
});