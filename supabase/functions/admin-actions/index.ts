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

    const { user, supabase } = auth;
    const { data: adminProfile } = await supabase
      .from('profiles')
      .select('id, is_admin')
      .eq('id', user.id)
      .single();

    if (!adminProfile?.is_admin) {
      return jsonResponse({ error: 'FORBIDDEN' }, 403);
    }

    const body = await req.json();
    const action = String(body?.action ?? '');

    if (action === 'get_dashboard') {
      const [settingsRes, productsRes, ordersRes, usersRes] = await Promise.all([
        supabase.from('store_settings').select('*').eq('id', 1).maybeSingle(),
        supabase.from('store_products').select('*').order('id', { ascending: true }),
        supabase
          .from('store_orders')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(100),
        supabase
          .from('profiles')
          .select(
            'id, username, email, discord_id, discord_username, google_connected, setup_completed, mc_username, mc_uuid, mc_linked_at, rank, vip_owned, lives, terms_accepted, is_admin, created_at'
          )
          .eq('setup_completed', true)
          .order('created_at', { ascending: false })
          .limit(300),
      ]);

      return jsonResponse({
        settings: settingsRes.data ?? null,
        products: productsRes.data ?? [],
        orders: ordersRes.data ?? [],
        users: usersRes.data ?? [],
      });
    }

    if (action === 'update_settings') {
      const instapayEmail = String(body?.instapayEmail ?? '').trim();
      const instapayQrUrl = String(body?.instapayQrUrl ?? '').trim();
      const instapayNote = String(body?.instapayNote ?? '').trim();
      const cardComingSoon = body?.cardComingSoon !== false;

      if (instapayQrUrl.length > 1_500_000) {
        return jsonResponse({ error: 'QR_TOO_LARGE' }, 400);
      }

      const { error } = await supabase
        .from('store_settings')
        .upsert({
          id: 1,
          instapay_email: instapayEmail,
          instapay_qr_url: instapayQrUrl,
          instapay_note:
            instapayNote ||
            'امسح كود الـ QR أو حوّل على حساب InstaPay الموضح ثم أرسل بيانات التحويل للتأكيد.',
          card_coming_soon: cardComingSoon,
          updated_at: new Date().toISOString(),
        });

      if (error) return jsonResponse({ error: error.message }, 500);
      return jsonResponse({ success: true });
    }

    if (action === 'update_product') {
      const productId = String(body?.productId ?? '').trim();
      const name = String(body?.name ?? '').trim();
      const subtitle = String(body?.subtitle ?? '').trim();
      const priceEgp = Math.max(0, Math.trunc(Number(body?.priceEgp ?? 150)));
      const priceUsd = Math.max(0, Number(body?.priceUsd ?? 3));
      const isAvailable = Boolean(body?.isAvailable);

      if (!productId || !name) {
        return jsonResponse({ error: 'INVALID_PRODUCT_DATA' }, 400);
      }

      const { error } = await supabase
        .from('store_products')
        .update({
          name,
          subtitle,
          price_egp: priceEgp,
          price_usd: priceUsd,
          is_available: isAvailable,
          updated_at: new Date().toISOString(),
        })
        .eq('id', productId);

      if (error) return jsonResponse({ error: error.message }, 500);
      return jsonResponse({ success: true });
    }

    if (action === 'review_order') {
      const orderId = String(body?.orderId ?? '').trim();
      const decision = String(body?.decision ?? '');
      const adminNote = String(body?.adminNote ?? '').trim();

      if (!orderId || !['approve', 'reject'].includes(decision)) {
        return jsonResponse({ error: 'INVALID_REVIEW_INPUT' }, 400);
      }

      const { data: order, error: ordErr } = await supabase
        .from('store_orders')
        .select('*')
        .eq('id', orderId)
        .maybeSingle();

      if (ordErr || !order) {
        return jsonResponse({ error: 'ORDER_NOT_FOUND' }, 404);
      }

      if (decision === 'reject') {
        await supabase
          .from('store_orders')
          .update({
            status: 'failed',
            admin_note: adminNote || 'Rejected by Admin',
          })
          .eq('id', orderId);
        return jsonResponse({ success: true, status: 'failed' });
      }

      await fulfillPaidOrder(supabase, order, `instapay_admin_${user.id.slice(0, 8)}_${Date.now()}`);
      if (adminNote) {
        await supabase
          .from('store_orders')
          .update({ admin_note: adminNote })
          .eq('id', orderId);
      }
      return jsonResponse({ success: true, status: 'paid' });
    }

    if (action === 'delete_user') {
      const targetUserId = String(body?.targetUserId ?? '').trim();
      if (!targetUserId) {
        return jsonResponse({ error: 'TARGET_USER_REQUIRED' }, 400);
      }
      if (targetUserId === user.id) {
        return jsonResponse({ error: 'CANNOT_DELETE_SELF' }, 400);
      }

      const { error: delErr } = await supabase.auth.admin.deleteUser(targetUserId);
      if (delErr) {
        return jsonResponse({ error: delErr.message }, 500);
      }
      return jsonResponse({ success: true });
    }

    if (action === 'impersonate_user') {
      const targetUserId = String(body?.targetUserId ?? '').trim();
      if (!targetUserId) {
        return jsonResponse({ error: 'TARGET_USER_REQUIRED' }, 400);
      }

      const { data: targetAuth, error: userErr } = await supabase.auth.admin.getUserById(targetUserId);
      if (userErr || !targetAuth?.user) {
        return jsonResponse({ error: 'USER_NOT_FOUND' }, 404);
      }

      const targetEmail = targetAuth.user.email;
      if (!targetEmail) {
        return jsonResponse({ error: 'USER_NO_EMAIL' }, 400);
      }

      const { data: linkData, error: linkErr } = await supabase.auth.admin.generateLink({
        type: 'magiclink',
        email: targetEmail,
      });

      if (linkErr || !linkData?.properties?.hashed_token) {
        return jsonResponse({ error: linkErr?.message || 'IMPERSONATE_FAILED' }, 500);
      }

      return jsonResponse({
        success: true,
        email: targetEmail,
        hashed_token: linkData.properties.hashed_token,
      });
    }

    return jsonResponse({ error: 'UNKNOWN_ACTION' }, 400);
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'INTERNAL_ERROR' },
      500
    );
  }
});
