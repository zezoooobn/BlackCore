import {
  corsHeaders,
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
    const action = String(body?.action ?? 'submit').trim();
    const { user, supabase } = auth;

    if (action === 'cancel') {
      const { data: cancelled, error: cancelErr } = await supabase
        .from('store_orders')
        .update({ status: 'cancelled' })
        .eq('user_id', user.id)
        .eq('status', 'pending')
        .select('id');

      if (cancelErr) {
        return jsonResponse({ error: 'CANCEL_FAILED' }, 500);
      }
      return jsonResponse({
        success: true,
        cancelledCount: cancelled?.length ?? 0,
      });
    }

    const productId = String(body?.productId ?? 'vip_rank').trim();
    const instapaySender = String(body?.instapaySender ?? '').trim();
    const proofImage = String(body?.proofImage ?? '').trim();

    if (!instapaySender || instapaySender.length < 3 || instapaySender.length > 100) {
      return jsonResponse({ error: 'INSTAPAY_SENDER_REQUIRED' }, 400);
    }
    if (!proofImage || !proofImage.startsWith('data:image/')) {
      return jsonResponse({ error: 'INSTAPAY_PROOF_REQUIRED' }, 400);
    }
    if (proofImage.length > 1_500_000) {
      return jsonResponse({ error: 'PROOF_IMAGE_TOO_LARGE' }, 400);
    }

    const [{ data: profile, error: profErr }, { data: product, error: prodErr }] =
      await Promise.all([
        supabase
          .from('profiles')
          .select('id, mc_username, vip_owned, terms_accepted')
          .eq('id', user.id)
          .single(),
        supabase
          .from('store_products')
          .select('id, name, price_egp, is_available')
          .eq('id', productId)
          .maybeSingle(),
      ]);

    if (profErr || !profile) {
      return jsonResponse({ error: 'PROFILE_NOT_FOUND' }, 404);
    }
    if (!profile.mc_username) {
      return jsonResponse({ error: 'MC_NOT_LINKED' }, 400);
    }
    if (!profile.terms_accepted) {
      return jsonResponse({ error: 'TERMS_NOT_ACCEPTED' }, 400);
    }
    if (profile.vip_owned && productId === 'vip_rank') {
      return jsonResponse({ error: 'ALREADY_OWNED' }, 409);
    }
    if (prodErr || !product) {
      return jsonResponse({ error: 'INVALID_PRODUCT' }, 400);
    }
    if (!product.is_available) {
      return jsonResponse({ error: 'PRODUCT_UNAVAILABLE' }, 400);
    }

    const { data: order, error: orderErr } = await supabase
      .from('store_orders')
      .insert({
        user_id: user.id,
        mc_username: profile.mc_username,
        product_id: product.id,
        amount_cents: Math.max(0, Math.trunc(Number(product.price_egp))) * 100,
        currency: 'EGP',
        payment_method: 'instapay',
        gateway: 'instapay',
        instapay_sender: instapaySender,
        instapay_proof_url: proofImage,
        status: 'pending',
        terms_accepted: true,
        terms_accepted_at: new Date().toISOString(),
      })
      .select('id, status, created_at')
      .single();

    if (orderErr || !order) {
      return jsonResponse({ error: 'ORDER_CREATE_FAILED' }, 500);
    }

    return jsonResponse({
      success: true,
      orderId: order.id,
      status: order.status,
    });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'INTERNAL_ERROR' },
      500
    );
  }
});
