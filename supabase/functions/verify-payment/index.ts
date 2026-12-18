import {
  corsHeaders,
  fulfillPaidOrder,
  getAuthenticatedUser,
  jsonResponse,
} from '../_shared/catalog.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'METHOD_NOT_ALLOWED' }, 405);
  }

  try {
    const auth = await getAuthenticatedUser(req);
    if (!auth) {
      return jsonResponse({ error: 'UNAUTHORIZED' }, 401);
    }

    const body = await req.json();
    const orderId = String(body?.orderId ?? '').trim();
    if (!orderId) {
      return jsonResponse({ error: 'ORDER_ID_REQUIRED' }, 400);
    }

    const { user, supabase } = auth;
    const { data: order, error: ordErr } = await supabase
      .from('store_orders')
      .select('*')
      .eq('id', orderId)
      .eq('user_id', user.id)
      .maybeSingle();

    if (ordErr || !order) {
      return jsonResponse({ error: 'ORDER_NOT_FOUND' }, 404);
    }

    if (order.status === 'paid') {
      return jsonResponse({ verified: true, status: 'paid', orderId: order.id });
    }

    // PayPal verification & capture
    if (order.gateway === 'paypal' && order.gateway_order_id) {
      const clientId = Deno.env.get('PAYPAL_CLIENT_ID') ?? '';
      const clientSecret = Deno.env.get('PAYPAL_CLIENT_SECRET') ?? '';
      const mode = (Deno.env.get('PAYPAL_MODE') ?? 'sandbox').toLowerCase();
      if (!clientId || !clientSecret) {
        return jsonResponse({ error: 'GATEWAY_NOT_CONFIGURED' }, 503);
      }
      const apiBase = mode === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com';

      const tokenRes = await fetch(`${apiBase}/v1/oauth2/token`, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${btoa(`${clientId}:${clientSecret}`)}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: 'grant_type=client_credentials',
      });
      if (!tokenRes.ok) {
        return jsonResponse({ verified: false, status: 'pending', error: 'PAYPAL_AUTH_FAILED' }, 502);
      }
      const { access_token: accessToken } = await tokenRes.json();

      // Attempt capture (or inspect if already captured)
      let ppData: Record<string, unknown> | null = null;
      const capRes = await fetch(`${apiBase}/v2/checkout/orders/${order.gateway_order_id}/capture`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      });
      if (capRes.ok) {
        ppData = await capRes.json();
      } else {
        const getRes = await fetch(`${apiBase}/v2/checkout/orders/${order.gateway_order_id}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (getRes.ok) {
          ppData = await getRes.json();
        }
      }

      if (ppData && ppData.status === 'COMPLETED') {
        const units = (ppData.purchase_units as Array<Record<string, unknown>>) ?? [];
        const firstUnit = units[0];
        const customId = firstUnit?.custom_id as string | undefined;
        const payments = firstUnit?.payments as { captures?: Array<{ id: string; status: string; amount?: { value: string; currency_code: string } }> } | undefined;
        const capture = payments?.captures?.[0];
        const paidUsd = capture?.amount ? Math.round(parseFloat(capture.amount.value) * 100) : 0;

        if (
          (!customId || customId === order.id) &&
          capture?.status === 'COMPLETED' &&
          capture?.amount?.currency_code === 'USD' &&
          paidUsd >= order.amount_cents
        ) {
          await fulfillPaidOrder(supabase, order, `pp_${capture.id}`);
          return jsonResponse({ verified: true, status: 'paid', orderId: order.id });
        }
      }

      return jsonResponse({ verified: false, status: order.status, orderId: order.id });
    }

    // Paymob Transaction Inquiry verification
    if (order.gateway === 'paymob' && order.gateway_order_id) {
      const apiKey = Deno.env.get('PAYMOB_API_KEY') ?? '';
      if (!apiKey) {
        return jsonResponse({ error: 'GATEWAY_NOT_CONFIGURED' }, 503);
      }

      const authRes = await fetch('https://accept.paymob.com/api/auth/tokens', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ api_key: apiKey }),
      });
      if (!authRes.ok) {
        return jsonResponse({ verified: false, status: order.status, orderId: order.id });
      }
      const { token: paymobToken } = await authRes.json();

      const inqRes = await fetch('https://accept.paymob.com/api/ecommerce/orders/transaction_inquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          auth_token: paymobToken,
          order_id: order.gateway_order_id,
          merchant_order_id: order.id,
        }),
      });

      if (inqRes.ok) {
        const txn = await inqRes.json();
        const isValid =
          txn?.success === true &&
          txn?.is_voided === false &&
          txn?.is_refunded === false &&
          txn?.pending === false &&
          Number(txn?.amount_cents ?? 0) >= order.amount_cents;

        if (isValid && txn?.id) {
          await fulfillPaidOrder(supabase, order, `pm_${txn.id}`);
          return jsonResponse({ verified: true, status: 'paid', orderId: order.id });
        }
      }
    }

    return jsonResponse({ verified: false, status: order.status, orderId: order.id });
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'INTERNAL_ERROR' }, 500);
  }
});
