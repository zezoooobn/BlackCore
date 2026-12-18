import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { User, Lock, CheckCircle2, Loader2, Mail, X } from 'lucide-react';
import { acceptTermsRpc, supabase, type UserProfile } from '../lib/supabase';

interface CompleteSetupModalProps {
  open: boolean;
  profile: UserProfile | null;
  onCompleted: () => Promise<void>;
  onCancel: () => Promise<void> | void;
  onOpenTerms?: () => void;
}

export function CompleteSetupModal({
  open,
  profile,
  onCompleted,
  onCancel,
  onOpenTerms,
}: CompleteSetupModalProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!profile) return null;

  const handleCancel = async () => {
    if (loading || cancelling) return;
    setCancelling(true);
    try {
      await onCancel();
    } finally {
      setCancelling(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setError(null);

    if (username.trim().length < 3) {
      setError('اسم المستخدم يجب أن يكون 3 أحرف على الأقل.');
      return;
    }
    if (password.length < 6) {
      setError('كلمة المرور يجب أن تكون 6 أحرف على الأقل.');
      return;
    }
    if (!termsAccepted) {
      setError('يجب الموافقة على الشروط والأحكام أولاً لإكمال إنشاء الحساب.');
      return;
    }

    setLoading(true);
    try {
      const { error: passError } = await supabase.auth.updateUser({
        password,
      });
      if (
        passError &&
        !passError.message.toLowerCase().includes('different from the old password')
      ) {
        throw passError;
      }

      const { data, error: rpcError } = await supabase.rpc('complete_oauth_profile', {
        p_username: username.trim(),
      });
      if (rpcError) throw rpcError;

      if (data && !data.success) {
        if (data.error === 'USERNAME_TAKEN') {
          setError('اسم المستخدم مستخدم بالفعل، اختر اسماً آخر.');
        } else {
          setError('اسم المستخدم غير صالح.');
        }
        setLoading(false);
        return;
      }

      await acceptTermsRpc();
      await onCompleted();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'حدث خطأ أثناء حفظ البيانات.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleCancel}
            className="absolute inset-0 bg-black/85 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 16 }}
            className="glass-obsidian relative z-10 max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-red-500/35 p-5 shadow-2xl sm:p-6"
          >
            <button
              type="button"
              onClick={handleCancel}
              disabled={loading || cancelling}
              aria-label="إلغاء وإغلاق"
              className="absolute top-4 left-4 rounded-xl border border-white/10 bg-white/5 p-1.5 text-zinc-400 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-50 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-400">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-lg font-black text-white">أكمل إنشاء حسابك</h3>
                <p className="text-xs text-zinc-400">
                  تم ربط إيميل Google بنجاح بدون كود تأكيد
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-zinc-400">
                  البريد الإلكتروني (من Google)
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute top-3.5 right-3.5 h-4 w-4 text-emerald-400" />
                  <input
                    type="email"
                    disabled
                    value={profile.email || ''}
                    className="w-full rounded-xl border border-emerald-500/25 bg-emerald-950/15 py-3 pr-10 pl-4 text-sm text-zinc-300 opacity-90"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-zinc-300">
                  اختر اسم المستخدم (Username)
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute top-3.5 right-3.5 h-4 w-4 text-zinc-500" />
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="BlackCorePlayer"
                    className="w-full rounded-xl border border-white/10 bg-black/50 py-3 pr-10 pl-4 text-sm text-white placeholder:text-zinc-600 focus:border-red-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-zinc-300">
                  اختر كلمة المرور
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-3.5 right-3.5 h-4 w-4 text-zinc-500" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-white/10 bg-black/50 py-3 pr-10 pl-4 text-sm text-white placeholder:text-zinc-600 focus:border-red-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-black/40 p-3">
                <label className="flex cursor-pointer items-start gap-2 text-xs font-bold text-zinc-200 select-none">
                  <input
                    type="checkbox"
                    checked={termsAccepted}
                    onChange={(e) => setTermsAccepted(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-white/20 bg-black/60 accent-red-600 cursor-pointer"
                  />
                  <span>
                    أوافق على{' '}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        onOpenTerms?.();
                      }}
                      className="text-red-400 underline hover:text-red-300 cursor-pointer"
                    >
                      الشروط والأحكام
                    </button>{' '}
                    (مطلوب لإكمال الحساب)
                  </span>
                </label>
              </div>

              {error && (
                <div className="rounded-xl border border-red-500/40 bg-red-950/40 p-3 text-xs font-bold text-red-300">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading || cancelling}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-red-600 to-rose-700 py-3.5 text-sm font-black text-white shadow-lg shadow-red-600/25 transition-all hover:brightness-110 disabled:opacity-60 cursor-pointer"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>حفظ والدخول للحساب</span>
              </button>

              <button
                type="button"
                onClick={handleCancel}
                disabled={loading || cancelling}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 py-2.5 text-xs font-bold text-zinc-400 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-50 cursor-pointer"
              >
                {cancelling && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>إلغاء إنشاء الحساب</span>
              </button>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
