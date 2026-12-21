// Supabase Edge Function: submit-beverage (Fase 3)
// Menerima kiriman data label anonim opt-in dari aplikasi pengguna (tanpa user ID & tanpa foto),
// memvalidasi rentang wajar, menerapkan rate limit sederhana per IP, lalu menyisipkan ke `submission_queue`.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const RATE_WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 5;
const ipHits = new Map();

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(payload, status) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function isRateLimited(ip) {
  const now = Date.now();
  const entry = ipHits.get(ip) || [];
  const recent = entry.filter(ts => now - ts < RATE_WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) {
    ipHits.set(ip, recent);
    return true;
  }
  recent.push(now);
  ipHits.set(ip, recent);
  return false;
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const clientIp = req.headers.get('x-forwarded-for') || 'unknown';
  if (isRateLimited(clientIp)) {
    return jsonResponse({ error: 'Terlalu banyak kiriman, coba lagi sebentar.' }, 429);
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: 'JSON tidak valid' }, 400);
  }

  const productName = String(body?.product_name || '').trim();
  const servingSize = Number(body?.serving_size_ml);
  const servingsPerContainer =
    body?.servings_per_container != null ? Number(body.servings_per_container) : null;
  const sugar = Number(body?.sugar_per_serving);
  const sodium = Number(body?.sodium_per_serving);
  const fat = Number(body?.fat_per_serving);

  if (productName.length < 2 || productName.length > 120) {
    return jsonResponse({ error: 'Nama produk harus 2–120 karakter' }, 400);
  }
  if (!Number.isFinite(servingSize) || servingSize <= 0 || servingSize > 5000) {
    return jsonResponse({ error: 'serving_size_ml tidak valid' }, 400);
  }
  if (
    servingsPerContainer !== null &&
    (!Number.isFinite(servingsPerContainer) || servingsPerContainer <= 0 || servingsPerContainer > 1000)
  ) {
    return jsonResponse({ error: 'servings_per_container tidak valid' }, 400);
  }
  if (!Number.isFinite(sugar) || sugar < 0 || sugar > 500) {
    return jsonResponse({ error: 'sugar_per_serving tidak valid' }, 400);
  }
  if (!Number.isFinite(sodium) || sodium < 0 || sodium > 20000) {
    return jsonResponse({ error: 'sodium_per_serving tidak valid' }, 400);
  }
  if (!Number.isFinite(fat) || fat < 0 || fat > 500) {
    return jsonResponse({ error: 'fat_per_serving tidak valid' }, 400);
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  );

  const { error } = await supabase.from('submission_queue').insert({
    product_name: productName,
    serving_size_ml: servingSize,
    servings_per_container: servingsPerContainer,
    sugar_per_serving: sugar,
    sodium_per_serving: sodium,
    fat_per_serving: fat,
    status: 'pending',
  });

  if (error) {
    return jsonResponse({ error: error.message }, 500);
  }

  return jsonResponse({ ok: true }, 201);
});
