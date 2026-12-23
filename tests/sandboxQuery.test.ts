import { describe, expect, it } from 'vitest';
import { signSandboxToken } from '../src/clients/apiGatewayClient.js';
import { createTestHarness, makeTestEnv } from './testHelpers.js';

const PROJECT_ID = '44444444-4444-4444-4444-444444444444';
const SANDBOX_TOKEN = signSandboxToken(PROJECT_ID, makeTestEnv().TOKEN_HASH_PEPPER, 3600).token;

async function seedProducts() {
  const harness = createTestHarness();
  await harness.store.upsertEntitySchemas(PROJECT_ID, [
    {
      collection_name: 'products',
      display_name: 'Products',
      fields_json: [
        { name: 'name', type: 'string', required: true },
        { name: 'price', type: 'number', required: true },
        { name: 'category', type: 'string', required: true },
        { name: 'in_stock', type: 'boolean' },
      ],
      searchable_fields: ['name', 'category'],
      filterable_fields: ['price', 'category', 'in_stock'],
      sortable_fields: ['price', 'name'],
    },
  ]);

  const exp = new Date(Date.now() + 3600_000);
  await harness.store.insertSandboxRecords(
    PROJECT_ID,
    'products',
    [
      { name: 'Mechanical Keyboard', price: 120, category: 'hardware', in_stock: true },
      { name: 'USB-C Hub', price: 45, category: 'accessories', in_stock: true },
      { name: '4K Monitor', price: 450, category: 'hardware', in_stock: false },
      { name: 'Wireless Mouse', price: 80, category: 'accessories', in_stock: true },
      { name: 'Laptop Stand', price: 60, category: 'accessories', in_stock: true },
    ],
    exp,
  );
  return harness;
}

describe('Generic Sandbox CRUD Query Parser & Exact Total Count Pagination', () => {
  it('rejects forged or expired sandbox tokens with 401', async () => {
    const { app } = await seedProducts();
    const forged = await app.request(`/api/v1/sandbox/${PROJECT_ID}/collections/products`, {
      headers: { Authorization: `Bearer sbx_${PROJECT_ID.slice(0, 8)}_9999999999_forgedsig` },
    });
    expect(forged.status).toBe(401);

    const expired = signSandboxToken(PROJECT_ID, makeTestEnv().TOKEN_HASH_PEPPER, -60).token;
    const expRes = await app.request(`/api/v1/sandbox/${PROJECT_ID}/collections/products`, {
      headers: { Authorization: `Bearer ${expired}` },
    });
    expect(expRes.status).toBe(401);
  });

  it('rejects SQL injection attempts and non-whitelisted filter/sort fields with 400', async () => {
    const { app } = await seedProducts();

    const sqliFilter = await app.request(
      `/api/v1/sandbox/${PROJECT_ID}/collections/products?filter[price';DROP TABLE users;--][eq]=100`,
      { headers: { Authorization: `Bearer ${SANDBOX_TOKEN}` } },
    );
    expect(sqliFilter.status).toBe(400);

    const nonWhitelistedFilter = await app.request(
      `/api/v1/sandbox/${PROJECT_ID}/collections/products?filter[secret_cost][eq]=10`,
      { headers: { Authorization: `Bearer ${SANDBOX_TOKEN}` } },
    );
    expect(nonWhitelistedFilter.status).toBe(400);

    const nonWhitelistedSort = await app.request(
      `/api/v1/sandbox/${PROJECT_ID}/collections/products?sort=-category`,
      { headers: { Authorization: `Bearer ${SANDBOX_TOKEN}` } },
    );
    expect(nonWhitelistedSort.status).toBe(400);
  });

  it('supports all 8 filter operators (eq, neq, gt, gte, lt, lte, in, between) + q search + sort', async () => {
    const { app } = await seedProducts();
    const get = (qs: string) =>
      app.request(`/api/v1/sandbox/${PROJECT_ID}/collections/products?${qs}`, {
        headers: { Authorization: `Bearer ${SANDBOX_TOKEN}` },
      });

    // eq
    const rEq = (await (await get('filter[category][eq]=hardware')).json()) as { pagination: { total_items: number } };
    expect(rEq.pagination.total_items).toBe(2);

    // neq
    const rNeq = (await (await get('filter[category][neq]=hardware')).json()) as { pagination: { total_items: number } };
    expect(rNeq.pagination.total_items).toBe(3);

    // gt & lte
    const rRange = (await (await get('filter[price][gt]=60&filter[price][lte]=120')).json()) as {
      items: Array<{ data: { price: number } }>;
    };
    expect(rRange.items.map((i) => i.data.price).sort((a, b) => a - b)).toEqual([80, 120]);

    // gte & lt
    const rRange2 = (await (await get('filter[price][gte]=60&filter[price][lt]=120')).json()) as {
      items: Array<{ data: { price: number } }>;
    };
    expect(rRange2.items.map((i) => i.data.price).sort((a, b) => a - b)).toEqual([60, 80]);

    // in
    const rIn = (await (await get('filter[category][in]=hardware,accessories')).json()) as {
      pagination: { total_items: number };
    };
    expect(rIn.pagination.total_items).toBe(5);

    // between + sort desc
    const rBetween = (await (await get('filter[price][between]=50,150&sort=-price')).json()) as {
      items: Array<{ data: { price: number } }>;
    };
    expect(rBetween.items.map((i) => i.data.price)).toEqual([120, 80, 60]);

    // full-text q
    const rQ = (await (await get('q=monitor')).json()) as { pagination: { total_items: number } };
    expect(rQ.pagination.total_items).toBe(1);
  });

  it('handles exact pagination edge cases: 0 records, last page, and page > total_pages', async () => {
    const { app } = await seedProducts();
    const get = (qs: string) =>
      app.request(`/api/v1/sandbox/${PROJECT_ID}/collections/products?${qs}`, {
        headers: { Authorization: `Bearer ${SANDBOX_TOKEN}` },
      });

    // 0 matching records
    const rZero = (await (await get('q=nonexistent-item')).json()) as {
      items: unknown[];
      pagination: { total_items: number; total_pages: number; has_next: boolean; has_prev: boolean };
    };
    expect(rZero.items).toHaveLength(0);
    expect(rZero.pagination).toEqual({
      page: 1,
      limit: 20,
      total_items: 0,
      total_pages: 0,
      has_next: false,
      has_prev: false,
    });

    // Last page (5 items, limit 2 -> 3 pages; page 3 has 1 item)
    const rLast = (await (await get('page=3&limit=2&sort=price')).json()) as {
      items: unknown[];
      pagination: { page: number; total_items: number; total_pages: number; has_next: boolean; has_prev: boolean };
    };
    expect(rLast.items).toHaveLength(1);
    expect(rLast.pagination.total_items).toBe(5);
    expect(rLast.pagination.total_pages).toBe(3);
    expect(rLast.pagination.has_next).toBe(false);
    expect(rLast.pagination.has_prev).toBe(true);

    // Page beyond total_pages
    const rOver = (await (await get('page=10&limit=2')).json()) as {
      items: unknown[];
      pagination: { total_items: number; total_pages: number; has_next: boolean; has_prev: boolean };
    };
    expect(rOver.items).toHaveLength(0);
    expect(rOver.pagination.total_items).toBe(5);
    expect(rOver.pagination.total_pages).toBe(3);
    expect(rOver.pagination.has_next).toBe(false);
    expect(rOver.pagination.has_prev).toBe(true);
  });
});
