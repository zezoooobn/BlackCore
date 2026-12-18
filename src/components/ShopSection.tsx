import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Crown,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  ShoppingBag,
  CreditCard,
  Smartphone,
  Wallet,
  Globe,
  FileCheck2,
  Link2,
  AlertCircle,
  Loader2,
  X,
  Copy,
  Check,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import { PAYMENT_METHODS_INFO, STORE_PRODUCTS } from '../data/serverData';
import {
  acceptTermsRpc,
  createPaymentSession,
  verifyPaymentOrder,
  type PaymentMethod,
  type UserProfile,
} from '../lib/supabase';

interface ShopSectionProps {
  profile: UserProfile | null;
  onOpenAuth: () => void;
  onOpenProfile: () => void;
  onOpenTerms: () => void;
  onProfileRefresh: () => Promise<void> | void;
  onPaymentConfirmed: () => void;
}

const METHOD_ICONS: Record<PaymentMethod, typeof CreditCard> = {
  google_pay: Smartphone,
  card: CreditCard,
  fawry: ShoppingBag,
  wallet: Wallet,
  paypal: Globe,
};

function mapGatewayError(code: string): string {
  switch (code) {
    case 'UNAUTHORIZED':
      return 'يجب تسجيل الدخول أولاً لإتمام الشراء.';
    case 'MC_NOT_LINKED':
      return 'يجب ربط حساب ماينكرافت أولاً من ملفك الشخصي حتى تصلك الرتبة تلقائياً.';
    case 'TERMS_NOT_ACCEPTED':
      return 'يجب الموافقة وتأكيد الشروط والأحكام قبل الدفع.';
    case 'ALREADY_OWNED':
      return 'أنت تمتلك رتبة VIP بالفعل على هذا الحساب!';
    case 'WALLET_PHONE_REQUIRED':
      return 'أدخل رقم المحفظة الإلكترونية الصحيح (مثال: 010xxxxxxxx).';
    case 'GATEWAY_NOT_CONFIGURED':
      return 'بوابة الدفع هذه قيد التفعيل من الإدارة (بيانات التاجر غير مضافة بعد).';
    default:
      return `تعذر إنشاء عملية الدفع (${code}). تأكد من الاتصال وحاول مرة أخرى.`;
  }
}

export default function ShopSection({
  profile,
  onOpenAuth,
  onOpenProfile,
  onOpenTerms,
  onProfileRefresh,
  onPaymentConfirmed,
}: ShopSectionProps) {
  const vip = STORE_PRODUCTS.vip_rank;

  const [acceptingTerms, setAcceptingTerms] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>('google_pay');
  const [walletPhone, setWalletPhone] = useState('');
  const [creatingOrder, setCreatingOrder] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  // Active pending order state
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [fawryRef, setFawryRef] = useState<string | null>(null);
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);

  const isLoggedIn = Boolean(profile);
  const isMcLinked = Boolean(profile?.mc_username);
  const isVipOwned = Boolean(profile?.vip_owned);
  const termsAccepted = Boolean(profile?.terms_accepted);

  const handleToggleAcceptTerms = async () => {
    if (!profile) {
      onOpenAuth();
      return;
    }
    if (termsAccepted) return;

    setAcceptingTerms(true);
    setCheckoutError(null);
    const res = await acceptTermsRpc();
    setAcceptingTerms(false);

    if (!res.ok) {
      setCheckoutError(res.error || 'تعذر حفظ الموافقة على الشروط والأحكام.');
      return;
    }
    await onProfileRefresh();
  };

  const handleStartCheckout = async () => {
    if (!profile) {
      onOpenAuth();
      return;
    }
    if (!profile.mc_username) {
      onOpenProfile();
      return;
    }
    if (profile.vip_owned) return;

    if (!profile.terms_accepted) {
      await handleToggleAcceptTerms();
    }

    setCheckoutError(null);
    setActiveOrderId(null);
    setFawryRef(null);
    setCheckoutUrl(null);
    setCheckoutOpen(true);
  };

  const handleCreateOrder = async () => {
    setCheckoutError(null);

    if (selectedMethod === 'wallet') {
      const cleaned = walletPhone.replace(/\s+/g, '');
      if (!/^(\+?20)?01[0-25]\d{8}$/.test(cleaned)) {
        setCheckoutError('أدخل رقم محفظة مصرية صحيح مكون من 11 رقم (مثال: 01012345678).');
        return;
      }
    }

    setCreatingOrder(true);
    const res = await createPaymentSession({
      productId: 'vip_rank',
      paymentMethod: selectedMethod,
      walletPhone: selectedMethod === 'wallet' ? walletPhone.trim() : undefined,
    });
    setCreatingOrder(false);

    if (res.error) {
      setCheckoutError(mapGatewayError(res.error));
      return;
    }

    if (res.orderId) {
      setActiveOrderId(res.orderId);
    }

    if (res.fawryReference) {
      setFawryRef(res.fawryReference);
      return;
    }

    if (res.checkoutUrl) {
      setCheckoutUrl(res.checkoutUrl);
      if (selectedMethod === 'paypal') {
        window.location.href = res.checkoutUrl;
      } else {
        window.open(res.checkoutUrl, '_blank', 'noopener,noreferrer');
      }
    } else {
      setCheckoutError('لم يتم استلام رابط الدفع من البوابة، حاول مجدداً.');
    }
  };

  const handleVerifyNow = async () => {
    if (!activeOrderId) return;
    setVerifying(true);
    setCheckoutError(null);
    const res = await verifyPaymentOrder(activeOrderId);
    setVerifying(false);

    if (res.verified && res.status === 'paid') {
      setCheckoutOpen(false);
      await onProfileRefresh();
      onPaymentConfirmed();
      return;
    }

    if (res.error) {
      setCheckoutError(mapGatewayError(res.error));
    } else {
      setCheckoutError('لم يتم تأكيد الدفع بعد من البوابة. إذا دفعت للتو انتظر لحظات واضغط تحقق مرة أخرى.');
    }
  };

  const handleCopyFawry = async () => {
    if (!fawryRef) return;
    try {
      await navigator.clipboard.writeText(fawryRef);
      setCopiedRef(true);
      setTimeout(() => setCopiedRef(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <section id="shop" className="relative overflow-hidden py-24">
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-amber-950/10 to-transparent" />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Heading */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          className="text-center"
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-4 py-1.5 text-xs font-black text-amber-300">
            <ShoppingBag className="h-3.5 w-3.5" />
            <span>متجر BlackCore الرسمي — مفتوح الآن</span>
          </div>
          <h2 className="mt-4 text-3xl font-black text-white sm:text-5xl">
            متجر <span className="text-gradient-gold">الرتب والمميزات</span>
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-zinc-400 sm:text-base">
            ادعم السيرفر واحصل على مميزات VIP حصرية تصلك تلقائياً في ماينكرافت والديسكورد فور تأكيد الدفع
          </p>
        </motion.div>

        {/* VIP Rank Showcase Card */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          className="mx-auto mt-12 max-w-4xl"
        >
          <div className="glass-obsidian relative overflow-hidden rounded-3xl border border-amber-500/30 p-6 shadow-2xl shadow-amber-950/20 sm:p-10">
            <div className="pointer-events-none absolute -top-24 -left-24 h-64 w-64 rounded-full bg-amber-500/10 blur-3xl" />

            <div className="relative grid gap-8 lg:grid-cols-12 lg:items-center">
              {/* Left Info & Perks */}
              <div className="lg:col-span-7">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-amber-500 to-yellow-400 px-3.5 py-1 text-xs font-black text-zinc-950 shadow-lg shadow-amber-500/20">
                    <Crown className="h-3.5 w-3.5" />
                    <span>{vip.badge}</span>
                  </span>
                  <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-bold text-zinc-300">
                    {vip.billingLabel}
                  </span>
                  {isVipOwned && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-xs font-black text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>تم الشراء ✔</span>
                    </span>
                  )}
                </div>

                <h3 className="mt-4 text-2xl font-black text-white sm:text-3xl">
                  {vip.name} <span className="text-amber-400">BlackCore</span>
                </h3>
                <p className="mt-2 text-sm text-zinc-400">{vip.subtitle}</p>

                <ul className="mt-6 space-y-3">
                  {vip.perks.map((perk) => (
                    <li key={perk} className="flex items-start gap-2.5 text-sm text-zinc-200">
                      <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                      <span>{perk}</span>
                    </li>
                  ))}
                </ul>

                {/* Terms & Conditions Confirmation Row */}
                <div className="mt-6 rounded-2xl border border-white/10 bg-black/40 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <label className="flex cursor-pointer items-center gap-2.5 text-xs font-bold text-zinc-200">
                      <input
                        type="checkbox"
                        checked={termsAccepted}
                        disabled={acceptingTerms || termsAccepted}
                        onChange={handleToggleAcceptTerms}
                        className="h-4 w-4 rounded border-white/20 bg-black/60 accent-amber-500"
                      />
                      <span>
                        {acceptingTerms
                          ? 'جاري تأكيد الموافقة...'
                          : termsAccepted
                          ? 'تمت الموافقة والتأكيد على الشروط والأحكام ✔'
                          : 'أوافق وأؤكد على الشروط والأحكام (بدون استرجاع للمال)'}
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={onOpenTerms}
                      className="inline-flex items-center gap-1.5 text-xs font-black text-amber-400 underline-offset-4 hover:underline"
                    >
                      <FileCheck2 className="h-3.5 w-3.5" />
                      <span>قراءة الشروط والأحكام</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Right Price & Action Box */}
              <div className="lg:col-span-5">
                <div className="rounded-2xl border border-amber-500/20 bg-black/50 p-6 text-center">
                  <p className="text-xs font-bold text-zinc-400">سعر الباقة الدائم</p>
                  <div className="mt-2 flex items-baseline justify-center gap-2">
                    <span className="font-mono-code text-4xl font-black text-white">
                      {vip.priceEgp}
                    </span>
                    <span className="text-sm font-black text-amber-400">جنيه مصري</span>
                  </div>
                  <p className="mt-1 font-mono-code text-xs font-bold text-zinc-400">
                    أو ${vip.priceUsd}.00 USD عبر PayPal
                  </p>

                  {isVipOwned ? (
                    <div className="mt-6 space-y-3">
                      <div className="flex flex-col items-center gap-2 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-4 text-emerald-300">
                        <CheckCircle2 className="h-8 w-8" />
                        <p className="text-sm font-black">أنت مشتري رتبة VIP بالفعل</p>
                        <p className="text-[11px] text-emerald-200/80">
                          الرتبة مفعلة على حسابك:{' '}
                          <span className="font-mono-code font-bold text-white">
                            {profile?.mc_username || profile?.username}
                          </span>
                        </p>
                      </div>
                    </div>
                  ) : !isLoggedIn ? (
                    <button
                      type="button"
                      onClick={onOpenAuth}
                      className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-red-600 to-rose-600 px-5 py-3.5 text-sm font-black text-white shadow-lg shadow-red-600/25 transition hover:brightness-110"
                    >
                      <span>سجّل الدخول للشراء</span>
                    </button>
                  ) : !isMcLinked ? (
                    <div className="mt-6 space-y-3">
                      <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-xs text-amber-200">
                        اربط حساب ماينكرافت الخاص بك أولاً حتى نستطيع تسليمك الرتبة داخل السيرفر.
                      </div>
                      <button
                        type="button"
                        onClick={onOpenProfile}
                        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-amber-500 to-yellow-500 px-5 py-3.5 text-sm font-black text-zinc-950 transition hover:brightness-110"
                      >
                        <Link2 className="h-4 w-4" />
                        <span>ربط حساب ماينكرافت الآن</span>
                      </button>
                    </div>
                  ) : (
                    <div className="mt-6 space-y-3">
                      <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-zinc-300">
                        التسليم لحساب:{' '}
                        <span className="font-mono-code font-black text-white">
                          {profile?.mc_username}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={handleStartCheckout}
                        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-amber-500 via-yellow-500 to-amber-400 px-5 py-3.5 text-sm font-black text-zinc-950 shadow-lg shadow-amber-500/25 transition hover:scale-[1.01] hover:brightness-110"
                      >
                        <Crown className="h-4 w-4" />
                        <span>اشترِ رتبة VIP الآن</span>
                      </button>

                      <div className="flex items-center justify-center gap-1.5 text-[11px] text-zinc-400">
                        <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                        <span>دفع آمن • تفعيل فوري بعد التحقق</span>
                      </div>
                    </div>
                  )}

                  {/* Supported Badges */}
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-1.5 border-t border-white/8 pt-4 text-[10px] font-bold text-zinc-400">
                    <span className="rounded-md bg-white/5 px-2 py-1">Google Pay</span>
                    <span className="rounded-md bg-white/5 px-2 py-1">Visa / Mastercard</span>
                    <span className="rounded-md bg-white/5 px-2 py-1">Fawry</span>
                    <span className="rounded-md bg-white/5 px-2 py-1">Vodafone Cash</span>
                    <span className="rounded-md bg-white/5 px-2 py-1">PayPal</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Checkout Modal */}
      <AnimatePresence>
        {checkoutOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
            onClick={() => !creatingOrder && setCheckoutOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 16 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-obsidian relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-white/10 p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
                    <CreditCard className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-lg font-black text-white">إتمام شراء رتبة VIP</h3>
                    <p className="text-xs text-zinc-400">
                      للحساب:{' '}
                      <span className="font-mono-code font-bold text-white">
                        {profile?.mc_username}
                      </span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setCheckoutOpen(false)}
                  className="rounded-xl border border-white/10 bg-white/5 p-2 text-zinc-400 hover:text-white"
                  aria-label="إغلاق"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Payment Methods Grid */}
              {!fawryRef && !checkoutUrl && (
                <div className="mt-5 space-y-3">
                  <p className="text-xs font-bold text-zinc-300">اختر وسيلة الدفع المناسبة:</p>
                  <div className="space-y-2.5">
                    {PAYMENT_METHODS_INFO.map((m) => {
                      const Icon = METHOD_ICONS[m.id];
                      const active = selectedMethod === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setSelectedMethod(m.id);
                            setCheckoutError(null);
                          }}
                          className={`flex w-full items-center justify-between rounded-2xl border p-3.5 text-right transition ${
                            active
                              ? 'border-amber-500/60 bg-amber-500/10'
                              : 'border-white/10 bg-black/40 hover:border-white/25'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <div
                              className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                                active
                                  ? 'bg-amber-500 text-zinc-950'
                                  : 'bg-white/5 text-zinc-300'
                              }`}
                            >
                              <Icon className="h-4 w-4" />
                            </div>
                            <div>
                              <p className="text-sm font-black text-white">{m.title}</p>
                              <p className="text-[11px] text-zinc-400">{m.subtitle}</p>
                            </div>
                          </div>
                          <span className="font-mono-code text-xs font-black text-amber-300">
                            {m.currencyLabel}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {selectedMethod === 'wallet' && (
                    <div className="mt-3">
                      <label className="mb-1.5 block text-xs font-bold text-zinc-300">
                        رقم المحفظة الإلكترونية (فودافون / أورنج / اتصالات كاش)
                      </label>
                      <input
                        type="tel"
                        dir="ltr"
                        placeholder="01012345678"
                        value={walletPhone}
                        onChange={(e) => setWalletPhone(e.target.value)}
                        className="w-full rounded-xl border border-white/15 bg-black/60 px-4 py-2.5 font-mono-code text-sm text-white outline-none focus:border-amber-500"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Fawry Reference Box */}
              {fawryRef && (
                <div className="mt-5 space-y-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-5 text-center">
                  <p className="text-xs font-bold text-amber-200">
                    توجه لأقرب ماكينة فوري وادفع باستخدام كود الخدمة التالي:
                  </p>
                  <div className="flex items-center justify-center gap-2 rounded-xl bg-black/60 px-4 py-3">
                    <span className="font-mono-code text-2xl font-black tracking-widest text-white">
                      {fawryRef}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyFawry}
                      className="rounded-lg bg-white/10 p-2 text-amber-300 hover:bg-white/20"
                    >
                      {copiedRef ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    </button>
                  </div>
                  <p className="text-[11px] text-zinc-300">
                    بعد الدفع على الماكينة، اضغط على زر التحقق بالأسفل لتفعيل الرتبة فوراً.
                  </p>
                </div>
              )}

              {/* Redirect / Iframe verification panel for Card, Google Pay, Wallet */}
              {checkoutUrl && !fawryRef && (
                <div className="mt-5 space-y-4 rounded-2xl border border-emerald-500/25 bg-emerald-500/10 p-5 text-center">
                  <p className="text-sm font-black text-white">بوابة الدفع جاهزة</p>
                  <p className="text-xs text-zinc-300">
                    إذا لم تفتح صفحة الدفع تلقائياً، افتحها من الزر بالأسفل وأكمل الدفع، ثم اضغط "التحقق من إتمام الدفع".
                  </p>
                  <a
                    href={checkoutUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-black text-zinc-950 hover:brightness-110"
                  >
                    <ExternalLink className="h-4 w-4" />
                    <span>فتح صفحة الدفع الآمنة</span>
                  </a>
                </div>
              )}

              {checkoutError && (
                <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-500/35 bg-red-500/10 p-3 text-xs font-bold text-red-300">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{checkoutError}</span>
                </div>
              )}

              {/* Actions */}
              <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-white/10 pt-4">
                {activeOrderId && (fawryRef || checkoutUrl) ? (
                  <button
                    type="button"
                    disabled={verifying}
                    onClick={handleVerifyNow}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-emerald-500 to-teal-500 px-5 py-3 text-sm font-black text-zinc-950 shadow-lg transition hover:brightness-110 disabled:opacity-60"
                  >
                    {verifying ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <RefreshCw className="h-4 w-4" />
                    )}
                    <span>التحقق من إتمام الدفع وتفعيل الرتبة</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={creatingOrder}
                    onClick={handleCreateOrder}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-amber-500 to-yellow-500 px-5 py-3 text-sm font-black text-zinc-950 shadow-lg transition hover:brightness-110 disabled:opacity-60"
                  >
                    {creatingOrder ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ShieldCheck className="h-4 w-4" />
                    )}
                    <span>متابعة للدفع الآمن</span>
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
