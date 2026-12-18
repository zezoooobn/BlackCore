-- ============================================================================
-- BlackCore Minecraft Server - Hardened Supabase Schema, Live Status & Store
-- Run this entire script in Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

-- 1. PROFILES TABLE
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  email text,
  discord_id text,
  discord_username text,
  google_connected boolean not null default false,
  setup_completed boolean not null default true,
  mc_username text unique,
  mc_uuid text,
  mc_skin_url text,
  mc_linked_at timestamptz,
  rank text not null default 'Member',
  lives integer not null default 5,
  vip_owned boolean not null default false,
  terms_accepted boolean not null default false,
  terms_accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles add column if not exists google_connected boolean not null default false;
alter table public.profiles add column if not exists setup_completed boolean not null default true;
alter table public.profiles add column if not exists mc_skin_url text;
alter table public.profiles add column if not exists vip_owned boolean not null default false;
alter table public.profiles add column if not exists terms_accepted boolean not null default false;
alter table public.profiles add column if not exists terms_accepted_at timestamptz;
alter table public.profiles add column if not exists is_admin boolean not null default false;

-- Enable strict Row Level Security on profiles
alter table public.profiles enable row level security;

drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

-- CRITICAL SECURITY FIX: Block direct client UPDATE/INSERT/DELETE on profiles.
-- All safe user mutations MUST go through validated SECURITY DEFINER RPCs below.
drop policy if exists "Users can update own safe profile fields" on public.profiles;
revoke insert, update, delete on public.profiles from anon, authenticated;

-- Trigger defense-in-depth: even if permissions change later, reject tampering with privileged columns
create or replace function public.protect_profile_sensitive_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Allow server/service_role or internal security definer context only when role is service_role or postgres
  if current_setting('role', true) in ('anon', 'authenticated') then
    if new.rank is distinct from old.rank
       or new.lives is distinct from old.lives
       or new.vip_owned is distinct from old.vip_owned
       or new.mc_username is distinct from old.mc_username
       or new.mc_uuid is distinct from old.mc_uuid
       or new.mc_linked_at is distinct from old.mc_linked_at
       or new.discord_id is distinct from old.discord_id
       or new.discord_username is distinct from old.discord_username
       or new.google_connected is distinct from old.google_connected
       or new.email is distinct from old.email
       or new.setup_completed is distinct from old.setup_completed
       or new.is_admin is distinct from old.is_admin
       or new.id is distinct from old.id then
      raise exception 'Forbidden: privileged profile fields cannot be modified directly.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_profile_sensitive_columns on public.profiles;
create trigger trg_protect_profile_sensitive_columns
  before update on public.profiles
  for each row execute procedure public.protect_profile_sensitive_columns();

-- 2. AUTO-CREATE PROFILE ON SIGNUP (Supports Email, Google OAuth, Discord OAuth)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  base_username text;
  v_provider text;
  v_discord_id text := null;
  v_discord_name text := null;
  v_google_connected boolean := false;
  v_setup_completed boolean := true;
  v_terms_accepted boolean := false;
  v_terms_at timestamptz := null;
begin
  v_provider := coalesce(new.raw_app_meta_data ->> 'provider', 'email');

  if v_provider = 'discord' then
    v_discord_id := new.raw_user_meta_data ->> 'provider_id';
    v_discord_name := coalesce(
      new.raw_user_meta_data -> 'custom_claims' ->> 'global_name',
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name'
    );
  elsif v_provider = 'google' then
    v_google_connected := true;
    v_setup_completed := false;
  end if;

  if coalesce((new.raw_user_meta_data ->> 'terms_accepted')::boolean, false) = true then
    v_terms_accepted := true;
    v_terms_at := now();
  end if;

  base_username := coalesce(
    new.raw_user_meta_data ->> 'username',
    v_discord_name,
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'name',
    split_part(coalesce(new.email, 'player'), '@', 1)
  );
  base_username := regexp_replace(trim(base_username), '[^A-Za-z0-9_]', '_', 'g');
  if length(base_username) < 3 then
    base_username := 'player_' || substr(new.id::text, 1, 5);
  end if;

  if exists (select 1 from public.profiles where lower(username) = lower(base_username)) then
    base_username := substr(base_username, 1, 15) || '_' || substr(new.id::text, 1, 4);
  end if;

  insert into public.profiles (
    id, username, email, discord_id, discord_username, google_connected, setup_completed, terms_accepted, terms_accepted_at
  )
  values (
    new.id,
    base_username,
    new.email,
    v_discord_id,
    v_discord_name,
    v_google_connected,
    v_setup_completed,
    v_terms_accepted,
    v_terms_at
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 3. RPC: RESOLVE EMAIL FROM USERNAME (Allows Login with Username OR Email)
create or replace function public.resolve_login_email(p_username text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text;
begin
  if p_username is null or length(trim(p_username)) < 3 or length(trim(p_username)) > 64 then
    return null;
  end if;

  select email into v_email
  from public.profiles
  where lower(username) = lower(trim(p_username))
  limit 1;

  return v_email;
end;
$$;

grant execute on function public.resolve_login_email(text) to anon, authenticated;

-- 4. RPC: COMPLETE GOOGLE OAUTH ACCOUNT SETUP (One-time setup, validates username + terms)
create or replace function public.complete_oauth_profile(p_username text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_clean text := trim(p_username);
  v_already_completed boolean;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  select setup_completed into v_already_completed
  from public.profiles
  where id = v_uid;

  if coalesce(v_already_completed, false) = true then
    return json_build_object('success', true);
  end if;

  if v_clean !~ '^[A-Za-z0-9_]{3,20}$' then
    return json_build_object('success', false, 'error', 'INVALID_USERNAME');
  end if;

  if exists (
    select 1 from public.profiles
    where lower(username) = lower(v_clean) and id <> v_uid
  ) then
    return json_build_object('success', false, 'error', 'USERNAME_TAKEN');
  end if;

  update public.profiles
  set username = v_clean,
      setup_completed = true,
      terms_accepted = true,
      terms_accepted_at = coalesce(terms_accepted_at, now()),
      updated_at = now()
  where id = v_uid;

  return json_build_object('success', true);
end;
$$;

grant execute on function public.complete_oauth_profile(text) to authenticated;

-- 4b. RPC: ACCEPT TERMS AND CONDITIONS
create or replace function public.accept_terms_and_conditions()
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  update public.profiles
  set terms_accepted = true,
      terms_accepted_at = coalesce(terms_accepted_at, now()),
      updated_at = now()
  where id = v_uid;

  return json_build_object('success', true);
end;
$$;

grant execute on function public.accept_terms_and_conditions() to authenticated;

-- 5. RPC: SYNC LINKED IDENTITIES (Google + Discord)
create or replace function public.sync_my_identities()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_discord_id text := null;
  v_discord_name text := null;
  v_has_google boolean := false;
  v_email text := null;
begin
  if v_uid is null then
    return;
  end if;

  select email into v_email from auth.users where id = v_uid;

  select
    i.provider_id,
    coalesce(
      i.identity_data -> 'custom_claims' ->> 'global_name',
      i.identity_data ->> 'full_name',
      i.identity_data ->> 'name',
      i.identity_data ->> 'preferred_username'
    )
  into v_discord_id, v_discord_name
  from auth.identities i
  where i.user_id = v_uid and i.provider = 'discord'
  limit 1;

  select exists (
    select 1 from auth.identities i
    where i.user_id = v_uid and i.provider = 'google'
  ) into v_has_google;

  update public.profiles
  set email = coalesce(email, v_email),
      discord_id = coalesce(v_discord_id, discord_id),
      discord_username = coalesce(v_discord_name, discord_username),
      google_connected = (google_connected or v_has_google),
      updated_at = now()
  where id = v_uid;
end;
$$;

grant execute on function public.sync_my_identities() to authenticated;

-- 6. TEMPORARY MINECRAFT LINK CODES
create table if not exists public.mc_link_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  code text unique not null,
  expires_at timestamptz not null default (now() + interval '10 minutes'),
  used boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.mc_link_codes enable row level security;

drop policy if exists "Users can view own link codes" on public.mc_link_codes;
create policy "Users can view own link codes"
  on public.mc_link_codes for select
  using (auth.uid() = user_id);
revoke insert, update, delete on public.mc_link_codes from anon, authenticated;

-- 7. RPC: GENERATE LINK CODE (Uses CSPRNG gen_random_uuid instead of md5(random()))
create or replace function public.generate_mc_link_code()
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_code text;
  v_expires timestamptz := now() + interval '10 minutes';
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  update public.mc_link_codes
  set used = true
  where user_id = v_user_id and used = false;

  v_code := 'BC-' || upper(replace(substr(gen_random_uuid()::text, 1, 8), '-', ''));

  insert into public.mc_link_codes (user_id, code, expires_at)
  values (v_user_id, v_code, v_expires);

  return json_build_object(
    'code', v_code,
    'expires_at', v_expires
  );
end;
$$;

grant execute on function public.generate_mc_link_code() to authenticated;

-- 8. RPC: VERIFY LINK CODE (Called ONLY by Minecraft Plugin via service_role)
drop function if exists public.verify_mc_link(text, text, text);
drop function if exists public.verify_mc_link(text, text, text, integer, text);
create or replace function public.verify_mc_link(
  p_code text,
  p_mc_username text,
  p_mc_uuid text,
  p_lives integer default 5,
  p_rank text default 'Member',
  p_skin_url text default null
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_record record;
  v_web_username text;
  v_discord_id text;
  v_clean_rank text := coalesce(nullif(trim(p_rank), ''), 'Member');
begin
  select * into v_record
  from public.mc_link_codes
  where upper(code) = upper(trim(p_code))
    and used = false
    and expires_at > now()
  limit 1;

  if not found then
    return json_build_object('success', false, 'error', 'INVALID_OR_EXPIRED_CODE');
  end if;

  update public.profiles
  set mc_username = null, mc_uuid = null, mc_skin_url = null, mc_linked_at = null
  where lower(mc_username) = lower(trim(p_mc_username))
    and id <> v_record.user_id;

  update public.profiles
  set mc_username = trim(p_mc_username),
      mc_uuid = trim(p_mc_uuid),
      mc_skin_url = case
        when mc_skin_url like 'data:image/%' then mc_skin_url
        else coalesce(nullif(trim(p_skin_url), ''), mc_skin_url)
      end,
      mc_linked_at = now(),
      lives = coalesce(p_lives, 5),
      rank = v_clean_rank,
      vip_owned = (vip_owned or lower(v_clean_rank) like '%vip%'),
      updated_at = now()
  where id = v_record.user_id
  returning username, discord_id into v_web_username, v_discord_id;

  update public.mc_link_codes
  set used = true
  where id = v_record.id;

  return json_build_object(
    'success', true,
    'web_username', v_web_username,
    'mc_username', trim(p_mc_username),
    'discord_id', v_discord_id
  );
end;
$$;

revoke all on function public.verify_mc_link(text, text, text, integer, text, text) from public, anon, authenticated;
grant execute on function public.verify_mc_link(text, text, text, integer, text, text) to service_role;

-- 8b. RPC: SYNC REAL LIVES, RANK & SKIN FROM MINECRAFT SERVER (service_role only)
drop function if exists public.sync_mc_player_stats(text, integer, text);
create or replace function public.sync_mc_player_stats(
  p_mc_username text,
  p_lives integer,
  p_rank text,
  p_skin_url text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clean_rank text := nullif(trim(p_rank), '');
begin
  update public.profiles
  set lives = coalesce(p_lives, lives),
      rank = coalesce(v_clean_rank, rank),
      vip_owned = (vip_owned or lower(coalesce(v_clean_rank, rank)) like '%vip%'),
      mc_skin_url = case
        when mc_skin_url like 'data:image/%' then mc_skin_url
        else coalesce(nullif(trim(p_skin_url), ''), mc_skin_url)
      end,
      updated_at = now()
  where lower(mc_username) = lower(trim(p_mc_username));
end;
$$;

revoke all on function public.sync_mc_player_stats(text, integer, text, text) from public, anon, authenticated;
grant execute on function public.sync_mc_player_stats(text, integer, text, text) to service_role;

-- 8c. RPC: ALLOW USER TO UPLOAD CUSTOM CROPPED SKIN HEAD (Strict PNG Data URL check)
create or replace function public.update_my_skin_url(p_skin_url text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  if p_skin_url is not null and (
    length(p_skin_url) > 25000 or
    not (p_skin_url ~ '^data:image/png;base64,[A-Za-z0-9+/=]+$')
  ) then
    return json_build_object('success', false, 'error', 'INVALID_SKIN_IMAGE');
  end if;

  update public.profiles
  set mc_skin_url = p_skin_url,
      updated_at = now()
  where id = v_uid;

  return json_build_object('success', true);
end;
$$;

grant execute on function public.update_my_skin_url(text) to authenticated;

-- 9. LIVE SERVER STATUS HEARTBEAT (Updated every 5 minutes by BlackCoreWeb plugin)
create table if not exists public.server_status (
  id integer primary key default 1 check (id = 1),
  online_players integer not null default 0,
  max_players integer not null default 100,
  ping_ms integer not null default 51,
  server_online boolean not null default false,
  updated_at timestamptz not null default now()
);

insert into public.server_status (id, online_players, max_players, ping_ms, server_online)
values (1, 0, 100, 51, false)
on conflict (id) do nothing;

alter table public.server_status enable row level security;

drop policy if exists "Public can read server status" on public.server_status;
create policy "Public can read server status"
  on public.server_status for select
  using (true);
revoke insert, update, delete on public.server_status from anon, authenticated;

create or replace function public.update_server_status(
  p_online_players integer,
  p_max_players integer,
  p_ping_ms integer,
  p_server_online boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.server_status (id, online_players, max_players, ping_ms, server_online, updated_at)
  values (
    1,
    greatest(0, coalesce(p_online_players, 0)),
    greatest(1, coalesce(p_max_players, 100)),
    greatest(1, coalesce(p_ping_ms, 51)),
    coalesce(p_server_online, false),
    now()
  )
  on conflict (id) do update
  set online_players = excluded.online_players,
      max_players = excluded.max_players,
      ping_ms = excluded.ping_ms,
      server_online = excluded.server_online,
      updated_at = now();
end;
$$;

revoke all on function public.update_server_status(integer, integer, integer, boolean) from public, anon, authenticated;
grant execute on function public.update_server_status(integer, integer, integer, boolean) to service_role;

-- 10. STORE ORDERS & VERIFIED PAYMENT HISTORY
create table if not exists public.store_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  mc_username text not null,
  product_id text not null,
  amount_cents integer not null check (amount_cents > 0),
  currency text not null,
  payment_method text not null,
  gateway text not null,
  gateway_order_id text unique,
  gateway_txn_id text unique,
  fawry_reference text,
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed', 'cancelled', 'refunded')),
  terms_accepted boolean not null default false,
  terms_accepted_at timestamptz,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

alter table public.store_orders enable row level security;

drop policy if exists "Users can view own store orders" on public.store_orders;
create policy "Users can view own store orders"
  on public.store_orders for select
  using (auth.uid() = user_id);
revoke insert, update, delete on public.store_orders from anon, authenticated;

-- 11. PENDING REWARDS / STORE DELIVERIES (Delivered by BlackCoreWeb plugin)
create table if not exists public.pending_rewards (
  id uuid primary key default gen_random_uuid(),
  order_id uuid unique references public.store_orders(id) on delete set null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  mc_username text not null,
  plan_name text not null,
  command_to_run text not null,
  delivered boolean not null default false,
  delivered_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.pending_rewards add column if not exists order_id uuid unique references public.store_orders(id) on delete set null;
alter table public.pending_rewards enable row level security;

drop policy if exists "Users can view own rewards" on public.pending_rewards;
create policy "Users can view own rewards"
  on public.pending_rewards for select
  using (auth.uid() = user_id);
revoke insert, update, delete on public.pending_rewards from anon, authenticated;

-- 12. STORE SETTINGS (InstaPay QR Code, InstaPay Email/IPA, Card Coming Soon)
create table if not exists public.store_settings (
  id integer primary key default 1 check (id = 1),
  instapay_email text not null default '',
  instapay_qr_url text not null default '',
  instapay_note text not null default 'امسح كود الـ QR أو حوّل على حساب InstaPay الموضح ثم أرسل بيانات التحويل للتأكيد.',
  card_coming_soon boolean not null default true,
  updated_at timestamptz not null default now()
);

insert into public.store_settings (id) values (1) on conflict (id) do nothing;

alter table public.store_settings enable row level security;
drop policy if exists "Public can read store settings" on public.store_settings;
create policy "Public can read store settings"
  on public.store_settings for select
  using (true);
revoke insert, update, delete on public.store_settings from anon, authenticated;

-- 13. DYNAMIC STORE PRODUCTS (Editable price & availability from Admin Panel)
create table if not exists public.store_products (
  id text primary key,
  name text not null,
  badge text not null default '[VIP]',
  price_egp integer not null check (price_egp >= 0),
  price_usd numeric(10,2) not null default 3.00,
  billing_label text not null default 'دفع مرة واحدة — مدى الحياة',
  subtitle text not null default 'ميّز حسابك في ماينكرافت والديسكورد بخصائص VIP الكاملة',
  is_available boolean not null default true,
  command_template text not null default 'lp user {player} parent add vip',
  updated_at timestamptz not null default now()
);

insert into public.store_products (id, name, badge, price_egp, price_usd, billing_label, subtitle, is_available, command_template)
values (
  'vip_rank',
  'رتبة VIP',
  '[VIP]',
  150,
  3.00,
  'دفع مرة واحدة — مدى الحياة',
  'ميّز حسابك في ماينكرافت والديسكورد بخصائص VIP الكاملة',
  true,
  'lp user {player} parent add vip'
)
on conflict (id) do nothing;

alter table public.store_products enable row level security;
drop policy if exists "Public can read store products" on public.store_products;
create policy "Public can read store products"
  on public.store_products for select
  using (true);
revoke insert, update, delete on public.store_products from anon, authenticated;

-- 14. INSTAPAY FIELDS ON STORE ORDERS
alter table public.store_orders add column if not exists instapay_sender text;
alter table public.store_orders add column if not exists instapay_proof_url text;
alter table public.store_orders add column if not exists admin_note text;

-- NOTE: To grant Admin access to your own account, run in SQL Editor:
-- update public.profiles set is_admin = true where email = 'YOUR_ADMIN_EMAIL';
