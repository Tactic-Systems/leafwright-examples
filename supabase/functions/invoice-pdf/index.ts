import { invoice } from "../_shared/invoice.mjs";

Deno.serve((request: Request) => invoice(request, {
  token: Deno.env.get("EXAMPLE_TOKEN"),
  key: Deno.env.get("LEAFWRIGHT_API_KEY"),
  demo: Deno.env.get("USE_PLAYGROUND"),
}));
