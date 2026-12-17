import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';

import app from '../../src/app';
import * as db from '../../src/db';

afterAll(async () => {
  await db.pool.end();
});

describe('POST /graphql', () => {
  it('CA-1: POST /graphql responde __typename', async () => {
    const res = await request(app)
      .post('/graphql')
      .set('Content-Type', 'application/json')
      .send({ query: '{ __typename }' });

    expect(res.status).toBe(200);
    expect(res.body.data.__typename).toBe('Query');
  });
});
