import { invoice } from '../../../supabase/functions/_shared/invoice.mjs';

export const runtime = 'nodejs';
export const maxDuration = 35;
export function POST(request) {
  return invoice(request, {
    token: process.env.EXAMPLE_TOKEN,
    key: process.env.LEAFWRIGHT_API_KEY,
    demo: process.env.USE_PLAYGROUND
  });
}
