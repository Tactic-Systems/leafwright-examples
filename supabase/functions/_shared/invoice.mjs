export const html = `<!doctype html><html lang="en"><meta charset="utf-8">
<title>Invoice INV-1042</title>
<style>
  body { margin: 56px; color: #172f2e; font: 16px Arial, sans-serif }
  header { border-top: 6px solid #146d5c; padding: 20px 0 54px }
  small { float: right; color: #43645c }
  h1 { font-size: 36px; letter-spacing: -1px; margin: 0 0 12px }
  table { width: 100%; border-collapse: collapse; margin: 52px 0 24px }
  th, td { padding: 15px 12px; border-bottom: 1px solid #bfd4cc; text-align: right }
  th:first-child, td:first-child { text-align: left }
  th { background: #ebf5ef }
  footer { margin-top: 80px; font-size: 14px; color: #43645c }
</style>
<header><small>13 Dec 2026</small><b>Fieldwork Studio</b></header>
<h1>Invoice INV-1042</h1>
<p>Bill to Café &amp; Co.</p>
<table><thead><tr><th>Service</th><th>Hours</th><th>Rate</th><th>Amount</th></tr></thead>
<tbody><tr><td>Design review</td><td>3</td><td>$80</td><td>$240.00</td></tr>
<tr><td>Documentation</td><td>2</td><td>$60</td><td>$120.00</td></tr></tbody>
<tfoot><tr><th colspan="3">Total due</th><th>USD 360.00</th></tr></tfoot></table>
<footer>Sample invoice for integration testing. No payment required.</footer></html>`;

// Fixed sample only. Never let a caller select the renderer, HTML, or invoice owner.
export async function invoice(request, { token, key, demo }, send = fetch) {
  if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } });
  if (!token || request.headers.get('x-example-token') !== token) return new Response(null, { status: 403 });
  const playground = demo === '1';
  if (!playground && !key) return new Response('Missing server configuration', { status: 503 });
  const source = { type: 'html', html };
  const headers = new Headers({ 'Content-Type': 'application/json' });
  if (!playground) headers.set('Authorization', 'Bearer ' + key);
  const payload = playground ? { source } : {
    source, options: { format: 'A4', print_background: true },
    delivery: { mode: 'sync', return: 'bytes' }
  };
  try {
    const path = playground ? '/api/playground/render' : '/api/v1/pdfs';
    const result = await send('https://leafwright.co' + path, {
      method: 'POST', headers, body: JSON.stringify(payload),
      signal: AbortSignal.timeout(28000), redirect: 'error'
    });
    if (result.status === 429) return new Response('Rate limited', { status: 429 });
    if (!result.ok || !/^application\/pdf\b/i.test(result.headers.get('content-type') ?? '')) {
      return new Response('Render failed', { status: 502 });
    }
    const bytes = await result.arrayBuffer();
    if (new TextDecoder().decode(bytes.slice(0, 5)) !== '%PDF-') return new Response(null, { status: 502 });
    return new Response(bytes, { headers: {
      'Content-Type': 'application/pdf', 'Cache-Control': 'private, no-store',
      'Content-Disposition': 'attachment; filename="INV-1042.pdf"'
    } });
  } catch (error) {
    return new Response('Renderer unavailable', { status: error.name === 'TimeoutError' ? 504 : 502 });
  }
}
