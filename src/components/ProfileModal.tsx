import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Link2,
  Copy,
  Check,
  RefreshCw,
  LogOut,
  Heart,
  ShieldCheck,
  ShoppingBag,
  Loader2,
  User,
  Lock,
  Settings,
  Upload,
} from 'lucide-react';
import { supabase, type UserProfile } from '../lib/supabase';
import { MinecraftHead } from './MinecraftHead';

interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
  profile: UserProfile | null;
  onRefreshProfile: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function ProfileModal({
  open,
  onClose,
  profile,
  onRefreshProfile,
  onSignOut,
}: ProfileModalProps) {
  const [linkCode, setLinkCode] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [generating, setGenerating] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Settings: Change Password
  const [showPasswordBox, setShowPasswordBox] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPass, setSavingPass] = useState(false);
  const [passMessage, setPassMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Identity Linking state
  const [linkingProvider, setLinkingProvider] = useState<'google' | 'discord' | null>(null);

  // Custom Skin Upload (SKlauncher / Cracked)
  const skinInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadingSkin, setUploadingSkin] = useState(false);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [secondsLeft]);

  // Clear temporary link code once the Minecraft account is linked
  useEffect(() => {
    if (profile?.mc_username) {
      setLinkCode(null);
      setSecondsLeft(0);
    }
  }, [profile?.mc_username]);

  if (!profile) return null;

  const isDiscordLinked = Boolean(profile.discord_id || profile.discord_username);
  const isGoogleLinked = Boolean(profile.google_connected);

  const handleGenerateCode = async () => {
    if (!supabase) return;
    setError(null);
    setGenerating(true);
    try {
      const { data, error: rpcError } = await supabase.rpc('generate_mc_link_code');
      if (rpcError) throw rpcError;
      if (data?.code) {
        setLinkCode(data.code);
        setSecondsLeft(600);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'تعذر إنشاء كود الربط.');
    } finally {
      setGenerating(false);
    }
  };

  const handleCopyCommand = async () => {
    if (!linkCode) return;
    await navigator.clipboard.writeText(`/link ${linkCode}`);
    setCopiedCmd(true);
    setTimeout(() => setCopiedCmd(false), 2000);
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await onRefreshProfile();
    setRefreshing(false);
  };

  const handleLinkIdentity = async (provider: 'google' | 'discord') => {
    if (!supabase) return;
    setError(null);
    setLinkingProvider(provider);
    try {
      const { error: linkErr } = await supabase.auth.linkIdentity({
        provider,
        options: {
          redirectTo: window.location.origin,
        },
      });
      if (linkErr) throw linkErr;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'تعذر بدء عملية الربط.';
      setError(
        msg.includes('Manual linking')
          ? 'يرجى تفعيل Manual Linking من إعدادات Authentication في Supabase.'
          : msg
      );
      setLinkingProvider(null);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setPassMessage(null);

    if (newPassword.length < 6) {
      setPassMessage({ type: 'err', text: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPassMessage({ type: 'err', text: 'كلمتا المرور غير متطابقتين.' });
      return;
    }

    setSavingPass(true);
    try {
      const { error: updateErr } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (updateErr) throw updateErr;
      setPassMessage({ type: 'ok', text: 'تم تغيير كلمة المرور بنجاح!' });
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: unknown) {
      setPassMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'تعذر تغيير كلمة المرور.',
      });
    } finally {
      setSavingPass(false);
    }
  };

  const handleSkinFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !supabase) return;
    setError(null);

    if (!file.type.includes('png')) {
      setError('يرجى اختيار ملف سكن بصيغة PNG فقط.');
      return;
    }

    setUploadingSkin(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const img = new Image();
          img.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = 64;
            canvas.height = 64;
            const ctx = canvas.getContext('2d');
            if (!ctx || !img.naturalWidth) {
              reject(new Error('تعذر قراءة صورة السكن.'));
              return;
            }
            const u = img.naturalWidth / 64;
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(img, 8 * u, 8 * u, 8 * u, 8 * u, 0, 0, 64, 64);
            ctx.drawImage(img, 40 * u, 8 * u, 8 * u, 8 * u, 0, 0, 64, 64);
            resolve(canvas.toDataURL('image/png'));
          };
          img.onerror = () => reject(new Error('ملف الصورة غير صالح.'));
          img.src = reader.result as string;
        };
        reader.onerror = () => reject(new Error('تعذر قراءة الملف.'));
        reader.readAsDataURL(file);
      });

      const { data, error: rpcErr } = await supabase.rpc('update_my_skin_url', {
        p_skin_url: dataUrl,
      });
      if (rpcErr) throw rpcErr;
      if (data && !data.success) throw new Error('حجم الصورة كبير جداً.');

      await onRefreshProfile();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'تعذر رفع السكن.');
    } finally {
      setUploadingSkin(false);
      if (skinInputRef.current) skinInputRef.current.value = '';
    }
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/80 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 16 }}
            className="glass-obsidian relative z-10 max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-3xl border border-red-500/30 p-4 shadow-2xl sm:p-6"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <div className="relative flex h-13 w-13 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-red-500/50 bg-zinc-900 sm:h-14 sm:w-14">
                  {profile.mc_username ? (
                    <MinecraftHead
                      username={profile.mc_username}
                      skinUrl={profile.mc_skin_url}
                      size={128}
                      className="h-full w-full"
                    />
                  ) : (
                    <User className="h-7 w-7 text-red-400" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="truncate text-base font-black text-white sm:text-lg">
                      {profile.mc_username || profile.username}
                    </h3>
                    {profile.mc_username ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                        <ShieldCheck className="h-3 w-3" />
                        مربوط
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-full bg-zinc-800 px-2.5 py-0.5 text-[11px] font-bold text-zinc-400">
                        غير مربوط
                      </span>
                    )}
                  </div>
                  <p className="truncate text-xs text-zinc-400">
                    @{profile.username} • {profile.email || profile.discord_username || 'BlackCore'}
                  </p>
                </div>
              </div>

              <button
                onClick={onClose}
                className="rounded-xl p-2 text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Stats Bar — Only shown after linking Minecraft account */}
            {profile.mc_username && (
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-white/8 bg-black/40 p-3.5">
                  <span className="text-[11px] font-bold text-zinc-400">الرتبة الحالية</span>
                  <p
                    className={`mt-1 text-base font-black ${
                      profile.vip_owned || profile.rank === 'VIP'
                        ? 'text-amber-400'
                        : 'text-red-400'
                    }`}
                  >
                    {profile.vip_owned ? 'VIP' : profile.rank}
                  </p>
                </div>
                <div className="rounded-2xl border border-white/8 bg-black/40 p-3.5">
                  <span className="text-[11px] font-bold text-zinc-400">الأرواح</span>
                  <div className="mt-1 flex items-center gap-1.5">
                    <Heart className="h-4 w-4 fill-red-500 text-red-500" />
                    <span className="font-mono-code text-base font-black text-white">
                      {profile.lives} / 5
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Minecraft Linking Section */}
            <div className="mt-4 rounded-2xl border border-red-500/25 bg-red-950/15 p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Link2 className="h-4 w-4 text-red-400" />
                  <h4 className="text-sm font-black text-white">ربط حساب ماينكرافت</h4>
                </div>
                <button
                  onClick={handleRefresh}
                  disabled={refreshing}
                  className="flex items-center gap-1 rounded-lg bg-white/5 px-2.5 py-1 text-[11px] font-bold text-zinc-300 hover:bg-white/10 cursor-pointer"
                >
                  <RefreshCw className={`h-3 w-3 ${refreshing ? 'animate-spin' : ''}`} />
                  <span>تحديث</span>
                </button>
              </div>

              {profile.mc_username ? (
                <div className="mt-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-950/25 p-3">
                    <div>
                      <span className="block text-[11px] text-emerald-300">الحساب المربوط حالياً:</span>
                      <span className="font-mono-code text-sm font-black text-white">
                        {profile.mc_username}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        ref={skinInputRef}
                        type="file"
                        accept="image/png"
                        onChange={handleSkinFileChange}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => skinInputRef.current?.click()}
                        disabled={uploadingSkin}
                        className="flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-950/40 px-3 py-1.5 text-xs font-bold text-red-200 hover:bg-red-600 hover:text-white cursor-pointer"
                      >
                        {uploadingSkin ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Upload className="h-3.5 w-3.5" />
                        )}
                        <span>رفع سكنك (SKlauncher)</span>
                      </button>
                      <button
                        onClick={handleGenerateCode}
                        disabled={generating}
                        className="rounded-lg border border-white/15 bg-black/40 px-3 py-1.5 text-xs font-bold text-zinc-200 hover:bg-white/10 cursor-pointer"
                      >
                        تغيير الحساب
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="mt-2 text-xs leading-relaxed text-zinc-300">
                  اربط حسابك في السيرفر لتظهر صورة رأس سكنك والأرواح وتستلم الباقات والرتب مباشرة
                  داخل اللعبة.
                </p>
              )}

              {linkCode && (
                <div className="mt-3 rounded-xl border border-amber-500/35 bg-black/60 p-3.5">
                  <div className="flex items-center justify-between text-xs text-zinc-400">
                    <span>ادخل السيرفر واكتب الأمر ده في الشات:</span>
                    {secondsLeft > 0 && (
                      <span className="font-mono-code font-bold text-amber-400">
                        {formatTimer(secondsLeft)}
                      </span>
                    )}
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-zinc-900 px-3 py-2">
                    <code className="font-mono-code text-sm font-black text-emerald-400">
                      /link {linkCode}
                    </code>
                    <button
                      onClick={handleCopyCommand}
                      className="flex items-center gap-1 rounded-md bg-white/10 px-2.5 py-1 text-xs font-bold text-white hover:bg-white/20 cursor-pointer"
                    >
                      {copiedCmd ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                          <span>تم النسخ</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>نسخ</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

              {error && <p className="mt-2 text-xs font-bold text-red-400">{error}</p>}

              {!linkCode && (
                <button
                  onClick={handleGenerateCode}
                  disabled={generating}
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-red-600 to-rose-700 py-2.5 text-xs font-black text-white shadow hover:brightness-110 cursor-pointer"
                >
                  {generating ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Link2 className="h-4 w-4" />
                  )}
                  <span>إنشاء كود ربط ماينكرافت</span>
                </button>
              )}
            </div>

            {/* Connected Accounts: Discord & Google */}
            <div className="mt-4 rounded-2xl border border-white/10 bg-black/40 p-4">
              <h4 className="mb-3 text-xs font-black text-zinc-300">ربط الحسابات الخارجية</h4>
              <div className="space-y-2.5">
                {/* Discord Row */}
                <div className="flex items-center justify-between gap-2 rounded-xl border border-white/8 bg-zinc-900/70 px-3.5 py-2.5">
                  <div className="min-w-0">
                    <span className="block text-xs font-extrabold text-indigo-300">Discord</span>
                    <span className="block truncate text-[11px] text-zinc-400">
                      {isDiscordLinked
                        ? `مربوط: ${profile.discord_username || 'حساب ديسكورد'}`
                        : 'غير مربوط بحساب ديسكورد'}
                    </span>
                  </div>
                  {isDiscordLinked ? (
                    <span className="shrink-0 rounded-lg bg-emerald-500/20 px-2.5 py-1 text-[11px] font-bold text-emerald-300">
                      ✓ مربوط
                    </span>
                  ) : (
                    <button
                      onClick={() => handleLinkIdentity('discord')}
                      disabled={linkingProvider === 'discord'}
                      className="shrink-0 rounded-lg bg-indigo-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-indigo-500 cursor-pointer"
                    >
                      {linkingProvider === 'discord' ? 'جاري الربط...' : 'ربط Discord'}
                    </button>
                  )}
                </div>

                {/* Google Row */}
                <div className="flex items-center justify-between gap-2 rounded-xl border border-white/8 bg-zinc-900/70 px-3.5 py-2.5">
                  <div className="min-w-0">
                    <span className="block text-xs font-extrabold text-zinc-200">Google</span>
                    <span className="block truncate text-[11px] text-zinc-400">
                      {isGoogleLinked ? 'مربوط بحساب Google' : 'غير مربوط بحساب Google'}
                    </span>
                  </div>
                  {isGoogleLinked ? (
                    <span className="shrink-0 rounded-lg bg-emerald-500/20 px-2.5 py-1 text-[11px] font-bold text-emerald-300">
                      ✓ مربوط
                    </span>
                  ) : (
                    <button
                      onClick={() => handleLinkIdentity('google')}
                      disabled={linkingProvider === 'google'}
                      className="shrink-0 rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-white/20 cursor-pointer"
                    >
                      {linkingProvider === 'google' ? 'جاري الربط...' : 'ربط Google'}
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Settings: Change Password */}
            <div className="mt-4 rounded-2xl border border-white/10 bg-black/40 p-4">
              <button
                type="button"
                onClick={() => setShowPasswordBox((v) => !v)}
                className="flex w-full items-center justify-between text-xs font-black text-zinc-200 cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Settings className="h-4 w-4 text-red-400" />
                  إعدادات الحساب (تغيير كلمة المرور)
                </span>
                <span className="text-[11px] text-zinc-400">
                  {showPasswordBox ? 'إخفاء' : 'فتح'}
                </span>
              </button>

              {showPasswordBox && (
                <form onSubmit={handleChangePassword} className="mt-3 space-y-2.5 border-t border-white/8 pt-3">
                  <div className="relative">
                    <Lock className="pointer-events-none absolute top-3 right-3 h-4 w-4 text-zinc-500" />
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="كلمة المرور الجديدة"
                      className="w-full rounded-xl border border-white/10 bg-zinc-950 py-2.5 pr-9 pl-3 text-xs text-white placeholder:text-zinc-600 focus:border-red-500 focus:outline-none"
                    />
                  </div>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute top-3 right-3 h-4 w-4 text-zinc-500" />
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="تأكيد كلمة المرور الجديدة"
                      className="w-full rounded-xl border border-white/10 bg-zinc-950 py-2.5 pr-9 pl-3 text-xs text-white placeholder:text-zinc-600 focus:border-red-500 focus:outline-none"
                    />
                  </div>
                  {passMessage && (
                    <p
                      className={`text-[11px] font-bold ${
                        passMessage.type === 'ok' ? 'text-emerald-400' : 'text-red-400'
                      }`}
                    >
                      {passMessage.text}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={savingPass}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-red-600/80 py-2 text-xs font-bold text-white hover:bg-red-600 cursor-pointer"
                  >
                    {savingPass && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <span>حفظ كلمة المرور الجديدة</span>
                  </button>
                </form>
              )}
            </div>

            {/* Store Status / Quick Link */}
            <a
              href="#shop"
              onClick={onClose}
              className="mt-4 flex items-center justify-between rounded-2xl border border-amber-500/20 bg-black/40 p-3.5 transition hover:border-amber-500/45"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
                  <ShoppingBag className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="text-xs font-black text-white">
                    {profile.vip_owned
                      ? 'تم تفعيل رتبة VIP ✔'
                      : 'المتجر مفتوح الآن — رتبة VIP'}
                  </h4>
                  <p className="text-[11px] text-zinc-400">
                    {profile.vip_owned
                      ? 'تمتلك رتبة VIP الدائمة ومميزاتها داخل السيرفر والديسكورد'
                      : 'احصل على تاج [VIP] و 3 منازل فورياً على حسابك المربوط'}
                  </p>
                </div>
              </div>
            </a>

            {/* Sign Out */}
            <button
              onClick={onSignOut}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-red-500/30 bg-red-950/20 py-2.5 text-xs font-extrabold text-red-300 transition-colors hover:bg-red-600 hover:text-white cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span>تسجيل الخروج</span>
            </button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
