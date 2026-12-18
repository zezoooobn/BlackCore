import {
  STORE_PRODUCTS,
  corsHeaders,
  getAuthenticatedUser,
  jsonResponse,
} from '../_shared/catalog.ts';

type PaymentMethod = 'card' | 'google_pay' | 'fawry' | 'wallet' | 'paypal';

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
    const productId = String(body?.productId ?? '');
    const paymentMethod = String(body?.paymentMethod ?? '') as PaymentMethod;
    const returnOrigin = String(body?.returnOrigin ?? '');
    const walletPhone = typeof body?.walletPhone === 'string' ? body.walletPhone.trim() : '';

    const product = STORE_PRODUCTS[productId];
    if (!product) {
      return jsonResponse({ error: 'INVALID_PRODUCT' }, 400);
    }

    if (!['card', 'google_pay', 'fawry', 'wallet', 'paypal'].includes(paymentMethod)) {
      return jsonResponse({ error: 'INVALID_PAYMENT_METHOD' }, 400);
    }

    const { user, supabase } = auth;
    const { data: profile, error: profErr } = await supabase
      .from('profiles')
      .select('id, username, email, mc_username, vip_owned, terms_accepted')
      .eq('id', user.id)
      .single();

    if (profErr || !profile) {
      return jsonResponse({ error: 'PROFILE_NOT_FOUND' }, 404);
    }
    if (!profile.mc_username) {
      return jsonResponse({ error: 'MC_NOT_LINKED' }, 400);
    }
    if (!profile.terms_accepted) {
      return jsonResponse({ error: 'TERMS_NOT_ACCEPTED' }, 400);
    }
    if (profile.vip_owned) {
      return jsonResponse({ error: 'ALREADY_OWNED' }, 409);
    }

    const gateway = paymentMethod === 'paypal' ? 'paypal' : 'paymob';
    const currency = gateway === 'paypal' ? 'USD' : 'EGP';
    const amountCents = gateway === 'paypal' ? product.priceUsdCents : product.priceEgpCents;

    // Create local pending order record first
    const { data: order, error: orderErr } = await supabase
      .from('store_orders')
      .insert({
        user_id: user.id,
        mc_username: profile.mc_username,
        product_id: product.id,
        amount_cents: amountCents,
        currency,
        payment_method: paymentMethod,
        gateway,
        status: 'pending',
        terms_accepted: true,
        terms_accepted_at: new Date().toISOString(),
      })
      .select('id')
      .single();

    if (orderErr || !order) {
      return jsonResponse({ error: 'ORDER_CREATE_FAILED' }, 500);
    }

    const safeOrigin = returnOrigin.startsWith('https://') || returnOrigin.startsWith('http://localhost')
      ? returnOrigin.replace(/\/$/, '')
      : (Deno.env.get('PUBLIC_SITE_URL') ?? 'https://blackcore1.vercel.app');

    // ---------------- PAYPAL CHECKOUT ----------------
    if (gateway === 'paypal') {
      const clientId = Deno.env.get('PAYPAL_CLIENT_ID') ?? '';
      const clientSecret = Deno.env.get('PAYPAL_CLIENT_SECRET') ?? '';
      const mode = (Deno.env.get('PAYPAL_MODE') ?? 'sandbox').toLowerCase();
      if (!clientId || !clientSecret) {
        await supabase.from('store_orders').update({ status: 'failed' }).eq('id', order.id);
        return jsonResponse({ error: 'GATEWAY_NOT_CONFIGURED', gateway: 'paypal' }, 503);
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
        await supabase.from('store_orders').update({ status: 'failed' }).eq('id', order.id);
        return jsonResponse({ error: 'PAYPAL_AUTH_FAILED' }, 502);
      }
      const { access_token: accessToken } = await tokenRes.json();

      const ppOrderRes = await fetch(`${apiBase}/v2/checkout/orders`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          intent: 'CAPTURE',
          purchase_units: [
            {
              reference_id: order.id,
              custom_id: order.id,
              description: `${product.name} - ${profile.mc_username}`,
              amount: {
                currency_code: 'USD',
                value: product.priceUsdStr,
              },
            },
          ],
          application_context: {
            brand_name: 'BlackCore SMP',
            user_action: 'PAY_NOW',
            return_url: `${safeOrigin}/?payment_return=1&gateway=paypal&order_id=${order.id}`,
            cancel_url: `${safeOrigin}/?payment_cancelled=1&order_id=${order.id}`,
          },
        }),
      });

      if (!ppOrderRes.ok) {
        await supabase.from('store_orders').update({ status: 'failed' }).eq('id', order.id);
        return jsonResponse({ error: 'PAYPAL_ORDER_FAILED' }, 502);
      }

      const ppData = await ppOrderRes.json();
      const approvalLink = Array.isArray(ppData.links)
        ? ppData.links.find((l: { rel: string; href: string }) => l.rel === 'approve')?.href
        : null;

      await supabase
        .from('store_orders')
        .update({ gateway_order_id: ppData.id })
        .eq('id', order.id);

      return jsonResponse({
        orderId: order.id,
        gateway: 'paypal',
        paymentMethod,
        checkoutUrl: approvalLink,
        gatewayOrderId: ppData.id,
      });
    }

    // ---------------- PAYMOB CHECKOUT (Visa/Card, Google Pay, Fawry, Mobile Wallet) ----------------
    const apiKey = Deno.env.get('PAYMOB_API_KEY') ?? '';
    const integrationMap: Record<string, string> = {
      card: Deno.env.get('PAYMOB_INTEGRATION_CARD') ?? '',
      google_pay: Deno.env.get('PAYMOB_INTEGRATION_GOOGLE_PAY') || (Deno.env.get('PAYMOB_INTEGRATION_CARD') ?? ''),
      fawry: Deno.env.get('PAYMOB_INTEGRATION_FAWRY') ?? '',
      wallet: Deno.env.get('PAYMOB_INTEGRATION_WALLET') ?? '',
    };
    const integrationId = integrationMap[paymentMethod] ?? '';
    const iframeId = Deno.env.get('PAYMOB_IFRAME_ID') ?? '';

    if (!apiKey || !integrationId) {
      await supabase.from('store_orders').update({ status: 'failed' }).eq('id', order.id);
      return jsonResponse({ error: 'GATEWAY_NOT_CONFIGURED', gateway: 'paymob', paymentMethod }, 503);
    }

    // Step 1: Authenticate with Paymob
    const authRes = await fetch('https://accept.paymob.com/api/auth/tokens', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ api_key: apiKey }),
    });
    if (!authRes.ok) {
      await supabase.from('store_orders').update({ status: 'failed' }).eq('id', order.id);
      return jsonResponse({ error: 'PAYMOB_AUTH_FAILED' }, 502);
    }
    const { token: paymobToken } = await authRes.json();

    // Step 2: Register Order
    const regRes = await fetch('https://accept.paymob.com/api/ecommerce/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        auth_token: paymobToken,
        delivery_needed: 'false',
        amount_cents: String(amountCents),
        currency: 'EGP',
        merchant_order_id: order.id,
        items: [
          {
            name: product.name,
            amount_cents: String(amountCents),
            description: `MC: ${profile.mc_username}`,
            quantity: '1',
          },
        ],
      }),
    });
    if (!regRes.ok) {
      await supabase.from('store_orders').update({ status: 'failed' }).eq('id', order.id);
      return jsonResponse({ error: 'PAYMOB_ORDER_FAILED' }, 502);
    }
    const regData = await regRes.json();
    const paymobOrderId = String(regData.id);

    await supabase
      .from('store_orders')
      .update({ gateway_order_id: paymobOrderId })
      .eq('id', order.id);

    // Step 3: Payment Key
    const pkRes = await fetch('https://accept.paymob.com/api/acceptance/payment_keys', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        auth_token: paymobToken,
        amount_cents: String(amountCents),
        expiration: 3600,
        order_id: paymobOrderId,
        billing_data: {
          apartment: 'NA',
          email: profile.email || 'player@blackcore.smp',
          floor: 'NA',
          first_name: profile.mc_username,
          street: 'NA',
          building: 'NA',
          phone_number: walletPhone || '+201000000000',
          shipping_method: 'NA',
          postal_code: 'NA',
          city: 'Cairo',
          country: 'EG',
          last_name: profile.username || 'Player',
          state: 'Cairo',
        },
        currency: 'EGP',
        integration_id: Number(integrationId),
        lock_order_when_paid: true,
      }),
    });
    if (!pkRes.ok) {
      await supabase.from('store_orders').update({ status: 'failed' }).eq('id', order.id);
      return jsonResponse({ error: 'PAYMOB_KEY_FAILED' }, 502);
    }
    const { token: paymentKey } = await pkRes.json();

    // Fawry kiosk/reference payment
    if (paymentMethod === 'fawry') {
      const payRes = await fetch('https://accept.paymob.com/api/acceptance/payments/pay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: { identifier: 'AGGREGATOR', subtype: 'AGGREGATOR' },
          payment_token: paymentKey,
        }),
      });
      const payData = await payRes.json();
      const refCode = String(payData?.data?.bill_reference ?? '');
      if (!refCode) {
        return jsonResponse({ error: 'FAWRY_REF_FAILED' }, 502);
      }
      await supabase.from('store_orders').update({ fawry_reference: refCode }).eq('id', order.id);
      return jsonResponse({
        orderId: order.id,
        gateway: 'paymob',
        paymentMethod: 'fawry',
        fawryReference: refCode,
      });
    }

    // Mobile Wallet (Vodafone Cash / Orange / Etisalat)
    if (paymentMethod === 'wallet') {
      if (!walletPhone) {
        return jsonResponse({ error: 'WALLET_PHONE_REQUIRED' }, 400);
      }
      const payRes = await fetch('https://accept.paymob.com/api/acceptance/payments/pay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: { identifier: walletPhone, subtype: 'WALLET' },
          payment_token: paymentKey,
        }),
      });
      const payData = await payRes.json();
      const redirectUrl = payData?.redirect_url || payData?.iframe_redirection_url || null;
      return jsonResponse({
        orderId: order.id,
        gateway: 'paymob',
        paymentMethod: 'wallet',
        checkoutUrl: redirectUrl,
      });
    }

    // Card (Visa / Mastercard) or Google Pay Iframe
    if (!iframeId) {
      return jsonResponse({ error: 'GATEWAY_NOT_CONFIGURED', gateway: 'paymob' }, 503);
    }
    const checkoutUrl = `https://accept.paymob.com/api/acceptance/iframes/${iframeId}?payment_token=${paymentKey}`;
    return jsonResponse({
      orderId: order.id,
      gateway: 'paymob',
      paymentMethod,
      checkoutUrl,
    });
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'INTERNAL_ERROR' }, 500);
  }
});
