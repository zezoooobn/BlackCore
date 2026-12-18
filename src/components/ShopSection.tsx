import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Crown,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  ShoppingBag,
  CreditCard,
  QrCode,
  FileCheck2,
  Link2,
  AlertCircle,
  Loader2,
  X,
  Copy,
  Check,
  Clock,
  Send,
  Lock,
  Upload,
  Image as ImageIcon,
} from 'lucide-react';
import { STORE_PRODUCTS } from '../data/serverData';
import {
  acceptTermsRpc,
  cancelPendingInstaPayOrder,
  fetchStoreCatalog,
  submitInstaPayOrder,
  supabase,
  type StoreProductRow,
  type StoreSettings,
  type UserProfile,
} from '../lib/supabase';

interface ShopSectionProps {
  profile: UserProfile | null;
  onOpenAuth: () => void;
  onOpenProfile: () => void;
  onOpenTerms: () => void;
  onProfileRefresh: () => Promise<void> | void;
}

function mapInstaPayError(code: string): string {
  switch (code) {
    case 'UNAUTHORIZED':
      return 'يجب تسجيل الدخول أولاً لإتمام الشراء.';
    case 'MC_NOT_LINKED':
      return 'يجب ربط حساب ماينكرافت أولاً من ملفك الشخصي حتى تصلك الرتبة تلقائياً.';
    case 'TERMS_NOT_ACCEPTED':
      return 'يجب الموافقة وتأكيد الشروط والأحكام قبل الدفع.';
    case 'ALREADY_OWNED':
      return 'أنت تمتلك رتبة VIP بالفعل على هذا الحساب!';
    case 'PRODUCT_UNAVAILABLE':
      return 'هذا المنتج غير متوفر حالياً في المتجر.';
    case 'INSTAPAY_SENDER_REQUIRED':
      return 'من فضلك اكتب اسم حساب InstaPay أو الإيميل/الرقم الذي حوّلت منه.';
    case 'INSTAPAY_PROOF_REQUIRED':
      return 'من فضلك أرفق صورة إيصال التحويل أولاً.';
    case 'PROOF_IMAGE_TOO_LARGE':
      return 'حجم صورة التحويل كبير جداً، اختر صورة أصغر.';
    default:
      return `تعذر إرسال الطلب (${code}). تأكد من الاتصال وحاول مرة أخرى.`;
  }
}

export default function ShopSection({
  profile,
  onOpenAuth,
  onOpenProfile,
  onOpenTerms,
  onProfileRefresh,
}: ShopSectionProps) {
  const fallbackVip = STORE_PRODUCTS.vip_rank;

  const [storeSettings, setStoreSettings] = useState<StoreSettings>({
    id: 1,
    instapay_email: '',
    instapay_qr_url: '',
    instapay_note:
      'امسح كود الـ QR أو حوّل على حساب InstaPay الموضح ثم أرسل بيانات التحويل للتأكيد.',
    card_coming_soon: true,
  });
  const [vipRow, setVipRow] = useState<StoreProductRow | null>(null);
  const [hasPendingOrder, setHasPendingOrder] = useState(false);

  const [acceptingTerms, setAcceptingTerms] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [instapaySender, setInstapaySender] = useState('');
  const [proofImage, setProofImage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [cancellingOrder, setCancellingOrder] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);

  useEffect(() => {
    let mounted = true;
    fetchStoreCatalog().then(({ settings, products }) => {
      if (!mounted) return;
      setStoreSettings(settings);
      const found = products.find((p) => p.id === 'vip_rank') || null;
      setVipRow(found);
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!supabase || !profile?.id || profile.vip_owned) {
      setHasPendingOrder(false);
      return;
    }
    supabase
      .from('store_orders')
      .select('id, status')
      .eq('user_id', profile.id)
      .eq('product_id', 'vip_rank')
      .eq('status', 'pending')
      .limit(1)
      .then(({ data }) => {
        setHasPendingOrder(Boolean(data && data.length > 0));
      });
  }, [profile?.id, profile?.vip_owned, submitSuccess]);

  const productName = vipRow?.name || fallbackVip.name;
  const productBadge = vipRow?.badge || fallbackVip.badge;
  const productSubtitle = vipRow?.subtitle || fallbackVip.subtitle;
  const productBilling = vipRow?.billing_label || fallbackVip.billingLabel;
  const priceEgp = vipRow ? Number(vipRow.price_egp) : fallbackVip.priceEgp;
  const isAvailable = vipRow ? vipRow.is_available : true;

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
    if (!isAvailable) return;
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
      setCheckoutError('يجب قراءة والموافقة على الشروط والأحكام أولاً قبل الشراء.');
      return;
    }

    setCheckoutError(null);
    setSubmitSuccess(false);
    setCheckoutOpen(true);
  };

  const handleCopyInstaPay = async () => {
    if (!storeSettings.instapay_email) return;
    try {
      await navigator.clipboard.writeText(storeSettings.instapay_email);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleProofFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setCheckoutError('يرجى اختيار ملف صورة صالح (JPG / PNG).');
      return;
    }

    setCheckoutError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const img = new Image();
      img.onload = () => {
        const maxDim = 1200;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setProofImage(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', 0.8);
        if (compressed.length > 1_400_000) {
          setCheckoutError('حجم الصورة كبير جداً حتى بعد الضغط، اختر صورة أخرى.');
          return;
        }
        setProofImage(compressed);
      };
      img.onerror = () => {
        setCheckoutError('تعذر قراءة الصورة، جرب صورة أخرى.');
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const handleCancelPendingOrder = async () => {
    if (cancellingOrder) return;
    setCancellingOrder(true);
    const res = await cancelPendingInstaPayOrder();
    setCancellingOrder(false);
    if (!res.error) {
      setHasPendingOrder(false);
      setSubmitSuccess(false);
    }
  };

  const handleSubmitInstaPay = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckoutError(null);

    const cleanSender = instapaySender.trim();
    if (cleanSender.length < 3) {
      setCheckoutError('اكتب حساب InstaPay أو الإيميل/الرقم الذي حوّلت منه.');
      return;
    }
    if (!proofImage) {
      setCheckoutError('يجب إرفاق صورة إيصال التحويل قبل الإرسال.');
      return;
    }

    setSubmitting(true);
    const res = await submitInstaPayOrder({
      productId: 'vip_rank',
      instapaySender: cleanSender,
      proofImage,
    });
    setSubmitting(false);

    if (res.error) {
      setCheckoutError(mapInstaPayError(res.error));
      return;
    }

    setSubmitSuccess(true);
    setHasPendingOrder(true);
    setInstapaySender('');
    setProofImage('');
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
            <span>متجر BlackCore الرسمي — الدفع عبر InstaPay</span>
          </div>
          <h2 className="mt-4 text-3xl font-black text-white sm:text-5xl">
            متجر <span className="text-gradient-gold">الرتب والمميزات</span>
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-zinc-400 sm:text-base">
            ادعم السيرفر واحصل على مميزات VIP حصرية تصلك في ماينكرافت والديسكورد فور مراجعة التحويل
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
                    <span>{productBadge}</span>
                  </span>
                  <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-bold text-zinc-300">
                    {productBilling}
                  </span>
                  {!isAvailable && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-red-500/40 bg-red-500/15 px-3 py-1 text-xs font-black text-red-300">
                      <Lock className="h-3.5 w-3.5" />
                      <span>غير متوفر حالياً</span>
                    </span>
                  )}
                  {isVipOwned && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-xs font-black text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>تم الشراء ✔</span>
                    </span>
                  )}
                </div>

                <h3 className="mt-4 text-2xl font-black text-white sm:text-3xl">
                  {productName} <span className="text-amber-400">BlackCore</span>
                </h3>
                <p className="mt-2 text-sm text-zinc-400">{productSubtitle}</p>

                <ul className="mt-6 space-y-3">
                  {fallbackVip.perks.map((perk) => (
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
                  <p className="text-xs font-bold text-zinc-400">سعر الباقة</p>
                  <div className="mt-2 flex items-baseline justify-center gap-2">
                    <span className="font-mono-code text-4xl font-black text-white">
                      {priceEgp}
                    </span>
                    <span className="text-sm font-black text-amber-400">جنيه مصري</span>
                  </div>

                  {!isAvailable ? (
                    <div className="mt-6 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-xs font-bold text-red-200">
                      هذه الباقة موقوفة مؤقتاً من الإدارة وغير متاحة للشراء حالياً.
                    </div>
                  ) : isVipOwned ? (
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
                      className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-red-600 to-rose-600 px-5 py-3.5 text-sm font-black text-white shadow-lg shadow-red-600/25 transition hover:brightness-110 cursor-pointer"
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
                        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-amber-500 to-yellow-500 px-5 py-3.5 text-sm font-black text-zinc-950 transition hover:brightness-110 cursor-pointer"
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

                      {hasPendingOrder && (
                        <div className="space-y-2 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-xs font-bold text-amber-300">
                          <div className="flex items-center justify-center gap-2">
                            <Clock className="h-4 w-4 shrink-0" />
                            <span>لديك طلب تحويل InstaPay قيد المراجعة حالياً</span>
                          </div>
                          <button
                            type="button"
                            disabled={cancellingOrder}
                            onClick={handleCancelPendingOrder}
                            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/15 px-3 py-1.5 text-[11px] font-bold text-red-300 transition hover:bg-red-600 hover:text-white disabled:opacity-50 cursor-pointer"
                          >
                            {cancellingOrder ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <X className="h-3.5 w-3.5" />
                            )}
                            <span>إلغاء الطلب الحالي</span>
                          </button>
                        </div>
                      )}

                      {!termsAccepted ? (
                        <div className="space-y-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-right">
                          <label className="flex cursor-pointer items-start gap-2 text-xs font-bold text-amber-100 select-none">
                            <input
                              type="checkbox"
                              checked={false}
                              disabled={acceptingTerms}
                              onChange={handleToggleAcceptTerms}
                              className="mt-0.5 h-4 w-4 shrink-0 rounded border-white/20 bg-black/60 accent-amber-500 cursor-pointer"
                            />
                            <span>
                              {acceptingTerms
                                ? 'جاري حفظ الموافقة...'
                                : 'أوافق بنفسي على الشروط والأحكام (مطلوب قبل الشراء)'}
                            </span>
                          </label>
                          <button
                            type="button"
                            onClick={onOpenTerms}
                            className="text-[11px] font-bold text-amber-300 underline hover:text-amber-200 cursor-pointer"
                          >
                            اقرأ الشروط والأحكام كاملة
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-[11px] font-bold text-emerald-300">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                          <span>تمت الموافقة على الشروط والأحكام</span>
                        </div>
                      )}

                      <button
                        type="button"
                        disabled={!termsAccepted || acceptingTerms}
                        onClick={handleStartCheckout}
                        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-amber-500 via-yellow-500 to-amber-400 px-5 py-3.5 text-sm font-black text-zinc-950 shadow-lg shadow-amber-500/25 transition hover:scale-[1.01] hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                      >
                        <Crown className="h-4 w-4" />
                        <span>ادفع عبر InstaPay الآن</span>
                      </button>

                      <div className="flex items-center justify-center gap-1.5 text-[11px] text-zinc-400">
                        <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                        <span>الدفع المتاح حالياً: InstaPay</span>
                      </div>
                    </div>
                  )}

                  {/* Payment Badges */}
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-2 border-t border-white/8 pt-4 text-[11px] font-bold">
                    <span className="rounded-lg border border-purple-500/35 bg-purple-500/15 px-2.5 py-1 text-purple-200">
                      InstaPay ✔
                    </span>
                    <span className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-zinc-500">
                      Credit / Debit Card (Coming Soon)
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      {/* InstaPay Checkout Modal */}
      <AnimatePresence>
        {checkoutOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
            onClick={() => !submitting && setCheckoutOpen(false)}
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
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-500/20 text-purple-300">
                    <QrCode className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-lg font-black text-white">الدفع عبر InstaPay</h3>
                    <p className="text-xs text-zinc-400">
                      {productName} •{' '}
                      <span className="font-mono-code font-black text-amber-400">
                        {priceEgp} EGP
                      </span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setCheckoutOpen(false)}
                  className="rounded-xl border border-white/10 bg-white/5 p-2 text-zinc-400 hover:text-white cursor-pointer"
                  aria-label="إغلاق"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Payment Method Selector */}
              <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div className="flex items-center justify-between rounded-2xl border border-purple-500/60 bg-purple-500/15 p-3">
                  <div className="flex items-center gap-2.5">
                    <QrCode className="h-5 w-5 text-purple-300" />
                    <div>
                      <p className="text-xs font-black text-white">InstaPay</p>
                      <p className="text-[10px] text-purple-200">متاح الآن</p>
                    </div>
                  </div>
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                </div>

                <div className="flex cursor-not-allowed items-center justify-between rounded-2xl border border-white/10 bg-black/40 p-3 opacity-55">
                  <div className="flex items-center gap-2.5">
                    <CreditCard className="h-5 w-5 text-zinc-400" />
                    <div>
                      <p className="text-xs font-black text-zinc-300">Credit / Debit Card</p>
                      <p className="text-[10px] font-bold text-amber-400">Coming Soon</p>
                    </div>
                  </div>
                  <Lock className="h-3.5 w-3.5 text-zinc-500" />
                </div>
              </div>

              {submitSuccess ? (
                <div className="mt-5 space-y-3 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-5 text-center">
                  <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400" />
                  <h4 className="text-base font-black text-white">تم إرسال بيانات التحويل بنجاح!</h4>
                  <p className="text-xs leading-relaxed text-zinc-300">
                    طلبك قيد المراجعة الآن من الإدارة. بمجرد تأكيد استلام المبلغ على InstaPay،
                    ستتفعل رتبة <span className="font-bold text-amber-400">[VIP]</span> تلقائياً على
                    حسابك{' '}
                    <span className="font-mono-code font-bold text-white">
                      {profile?.mc_username}
                    </span>
                    .
                  </p>
                  <button
                    type="button"
                    onClick={() => setCheckoutOpen(false)}
                    className="mt-2 w-full rounded-xl bg-emerald-500 py-2.5 text-xs font-black text-zinc-950 hover:brightness-110"
                  >
                    حسناً
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmitInstaPay} className="mt-5 space-y-4">
                  {/* QR Code & InstaPay Email Display */}
                  <div className="rounded-2xl border border-white/10 bg-black/50 p-4 text-center">
                    <p className="text-xs leading-relaxed text-zinc-300">
                      {storeSettings.instapay_note}
                    </p>

                    {storeSettings.instapay_qr_url ? (
                      <div className="mx-auto mt-4 w-fit rounded-2xl border border-purple-500/30 bg-white p-2.5 shadow-lg">
                        <img
                          src={storeSettings.instapay_qr_url}
                          alt="InstaPay QR Code"
                          className="h-48 w-48 object-contain"
                        />
                      </div>
                    ) : (
                      <div className="mx-auto mt-4 flex h-32 w-48 flex-col items-center justify-center rounded-2xl border border-dashed border-white/15 bg-black/40 text-xs text-zinc-500">
                        <QrCode className="mb-1.5 h-6 w-6" />
                        <span>كود QR غير مضاف بعد</span>
                      </div>
                    )}

                    {storeSettings.instapay_email && (
                      <div className="mt-4">
                        <span className="block text-[11px] font-bold text-zinc-400">
                          حساب / إيميل InstaPay للتحويل:
                        </span>
                        <div className="mt-1.5 flex items-center justify-center gap-2 rounded-xl border border-purple-500/30 bg-purple-950/25 px-3 py-2">
                          <span
                            dir="ltr"
                            className="font-mono-code text-sm font-black text-purple-200"
                          >
                            {storeSettings.instapay_email}
                          </span>
                          <button
                            type="button"
                            onClick={handleCopyInstaPay}
                            className="rounded-lg bg-white/10 p-1.5 text-purple-200 hover:bg-white/20 cursor-pointer"
                            title="نسخ"
                          >
                            {copiedEmail ? (
                              <Check className="h-3.5 w-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Sender proof input */}
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-zinc-300">
                      حساب InstaPay أو الرقم/الإيميل اللي حوّلت منه (للمراجعة)
                    </label>
                    <input
                      type="text"
                      required
                      dir="ltr"
                      placeholder="example@instapay أو 010xxxxxxxx"
                      value={instapaySender}
                      onChange={(e) => setInstapaySender(e.target.value)}
                      className="w-full rounded-xl border border-white/15 bg-black/60 px-4 py-2.5 font-mono-code text-sm text-white outline-none focus:border-purple-500"
                    />
                  </div>

                  {/* Transfer screenshot upload (required) */}
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-zinc-300">
                      صورة إيصال التحويل (مطلوب)
                    </label>
                    <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-purple-500/40 bg-black/40 p-3.5 text-center transition hover:border-purple-400 hover:bg-purple-950/20">
                      {proofImage ? (
                        <div className="flex w-full items-center gap-3">
                          <img
                            src={proofImage}
                            alt="صورة التحويل"
                            className="h-14 w-14 shrink-0 rounded-xl border border-white/15 object-cover"
                          />
                          <div className="min-w-0 flex-1 text-right">
                            <p className="text-xs font-bold text-emerald-300">
                              تم إرفاق صورة التحويل بنجاح
                            </p>
                            <p className="text-[11px] text-zinc-400">
                              اضغط هنا لتغيير الصورة
                            </p>
                          </div>
                          <ImageIcon className="h-4 w-4 shrink-0 text-purple-400" />
                        </div>
                      ) : (
                        <>
                          <Upload className="h-5 w-5 text-purple-400" />
                          <span className="text-xs font-bold text-zinc-300">
                            اضغط هنا لرفع صورة إيصال التحويل (Screenshot)
                          </span>
                        </>
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleProofFileChange}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {checkoutError && (
                    <div className="flex items-start gap-2 rounded-xl border border-red-500/35 bg-red-500/10 p-3 text-xs font-bold text-red-300">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{checkoutError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-purple-600 to-fuchsia-600 px-5 py-3 text-sm font-black text-white shadow-lg transition hover:brightness-110 disabled:opacity-60 cursor-pointer"
                  >
                    {submitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    <span>تم التحويل — إرسال للمراجعة</span>
                  </button>
                </form>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
