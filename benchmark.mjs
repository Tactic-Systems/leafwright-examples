import { mkdir, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { html } from './supabase/functions/_shared/invoice.mjs';

const dir = 'results/' + Date.now();
await mkdir(dir, { recursive: true });
const samples = [];
const body = JSON.stringify({ source: { type: 'html', html } });
for (let run = 1; run <= 5; run++) {
  const start = performance.now();
  const response = await fetch('https://leafwright.co/api/playground/render', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body, signal: AbortSignal.timeout(30000), redirect: 'error'
  });
  const bytes = Buffer.from(await response.arrayBuffer());
  const ms = Math.round(performance.now() - start);
  if (!response.ok || !response.headers.get('content-type')?.startsWith('application/pdf') ||
      bytes.subarray(0,5).toString() !== '%PDF-') throw Error('Stopped on response ' + response.status);
  const file = dir + '/' + run + '.pdf';
  await writeFile(file, bytes);
  const info = execFileSync('pdfinfo', [file], { encoding: 'utf8' });
  const text = execFileSync('pdftotext', [file, '-'], { encoding: 'utf8' }).replace(/\s+/g, ' ');
  if (!/^Pages:\s+1$/m.test(info) || !info.includes('(A4)') ||
      !['INV-1042', 'Café & Co.', 'USD 360.00'].every(field => text.includes(field))) {
    throw Error('Inspect ' + file);
  }
  const sample = { run, ms, bytes: bytes.length, server: response.headers.get('server') };
  console.log(sample);
  samples.push(sample);
}
const medianMs = samples.map(s => s.ms).sort((a,b) => a-b)[2];
console.log({ dir, medianMs });
await writeFile(dir + '/summary.json', JSON.stringify({ samples, medianMs }, null, 2));
