import assert from 'node:assert/strict';
import test from 'node:test';

process.env.API_BASE_URL = 'http://api.test';
process.env.INTERNAL_API_AUDIENCE = 'church-erp-api';
process.env.INTERNAL_API_ISSUER = 'church-erp-web';

const financialRoute = await import('../src/app/api/finance/entries/[id]/route.ts');
const usersRoute = await import('../src/app/api/admin/users/[id]/route.ts');

function request(url, origin, body) {
  return new Request(url, { method: 'DELETE', headers: { cookie: 'church-erp-bff-session=token', origin, 'content-type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
}

test('deletion BFF rejects foreign origin before contacting the backend', async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls++; throw new Error('must not call backend'); };
  try {
    const context = { params: Promise.resolve({ id: '1' }) };
    assert.equal((await financialRoute.DELETE(request('https://church.test/api/finance/entries/1', 'https://other.test', { reason: 'teste' }), context)).status, 403);
    assert.equal((await usersRoute.DELETE(request('https://church.test/api/admin/users/1', 'https://other.test'), context)).status, 403);
    assert.equal(calls, 0);
  } finally { globalThis.fetch = originalFetch; }
});

test('financial deletion forwards only the reason through the authenticated BFF', async () => {
  const originalFetch = globalThis.fetch;
  let forwarded;
  globalThis.fetch = async (url, options) => { forwarded = { url: String(url), options }; return Response.json({ message: 'Excluído' }); };
  try {
    const result = await financialRoute.DELETE(request('https://church.test/api/finance/entries/17', 'https://church.test', { reason: 'Duplicado', church_id: 999 }), { params: Promise.resolve({ id: '17' }) });
    assert.equal(result.status, 200);
    assert.equal(forwarded.url, 'http://api.test/api/v1/finance/entries/17');
    assert.equal(forwarded.options.method, 'DELETE');
    assert.deepEqual(JSON.parse(forwarded.options.body), { reason: 'Duplicado' });
    assert.equal(new Headers(forwarded.options.headers).get('authorization'), 'Bearer token');
  } finally { globalThis.fetch = originalFetch; }
});
