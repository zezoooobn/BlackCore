import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Turnstile } from '@marsidev/react-turnstile';
import {
  X,
  Mail,
  Lock,
  User,
  ShieldCheck,
  Loader2,
  AlertTriangle,
  ArrowRight,
} from 'lucide-react';
import {
  acceptTermsRpc,
  supabase,
  isSupabaseConfigured,
  turnstileSiteKey,
} from '../lib/supabase';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  onOpenTerms?: () => void;
  initialError?: string | null;
}

type AuthMode = 'login' | 'signup' | 'verify_otp';

export function AuthModal({
  open,
  onClose,
  onSuccess,
  onOpenTerms,
  initialError,
}: AuthModalProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [identifier, setIdentifier] = useState(''); // Username or Email for login
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [captchaToken, setCaptchaToken] = useState<string | undefined>(undefined);
  const [turnstileKey, setTurnstileKey] = useState(0);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (open) {
      setMode('login');
      setOtpDigits(['', '', '', '', '', '']);
      setError(initialError ?? null);
      setInfo(null);
      setCaptchaToken(undefined);
      setTurnstileKey((k) => k + 1);
      setTermsAccepted(false);
    }
  }, [open, initialError]);

  useEffect(() => {
    if (mode === 'verify_otp') {
      setTimeout(() => otpRefs.current[0]?.focus(), 80);
    }
  }, [mode]);

  const resetMessages = () => {
    setError(null);
    setInfo(null);
  };

  const handleOtpChange = (index: number, value: string) => {
    const cleaned = value.replace(/\D/g, '');
    if (!cleaned) {
      const next = [...otpDigits];
      next[index] = '';
      setOtpDigits(next);
      return;
    }

    if (cleaned.length > 1) {
      const next = [...otpDigits];
      for (let i = 0; i < 6 - index && i < cleaned.length; i++) {
        next[index + i] = cleaned[i];
      }
      setOtpDigits(next);
      const focusIndex = Math.min(index + cleaned.length, 5);
      otpRefs.current[focusIndex]?.focus();
      return;
    }

    const next = [...otpDigits];
    next[index] = cleaned;
    setOtpDigits(next);
    if (index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (otpDigits[index]) {
        const next = [...otpDigits];
        next[index] = '';
        setOtpDigits(next);
      } else if (index > 0) {
        const next = [...otpDigits];
        next[index - 1] = '';
        setOtpDigits(next);
        otpRefs.current[index - 1]?.focus();
      }
      e.preventDefault();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      otpRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    const next = ['', '', '', '', '', ''];
    for (let i = 0; i < pasted.length; i++) {
      next[i] = pasted[i];
    }
    setOtpDigits(next);
    otpRefs.current[Math.min(pasted.length, 5)]?.focus();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();

    if (!supabase || !isSupabaseConfigured) {
      setError('خدمة الحسابات غير متاحة حالياً، حاول مرة أخرى لاحقاً.');
      return;
    }

    if (turnstileSiteKey && !captchaToken && mode !== 'verify_otp') {
      setError('يرجى إتمام التحقق الأمني (Cloudflare Captcha) أولاً.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'signup') {
        if (!termsAccepted) {
          setError('يجب الموافقة على الشروط والأحكام أولاً قبل إنشاء الحساب.');
          setLoading(false);
          return;
        }
        const cleanUser = username.trim();
        if (!/^[a-zA-Z0-9_\u0600-\u06FF ]{3,24}$/.test(cleanUser)) {
          setError('اسم المستخدم يجب أن يكون بين 3 و 24 حرفاً بدون رموز غير صالحة.');
          setLoading(false);
          return;
        }
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            captchaToken,
            data: { username: cleanUser },
          },
        });

        if (signUpError) throw signUpError;

        if (data.session) {
          await acceptTermsRpc();
          onSuccess();
          onClose();
        } else {
          setOtpDigits(['', '', '', '', '', '']);
          setMode('verify_otp');
          setInfo('تم إرسال كود التأكيد إلى بريدك الإلكتروني. أدخل الـ 6 أرقام لتفعيل حسابك.');
        }
      } else if (mode === 'verify_otp') {
        const token = otpDigits.join('');
        if (token.length < 6) {
          setError('يرجى إدخال الكود المكوّن من 6 أرقام كاملاً.');
          setLoading(false);
          return;
        }
        const { error: otpError } = await supabase.auth.verifyOtp({
          email: email.trim(),
          token,
          type: 'signup',
        });
        if (otpError) throw otpError;

        if (termsAccepted) {
          await acceptTermsRpc();
        }
        onSuccess();
        onClose();
      } else {
        // Login with Email OR Username
        let loginEmail = identifier.trim();
        if (!loginEmail.includes('@')) {
          const { data: resolvedEmail, error: resolveError } = await supabase.rpc(
            'resolve_login_email',
            { p_username: loginEmail }
          );
          if (resolveError || !resolvedEmail) {
            throw new Error('Invalid login credentials');
          }
          loginEmail = resolvedEmail as string;
        }

        const { error: loginError } = await supabase.auth.signInWithPassword({
          email: loginEmail,
          password,
          options: { captchaToken },
        });
        if (loginError) throw loginError;

        onSuccess();
        onClose();
      }
    } catch (err: unknown) {
      const rawMessage = err instanceof Error ? err.message : 'حدث خطأ غير متوقع، حاول مرة أخرى.';
      if (rawMessage.toLowerCase().includes('email not confirmed')) {
        setError('يرجى تأكيد بريدك الإلكتروني أولاً عبر الكود المرسل إليك.');
        if (!email && identifier.includes('@')) setEmail(identifier.trim());
        setOtpDigits(['', '', '', '', '', '']);
        setMode('verify_otp');
      } else if (rawMessage.toLowerCase().includes('invalid login credentials')) {
        setError('اسم المستخدم / البريد الإلكتروني أو كلمة المرور غير صحيحة.');
      } else {
        setError(rawMessage);
      }
      setCaptchaToken(undefined);
      setTurnstileKey((k) => k + 1);
    } finally {
      setLoading(false);
    }
  };

  const handleOAuthLogin = async (provider: 'discord' | 'google') => {
    resetMessages();
    if (!supabase || !isSupabaseConfigured) {
      setError('لم يتم ربط مفاتيح Supabase في ملف .env بعد.');
      return;
    }
    setLoading(true);
    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: window.location.origin,
      },
    });
    if (oauthError) {
      setError(
        oauthError.message.includes('not enabled')
          ? `يرجى تفعيل ${provider === 'google' ? 'Google' : 'Discord'} من لوحة تحكم Supabase أولاً.`
          : oauthError.message
      );
      setLoading(false);
    }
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
            className="glass-obsidian relative z-10 max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-red-500/30 p-4 shadow-2xl shadow-red-950/40 sm:p-6"
          >
            {/* Header */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-600/20 text-red-400">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-white sm:text-lg">
                    {mode === 'login'
                      ? 'تسجيل الدخول'
                      : mode === 'signup'
                        ? 'إنشاء حساب جديد'
                        : 'تأكيد البريد الإلكتروني'}
                  </h3>
                  <p className="text-[11px] text-zinc-400 sm:text-xs">
                    حسابك في BlackCore محمي بالكامل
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

            {!isSupabaseConfigured && (
              <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-amber-500/40 bg-amber-950/30 p-3.5 text-xs text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <span>خدمة تسجيل الدخول والربط قيد التجهيز حالياً.</span>
              </div>
            )}

            {/* Mode Switch Tabs */}
            {mode !== 'verify_otp' && (
              <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-black/50 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    resetMessages();
                  }}
                  className={`rounded-xl py-2 text-xs font-extrabold transition-all cursor-pointer ${
                    mode === 'login'
                      ? 'bg-red-600 text-white shadow'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  تسجيل الدخول
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    resetMessages();
                  }}
                  className={`rounded-xl py-2 text-xs font-extrabold transition-all cursor-pointer ${
                    mode === 'signup'
                      ? 'bg-red-600 text-white shadow'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  حساب جديد
                </button>
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSubmit} className="mt-4 space-y-3">
              {mode === 'login' && (
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-zinc-300">
                    البريد الإلكتروني أو اسم المستخدم
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute top-3.5 right-3.5 h-4 w-4 text-zinc-500" />
                    <input
                      type="text"
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="Steve_EG أو email@example.com"
                      className="w-full rounded-xl border border-white/10 bg-black/50 py-3 pr-10 pl-4 text-sm text-white placeholder:text-zinc-600 focus:border-red-500 focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {mode === 'signup' && (
                <>
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-zinc-300">
                      اسم المستخدم (Username)
                    </label>
                    <div className="relative">
                      <User className="pointer-events-none absolute top-3.5 right-3.5 h-4 w-4 text-zinc-500" />
                      <input
                        type="text"
                        required
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="Steve_EG"
                        className="w-full rounded-xl border border-white/10 bg-black/50 py-3 pr-10 pl-4 text-sm text-white placeholder:text-zinc-600 focus:border-red-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-zinc-300">
                      البريد الإلكتروني
                    </label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute top-3.5 right-3.5 h-4 w-4 text-zinc-500" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="player@example.com"
                        className="w-full rounded-xl border border-white/10 bg-black/50 py-3 pr-10 pl-4 text-sm text-white placeholder:text-zinc-600 focus:border-red-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </>
              )}

              {mode !== 'verify_otp' ? (
                <>
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-zinc-300">
                      كلمة المرور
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

                  {/* Terms & Conditions Consent (Signup only, manual checkbox) */}
                  {mode === 'signup' && (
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
                          (مطلوب لإنشاء الحساب)
                        </span>
                      </label>
                    </div>
                  )}

                  {/* Cloudflare Turnstile Captcha */}
                  <div className="pt-1">
                    {turnstileSiteKey && (
                      <div className="flex justify-center overflow-hidden rounded-xl bg-black/30 p-1.5">
                        <Turnstile
                          key={turnstileKey}
                          siteKey={turnstileSiteKey}
                          onSuccess={(token) => setCaptchaToken(token)}
                          onExpire={() => setCaptchaToken(undefined)}
                          onError={() => {
                            setCaptchaToken(undefined);
                            setError(
                              'فشل تحميل التحقق الأمني (Cloudflare Turnstile). تأكد من إضافة الدومين الحالي في إعدادات Turnstile.'
                            );
                          }}
                          options={{ theme: 'dark' }}
                        />
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="space-y-3 py-2">
                  <div className="text-center">
                    <p className="text-xs font-bold text-zinc-300">
                      أدخل كود التحقق (6 أرقام) المرسل إلى:
                    </p>
                    <p className="font-mono-code mt-1 text-xs font-bold text-red-400">{email}</p>
                    <p className="mt-1.5 text-[11px] text-zinc-500">
                      (أو اضغط على رابط التفعيل في الرسالة إذا وصلك رابط بدلاً من الكود)
                    </p>
                  </div>

                  {/* 6-Box OTP Code Input (always LTR, fits mobile 360px+) */}
                  <div dir="ltr" className="flex items-center justify-center gap-1.5 sm:gap-2.5">
                    {otpDigits.map((digit, index) => (
                      <input
                        key={index}
                        ref={(el) => {
                          otpRefs.current[index] = el;
                        }}
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={digit}
                        onChange={(e) => handleOtpChange(index, e.target.value)}
                        onKeyDown={(e) => handleOtpKeyDown(index, e)}
                        onPaste={handleOtpPaste}
                        className="font-mono-code h-12 w-10 rounded-xl border border-white/15 bg-black/70 text-center text-lg font-black text-white shadow-inner transition-all focus:border-red-500 focus:bg-red-950/20 focus:ring-2 focus:ring-red-500/30 focus:outline-none sm:h-14 sm:w-12 sm:text-xl"
                        aria-label={`Digit ${index + 1}`}
                      />
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      resetMessages();
                    }}
                    className="mx-auto flex items-center gap-1.5 text-xs font-bold text-zinc-400 hover:text-white cursor-pointer"
                  >
                    <ArrowRight className="h-3.5 w-3.5" />
                    <span>الرجوع لتسجيل الدخول</span>
                  </button>
                </div>
              )}

              {error && (
                <div className="rounded-xl border border-red-500/40 bg-red-950/40 p-3 text-xs font-bold text-red-300">
                  {error}
                </div>
              )}

              {info && (
                <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/40 p-3 text-xs font-bold text-emerald-300">
                  {info}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-red-600 to-rose-700 py-3.5 text-sm font-black text-white shadow-lg shadow-red-600/25 transition-all hover:brightness-110 disabled:opacity-60 cursor-pointer"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>
                  {mode === 'login'
                    ? 'دخول'
                    : mode === 'signup'
                      ? 'إنشاء الحساب وإرسال الكود'
                      : 'تأكيد الكود'}
                </span>
              </button>
            </form>

            {/* Google & Discord OAuth (Shown in both Login and Signup) */}
            {mode !== 'verify_otp' && (
              <>
                <div className="my-3.5 flex items-center gap-3 text-xs text-zinc-500">
                  <div className="h-px flex-1 bg-white/10" />
                  <span>أو</span>
                  <div className="h-px flex-1 bg-white/10" />
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => handleOAuthLogin('google')}
                    disabled={loading}
                    className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 py-3 text-xs font-extrabold text-white transition-all hover:bg-white/12 cursor-pointer"
                  >
                    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24">
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                      />
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                    </svg>
                    <span>
                      {mode === 'signup' ? 'إنشاء بحساب Google' : 'دخول بحساب Google'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleOAuthLogin('discord')}
                    disabled={loading}
                    className="flex items-center justify-center gap-2 rounded-xl border border-indigo-500/40 bg-indigo-600/20 py-3 text-xs font-extrabold text-indigo-200 transition-all hover:bg-indigo-600/35 cursor-pointer"
                  >
                    <span>المتابعة بـ Discord</span>
                  </button>
                </div>
              </>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
