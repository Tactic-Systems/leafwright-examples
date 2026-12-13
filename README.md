# Generate a PDF invoice with Next.js or Supabase

Download the same one-page invoice from a Next.js App Router route or a Supabase Edge Function. Both handlers use [one HTML fixture and one fetch implementation](supabase/functions/_shared/invoice.mjs). They accept only POST, ignore the request body and check a server-side test token before rendering.

## Try the Next.js route

Use Node 24, npm, OpenSSL and curl. Start in a clean clone.

```sh
npm ci
npm test
export EXAMPLE_TOKEN="$(openssl rand -hex 32)"
export USE_PLAYGROUND=1
npm run dev -- --hostname 127.0.0.1 --port 34878 &
```

After Next reports ready, use the same shell so the variable is available.

```sh
curl -fsS -X POST http://127.0.0.1:34878/api/invoice \
  -H "x-example-token: $EXAMPLE_TOKEN" -o next-invoice.pdf
```

## Try the Supabase Edge Function

The following local test uses Docker and the Supabase Edge Runtime directly. It loads [the function](supabase/functions/invoice-pdf/index.ts) without creating a hosted project or changing any database. Use a free loopback port and wait for the runtime to start.

```sh
export EXAMPLE_TOKEN="$(openssl rand -hex 32)"
export USE_PLAYGROUND=1
docker run --rm -d --name invoice-example -p 127.0.0.1:54878:9000 \
  -v "$PWD/supabase/functions:/srv/functions:ro" \
  -e EXAMPLE_TOKEN -e USE_PLAYGROUND \
  public.ecr.aws/supabase/edge-runtime:v1.77.9 start \
  --main-service /srv/functions/invoice-pdf
curl -fsS -X POST http://127.0.0.1:54878/ \
  -H "x-example-token: $EXAMPLE_TOKEN" -o edge-invoice.pdf
docker stop invoice-example
```

Open either file. Look for one A4 page, INV-1042, Café & Co. and USD 360.00. Omitting the token should return 403. Demo mode sends only this synthetic example to Leafwright's rate-limited [playground](https://leafwright.co/playground). Leave at least a minute between testing the routes and running the benchmark.

## Use your own API key

Remove USE_PLAYGROUND, set LEAFWRIGHT_API_KEY in your server environment and restart the handler. Use a [test key](https://leafwright.co/docs/quickstart) first. The handler calls POST /api/v1/pdfs with synchronous byte delivery. A render can consume credits. Keep both secrets out of client code and Git.

This sample demonstrates server-to-server delivery. Before serving customer data, verify ownership using your application's identity system, read the invoice from trusted storage, escape dynamic text, and enforce a per-customer limit. Keep Supabase's gateway authentication in place when deploying. The local Docker command tests the function itself and omits the hosted gateway. See [Supabase Edge Functions](https://supabase.com/docs/guides/functions/quickstart) and [function secrets](https://supabase.com/docs/guides/functions/secrets).

## Reproduce the five-request benchmark

Install Poppler (pdfinfo and pdftotext), then run `node benchmark.mjs` with Node 24. This sends five sequential requests directly to the public playground's Next.js route on Vercel. It needs no key. The shared demo allows five requests per minute and 30 per hour per IP. Stop on a rate limit and wait for the window to clear. For application traffic, use the [public API](https://leafwright.co/docs/api).

Each sample times fetch through the final byte, including the network, Next.js route and hosted renderer. The script checks HTTP, MIME type, PDF signature, page size, page count and three text fields outside the timer. PDFs and a JSON summary stay in results/. The [13 December run](sample-run.json) includes the first request. Five observations from one client cannot predict production percentiles, isolate cold starts or rank providers.
