import test from 'node:test';
import assert from 'node:assert/strict';
import { invoice, html } from './supabase/functions/_shared/invoice.mjs';
const settings = { token: 'local-test', key: 'fixture-key' };
const request = (auth = true) => new Request('http://localhost/', {
  method: 'POST', headers: auth ? { 'x-example-token': settings.token } : {}
});
test('rejects unauthorized calls and missing credentials before rendering', async () => {
  let calls = 0;
  const send = () => { calls++; };
  for (const [req, env, code] of [[new Request('http://localhost/'),settings,405],
      [request(false),settings,403], [request(),{},403], [request(),{token:settings.token},503]]) {
    assert.equal((await invoice(req, env, send)).status, code);
  }
  assert.equal(calls, 0);
});
test('keeps API auth separate from demo mode and downloads synchronous bytes', async () => {
  for (const demo of ['1','0']) {
    const result = await invoice(request(), { ...settings, demo }, async (url, options) => {
      const guest = demo === '1';
      assert.equal(url, 'https://leafwright.co' + (guest ? '/api/playground/render' : '/api/v1/pdfs'));
      assert.equal(options.headers.get('Authorization'), guest ? null : 'Bearer fixture-key');
      const body = JSON.parse(options.body);
      assert.deepEqual(body.source, { type: 'html', html });
      assert.deepEqual(body.delivery, guest ? undefined : { mode: 'sync', return: 'bytes' });
      return new Response('%PDF-fixture', { headers: { 'Content-Type': 'application/pdf' } });
    });
    assert.equal(result.status, 200);
    assert.equal(await result.text(), '%PDF-fixture');
    assert.equal(result.headers.get('Cache-Control'), 'private, no-store');
  }
});
test('maps failures without leaking provider responses', async () => {
  for (const [send,code] of [
    [() => new Response('private', { status: 429 }),429],
    [() => Response.json({error: 'private'}),502],
    [() => new Response('private', {headers:{'Content-Type':'application/pdf'}}),502],
    [() => { throw new DOMException('private','TimeoutError'); },504]
  ]) {
    const result = await invoice(request(), settings, send);
    assert.equal(result.status, code);
    assert.doesNotMatch(await result.text(), /private/);
  }
});
