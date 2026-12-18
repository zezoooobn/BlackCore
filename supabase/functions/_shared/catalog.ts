import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

export interface ProductSpec {
  id: string;
  name: string;
  priceEgpCents: number; // 15000 = 150.00 EGP
  priceUsdStr: string;   // "3.00"
  priceUsdCents: number; // 300 = $3.00
  commandTemplate: string;
}

export const STORE_PRODUCTS: Record<string, ProductSpec> = {
  vip_rank: {
    id: 'vip_rank',
    name: 'VIP Rank (Lifetime)',
    priceEgpCents: 15000,
    priceUsdStr: '3.00',
    priceUsdCents: 300,
    commandTemplate: 'lp user {player} parent add vip',
  },
};

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

export function createServiceClient() {
  const url = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function getAuthenticatedUser(req: Request) {
  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  if (!token) return null;

  const supabase = createServiceClient();
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) {
    return null;
  }
  return { user: data.user, supabase };
}

export async function fulfillPaidOrder(
  supabase: ReturnType<typeof createServiceClient>,
  order: {
    id: string;
    user_id: string;
    mc_username: string;
    product_id: string;
    status: string;
  },
  gatewayTxnId: string
) {
  if (order.status === 'paid') {
    return { alreadyPaid: true };
  }

  const product = STORE_PRODUCTS[order.product_id];
  if (!product) {
    throw new Error('Unknown product in order');
  }

  const nowIso = new Date().toISOString();

  // Atomically transition pending -> paid (idempotency guard prevents double fulfillment)
  const { data: updatedRows, error: updErr } = await supabase
    .from('store_orders')
    .update({
      status: 'paid',
      gateway_txn_id: gatewayTxnId,
      paid_at: nowIso,
    })
    .eq('id', order.id)
    .neq('status', 'paid')
    .select('id');

  if (updErr) {
    throw updErr;
  }
  if (!updatedRows || updatedRows.length === 0) {
    return { alreadyPaid: true };
  }

  // Mark VIP ownership on web profile
  const { data: prof } = await supabase
    .from('profiles')
    .select('rank')
    .eq('id', order.user_id)
    .maybeSingle();

  const nextRank =
    !prof?.rank || prof.rank.toLowerCase() === 'member' || prof.rank.toLowerCase() === 'default'
      ? 'VIP'
      : prof.rank;

  await supabase
    .from('profiles')
    .update({
      vip_owned: true,
      rank: nextRank,
      updated_at: nowIso,
    })
    .eq('id', order.user_id);

  // Queue in-game LuckPerms VIP grant for BlackCoreWeb plugin (executed once, even if player is offline)
  await supabase
    .from('pending_rewards')
    .upsert(
      {
        order_id: order.id,
        user_id: order.user_id,
        mc_username: order.mc_username,
        plan_name: product.name,
        command_to_run: product.commandTemplate,
        delivered: false,
      },
      { onConflict: 'order_id' }
    );

  return { alreadyPaid: false };
}
