import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() || '';
export const turnstileSiteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim() || '';

export const isSupabaseConfigured =
  Boolean(supabaseUrl) &&
  Boolean(supabaseAnonKey) &&
  !supabaseUrl.includes('your-project-id');

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export interface UserProfile {
  id: string;
  username: string;
  email: string | null;
  discord_id: string | null;
  discord_username: string | null;
  google_connected: boolean;
  setup_completed: boolean;
  mc_username: string | null;
  mc_uuid: string | null;
  mc_skin_url: string | null;
  mc_linked_at: string | null;
  rank: string;
  vip_owned: boolean;
  vip_purchased_at: string | null;
  terms_accepted: boolean;
  terms_accepted_at: string | null;
  is_admin?: boolean;
  lives: number;
  created_at: string;
}

export interface StoreSettings {
  id: number;
  instapay_email: string;
  instapay_qr_url: string;
  instapay_note: string;
  card_coming_soon: boolean;
  updated_at?: string;
}

export interface StoreProductRow {
  id: string;
  name: string;
  badge: string;
  price_egp: number;
  price_usd: number;
  billing_label: string;
  subtitle: string;
  is_available: boolean;
  command_template: string;
  updated_at?: string;
}

export interface AdminOrderRow {
  id: string;
  user_id: string;
  mc_username: string;
  product_id: string;
  amount_cents: number;
  currency: string;
  payment_method: string;
  gateway: string;
  instapay_sender: string | null;
  instapay_proof_url?: string | null;
  admin_note: string | null;
  status: 'pending' | 'paid' | 'failed' | 'cancelled' | 'refunded';
  created_at: string;
  paid_at: string | null;
}

export interface ServerStatus {
  id: number;
  is_online: boolean;
  online_players: number;
  max_players: number;
  ping_ms: number;
  offline_label: string;
  updated_at: string;
}

export type PaymentMethod = 'card' | 'google_pay' | 'fawry' | 'wallet' | 'paypal';

export interface CreatePaymentResponse {
  orderId?: string;
  gateway?: 'paymob' | 'paypal';
  paymentMethod?: PaymentMethod;
  checkoutUrl?: string | null;
  fawryReference?: string | null;
  gatewayOrderId?: string | null;
  error?: string;
}

export interface VerifyPaymentResponse {
  verified: boolean;
  status: string;
  orderId?: string;
  error?: string;
}

/**
 * Returns the Minecraft skin avatar head URL.
 * Uses minotar.net which supports usernames (including offline/cracked & Bedrock) and UUIDs.
 */
export function getMinecraftAvatarUrl(mcUsernameOrUuid: string, size = 128): string {
  return `https://minotar.net/helm/${encodeURIComponent(mcUsernameOrUuid)}/${size}.png`;
}

export async function fetchServerStatus(): Promise<ServerStatus> {
  const fallback: ServerStatus = {
    id: 1,
    is_online: false,
    online_players: 0,
    max_players: 100,
    ping_ms: 48,
    offline_label: 'Under Development',
    updated_at: new Date().toISOString(),
  };

  if (!supabase) return fallback;

  const { data, error } = await supabase
    .from('server_status')
    .select('id, server_online, online_players, max_players, ping_ms, updated_at')
    .eq('id', 1)
    .maybeSingle();

  if (error || !data) return fallback;

  // Treat status older than 3 minutes as offline (plugin updates every 1 minute)
  const updatedMs = new Date(data.updated_at).getTime();
  const isStale = Number.isNaN(updatedMs) || Date.now() - updatedMs > 3 * 60 * 1000;
  const effectiveOnline = Boolean(data.server_online) && !isStale;

  return {
    id: Number(data.id ?? 1),
    is_online: effectiveOnline,
    online_players: effectiveOnline ? Math.max(0, Math.trunc(Number(data.online_players ?? 0))) : 0,
    max_players: Math.max(1, Math.trunc(Number(data.max_players ?? 100))),
    ping_ms: 48,
    offline_label: 'Under Development',
    updated_at: data.updated_at,
  };
}

export async function fetchStoreCatalog(): Promise<{
  settings: StoreSettings;
  products: StoreProductRow[];
}> {
  const defaultSettings: StoreSettings = {
    id: 1,
    instapay_email: '',
    instapay_qr_url: '',
    instapay_note: 'امسح كود الـ QR أو حوّل على حساب InstaPay الموضح ثم أرسل بيانات التحويل للتأكيد.',
    card_coming_soon: true,
  };

  if (!supabase) return { settings: defaultSettings, products: [] };

  const [settingsRes, productsRes] = await Promise.all([
    supabase.from('store_settings').select('*').eq('id', 1).maybeSingle(),
    supabase.from('store_products').select('*').order('id', { ascending: true }),
  ]);

  return {
    settings: (settingsRes.data as StoreSettings) || defaultSettings,
    products: (productsRes.data as StoreProductRow[]) || [],
  };
}

export async function submitInstaPayOrder(params: {
  productId: string;
  instapaySender: string;
  proofImage: string;
}): Promise<{ success?: boolean; orderId?: string; status?: string; error?: string }> {
  if (!supabase) return { error: 'SUPABASE_NOT_CONFIGURED' };
  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (!accessToken) return { error: 'UNAUTHORIZED' };

  const { data, error } = await supabase.functions.invoke('instapay-submit', {
    body: {
      productId: params.productId,
      instapaySender: params.instapaySender,
      proofImage: params.proofImage,
    },
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (error) {
    const contextBody = (error as { context?: { json?: () => Promise<{ error?: string }> } }).context;
    if (contextBody?.json) {
      try {
        const parsed = await contextBody.json();
        if (parsed?.error) return { error: parsed.error };
      } catch {
        // ignore
      }
    }
    return { error: error.message || 'INSTAPAY_SUBMIT_FAILED' };
  }
  return data ?? { error: 'EMPTY_RESPONSE' };
}

export async function cancelPendingInstaPayOrder(): Promise<{
  success?: boolean;
  error?: string;
}> {
  if (!supabase) return { error: 'SUPABASE_NOT_CONFIGURED' };
  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (!accessToken) return { error: 'UNAUTHORIZED' };

  const { data, error } = await supabase.functions.invoke('instapay-submit', {
    body: { action: 'cancel' },
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (error) {
    return { error: error.message || 'CANCEL_FAILED' };
  }
  return data ?? { success: true };
}

export async function invokeAdminAction<T = Record<string, unknown>>(
  action: string,
  payload: Record<string, unknown> = {}
): Promise<T & { error?: string }> {
  if (!supabase) return { error: 'SUPABASE_NOT_CONFIGURED' } as T & { error?: string };
  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (!accessToken) return { error: 'UNAUTHORIZED' } as T & { error?: string };

  const { data, error } = await supabase.functions.invoke('admin-actions', {
    body: { action, ...payload },
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (error) {
    const contextBody = (error as { context?: { json?: () => Promise<{ error?: string }> } }).context;
    if (contextBody?.json) {
      try {
        const parsed = await contextBody.json();
        if (parsed?.error) return { error: parsed.error } as T & { error?: string };
      } catch {
        // ignore
      }
    }
    return { error: error.message || 'ADMIN_ACTION_FAILED' } as T & { error?: string };
  }

  return (data ?? { error: 'EMPTY_RESPONSE' }) as T & { error?: string };
}

export async function acceptTermsRpc(): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) return { ok: false, error: 'النظام غير متصل حالياً' };
  const { error } = await supabase.rpc('accept_terms_and_conditions');
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function createPaymentSession(params: {
  productId: 'vip_rank';
  paymentMethod: PaymentMethod;
  walletPhone?: string;
}): Promise<CreatePaymentResponse> {
  if (!supabase) {
    return { error: 'SUPABASE_NOT_CONFIGURED' };
  }
  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (!accessToken) {
    return { error: 'UNAUTHORIZED' };
  }

  const { data, error } = await supabase.functions.invoke<CreatePaymentResponse>('create-payment', {
    body: {
      productId: params.productId,
      paymentMethod: params.paymentMethod,
      walletPhone: params.walletPhone ?? '',
      returnOrigin: window.location.origin,
    },
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (error) {
    const contextBody = (error as { context?: { json?: () => Promise<{ error?: string }> } }).context;
    if (contextBody?.json) {
      try {
        const parsed = await contextBody.json();
        if (parsed?.error) return { error: parsed.error };
      } catch {
        // ignore JSON parse failure
      }
    }
    return { error: error.message || 'PAYMENT_INIT_FAILED' };
  }

  return data ?? { error: 'EMPTY_RESPONSE' };
}

export async function verifyPaymentOrder(orderId: string): Promise<VerifyPaymentResponse> {
  if (!supabase) {
    return { verified: false, status: 'error', error: 'SUPABASE_NOT_CONFIGURED' };
  }
  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (!accessToken) {
    return { verified: false, status: 'unauthorized', error: 'UNAUTHORIZED' };
  }

  const { data, error } = await supabase.functions.invoke<VerifyPaymentResponse>('verify-payment', {
    body: { orderId },
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (error) {
    return { verified: false, status: 'error', error: error.message };
  }

  return data ?? { verified: false, status: 'pending' };
}
