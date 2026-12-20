import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../../src/app';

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
        const prev = process.env.NODE_ENV;
        process.env.NODE_ENV = 'production';
        try {
        const res = await request(app)
            .post('/graphql')
            .set('Content-Type', 'application/json')
            .send({ query: '{ __schema { mutationType { fields { name } } } }' });

        expect(res.body.errors).toBeDefined();
        expect(res.body.errors[0].extensions?.code).toBe('GRAPHQL_VALIDATION_FAILED');
        expect(res.body.data?.__schema).toBeUndefined();
        } finally {
        process.env.NODE_ENV = prev;
        }
    });

    it('CA-2: rechaza __type cuando NODE_ENV=production', async () => {
        const prev = process.env.NODE_ENV;
        process.env.NODE_ENV = 'production';
        try {
        const res = await request(app)
            .post('/graphql')
            .set('Content-Type', 'application/json')
            .send({ query: '{ __type(name: "Query") { fields { name } } }' });

        expect(res.body.errors).toBeDefined();
        expect(res.body.data?.__type).toBeUndefined();
        } finally {
        process.env.NODE_ENV = prev;
        }
    });

    it('CA-3: permite __schema en desarrollo', async () => {
        const prev = process.env.NODE_ENV;
        process.env.NODE_ENV = 'development';
        try {
        const res = await request(app)
            .post('/graphql')
            .set('Content-Type', 'application/json')
            .send({ query: '{ __schema { queryType { name } } }' });

        expect(res.status).toBe(200);
        expect(res.body.data.__schema).toBeDefined();
        } finally {
        process.env.NODE_ENV = prev;
        }
    });
});