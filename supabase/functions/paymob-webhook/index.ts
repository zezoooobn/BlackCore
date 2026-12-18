import {
  createServiceClient,
  fulfillPaidOrder,
  jsonResponse,
} from '../_shared/catalog.ts';

async function hmacSha512Hex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-512' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'METHOD_NOT_ALLOWED' }, 405);
  }

  try {
    const hmacSecret = Deno.env.get('PAYMOB_HMAC_SECRET') ?? '';
    if (!hmacSecret) {
      return jsonResponse({ error: 'HMAC_NOT_CONFIGURED' }, 503);
    }

    const url = new URL(req.url);
    const body = await req.json();
    const obj = body?.obj;
    const receivedHmac = String(url.searchParams.get('hmac') ?? body?.hmac ?? '').toLowerCase();

    if (!obj || !receivedHmac) {
      return jsonResponse({ error: 'INVALID_WEBHOOK_PAYLOAD' }, 400);
    }

    // Paymob canonical HMAC concatenation order
    const concat = [
      obj.amount_cents,
      obj.created_at,
      obj.currency,
      obj.error_occured,
      obj.has_parent_transaction,
      obj.id,
      obj.integration_id,
      obj.is_3d_secure,
      obj.is_auth,
      obj.is_capture,
      obj.is_refunded,
      obj.is_standalone_payment,
      obj.is_voided,
      obj.order?.id,
      obj.owner,
      obj.pending,
      obj.source_data?.pan,
      obj.source_data?.sub_type,
      obj.source_data?.type,
      obj.success,
    ].join('');

    const expectedHmac = await hmacSha512Hex(hmacSecret, concat);
    if (!timingSafeEqual(expectedHmac, receivedHmac)) {
      return jsonResponse({ error: 'INVALID_SIGNATURE' }, 403);
    }

    const gatewayOrderId = String(obj.order?.id ?? '');
    const merchantOrderId = String(obj.order?.merchant_order_id ?? '');

    const supabase = createServiceClient();
    const { data: order } = await supabase
      .from('store_orders')
      .select('*')
      .or(`id.eq.${merchantOrderId},gateway_order_id.eq.${gatewayOrderId}`)
      .maybeSingle();

    if (!order) {
      return jsonResponse({ error: 'ORDER_NOT_FOUND' }, 404);
    }

    const isSuccess =
      obj.success === true &&
      obj.is_voided === false &&
      obj.is_refunded === false &&
      obj.pending === false &&
      Number(obj.amount_cents ?? 0) >= order.amount_cents &&
      String(obj.currency ?? '').toUpperCase() === order.currency;

    if (isSuccess) {
      await fulfillPaidOrder(supabase, order, `pm_${obj.id}`);
    } else if (obj.pending === false && obj.success === false && order.status === 'pending') {
      await supabase.from('store_orders').update({ status: 'failed' }).eq('id', order.id);
    }

    return jsonResponse({ ok: true });
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'INTERNAL_ERROR' }, 500);
  }
});
