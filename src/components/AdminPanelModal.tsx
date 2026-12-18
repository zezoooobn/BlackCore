import { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Shield,
  QrCode,
  Package,
  Users,
  Receipt,
  Save,
  Loader2,
  CheckCircle2,
  XCircle,
  Trash2,
  LogIn,
  Search,
  Upload,
  Crown,
} from 'lucide-react';
import {
  invokeAdminAction,
  supabase,
  type AdminOrderRow,
  type StoreProductRow,
  type StoreSettings,
  type UserProfile,
} from '../lib/supabase';

interface AdminPanelModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRefreshAll: () => Promise<void> | void;
}

type AdminTab = 'instapay' | 'products' | 'orders' | 'users';

export default function AdminPanelModal({
  isOpen,
  onClose,
  onRefreshAll,
}: AdminPanelModalProps) {
  const [tab, setTab] = useState<AdminTab>('instapay');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Settings state
  const [instapayEmail, setInstapayEmail] = useState('');
  const [instapayQrUrl, setInstapayQrUrl] = useState('');
  const [instapayNote, setInstapayNote] = useState('');
  const [cardComingSoon, setCardComingSoon] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);

  // Products state
  const [products, setProducts] = useState<StoreProductRow[]>([]);
  const [savingProductId, setSavingProductId] = useState<string | null>(null);

  // Orders & Users state
  const [orders, setOrders] = useState<AdminOrderRow[]>([]);
  const [previewProofUrl, setPreviewProofUrl] = useState<string | null>(null);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setFeedback(null);
    const res = await invokeAdminAction<{
      settings: StoreSettings | null;
      products: StoreProductRow[];
      orders: AdminOrderRow[];
      users: UserProfile[];
    }>('get_dashboard');
    setLoading(false);

    if (res.error) {
      setFeedback({ type: 'err', text: `فشل تحميل لوحة الإدارة: ${res.error}` });
      return;
    }

    if (res.settings) {
      setInstapayEmail(res.settings.instapay_email || '');
      setInstapayQrUrl(res.settings.instapay_qr_url || '');
      setInstapayNote(res.settings.instapay_note || '');
      setCardComingSoon(res.settings.card_coming_soon !== false);
    }
    setProducts(res.products || []);
    setOrders(res.orders || []);
    setUsers((res.users || []).filter((u) => u.setup_completed !== false));
  }, []);

  useEffect(() => {
    if (isOpen) {
      loadDashboard();
    }
  }, [isOpen, loadDashboard]);

  const handleQrFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_000_000) {
      setFeedback({ type: 'err', text: 'حجم صورة الـ QR يجب أن يكون أقل من 1 ميجابايت.' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setInstapayQrUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setFeedback(null);
    const res = await invokeAdminAction('update_settings', {
      instapayEmail,
      instapayQrUrl,
      instapayNote,
      cardComingSoon,
    });
    setSavingSettings(false);
    if (res.error) {
      setFeedback({ type: 'err', text: res.error });
    } else {
      setFeedback({ type: 'ok', text: 'تم حفظ إعدادات InstaPay بنجاح ✔' });
      await onRefreshAll();
    }
  };

  const handleUpdateProduct = async (p: StoreProductRow) => {
    setSavingProductId(p.id);
    setFeedback(null);
    const res = await invokeAdminAction('update_product', {
      productId: p.id,
      name: p.name,
      subtitle: p.subtitle,
      priceEgp: p.price_egp,
      priceUsd: p.price_usd,
      isAvailable: p.is_available,
    });
    setSavingProductId(null);
    if (res.error) {
      setFeedback({ type: 'err', text: res.error });
    } else {
      setFeedback({ type: 'ok', text: `تم تحديث ${p.name} بنجاح ✔` });
      await onRefreshAll();
    }
  };

  const handleReviewOrder = async (orderId: string, decision: 'approve' | 'reject') => {
    setBusyId(orderId);
    setFeedback(null);
    const res = await invokeAdminAction('review_order', { orderId, decision });
    setBusyId(null);
    if (res.error) {
      setFeedback({ type: 'err', text: res.error });
    } else {
      setFeedback({
        type: 'ok',
        text: decision === 'approve' ? 'تمت الموافقة وتفعيل VIP ✔' : 'تم رفض الطلب.',
      });
      await loadDashboard();
      await onRefreshAll();
    }
  };

  const handleDeleteUser = async (u: UserProfile) => {
    if (!window.confirm(`هل أنت متأكد من حذف حساب "${u.username}" نهائياً؟`)) return;
    setBusyId(u.id);
    setFeedback(null);
    const res = await invokeAdminAction('delete_user', { targetUserId: u.id });
    setBusyId(null);
    if (res.error) {
      setFeedback({ type: 'err', text: res.error });
    } else {
      setFeedback({ type: 'ok', text: `تم حذف الحساب ${u.username}` });
      await loadDashboard();
    }
  };

  const handleImpersonate = async (u: UserProfile) => {
    if (!supabase) return;
    if (!window.confirm(`تسجيل الدخول الآن كـ "${u.username}" (${u.email || 'بدون إيميل'})؟`)) {
      return;
    }
    setBusyId(u.id);
    setFeedback(null);
    const res = await invokeAdminAction<{ hashed_token?: string; email?: string }>(
      'impersonate_user',
      { targetUserId: u.id }
    );
    if (res.error || !res.hashed_token) {
      setBusyId(null);
      setFeedback({
        type: 'err',
        text:
          res.error === 'USER_NO_EMAIL'
            ? 'هذا الحساب مسجل بدون بريد إلكتروني، لا يمكن الدخول إليه عبر Magic Link.'
            : res.error || 'تعذر تسجيل الدخول للحساب.',
      });
      return;
    }

    const { error: otpErr } = await supabase.auth.verifyOtp({
      token_hash: res.hashed_token,
      type: 'magiclink',
    });
    setBusyId(null);

    if (otpErr) {
      setFeedback({ type: 'err', text: otpErr.message });
      return;
    }

    await onRefreshAll();
    onClose();
  };

  const filteredUsers = users.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      u.username?.toLowerCase().includes(q) ||
      u.email?.toLowerCase().includes(q) ||
      u.mc_username?.toLowerCase().includes(q) ||
      u.discord_username?.toLowerCase().includes(q)
    );
  });

  const pendingOrdersCount = orders.filter((o) => o.status === 'pending').length;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 backdrop-blur-md sm:p-6"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 14 }}
            onClick={(e) => e.stopPropagation()}
            className="glass-obsidian flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-red-500/30 shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.02] px-5 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-600/20 text-red-400">
                  <Shield className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-black text-white">لوحة تحكم الإدارة (Admin)</h2>
                  <p className="text-xs text-zinc-400">
                    إدارة InstaPay، الأسعار، الطلبات، وحسابات اللاعبين
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-white/10 bg-white/5 p-2 text-zinc-400 hover:text-white cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Tabs */}
            <div className="flex flex-wrap gap-2 border-b border-white/10 bg-black/40 px-5 py-3">
              {[
                { id: 'instapay' as const, label: 'إعدادات InstaPay', icon: QrCode },
                { id: 'products' as const, label: 'المنتجات والأسعار', icon: Package },
                {
                  id: 'orders' as const,
                  label: `طلبات الدفع${pendingOrdersCount > 0 ? ` (${pendingOrdersCount})` : ''}`,
                  icon: Receipt,
                },
                { id: 'users' as const, label: `الحسابات (${users.length})`, icon: Users },
              ].map((t) => {
                const Icon = t.icon;
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-black transition cursor-pointer ${
                      active
                        ? 'bg-red-600 text-white shadow-lg shadow-red-600/20'
                        : 'border border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5">
              {feedback && (
                <div
                  className={`mb-4 rounded-xl border p-3 text-xs font-bold ${
                    feedback.type === 'ok'
                      ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                      : 'border-red-500/35 bg-red-500/10 text-red-300'
                  }`}
                >
                  {feedback.text}
                </div>
              )}

              {loading ? (
                <div className="flex items-center justify-center py-16 text-zinc-400">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : (
                <>
                  {/* TAB 1: INSTAPAY SETTINGS */}
                  {tab === 'instapay' && (
                    <form onSubmit={handleSaveSettings} className="space-y-5">
                      <div className="grid gap-5 md:grid-cols-2">
                        <div className="space-y-4">
                          <div>
                            <label className="mb-1.5 block text-xs font-bold text-zinc-300">
                              إيميل / حساب InstaPay (IPA أو البريد)
                            </label>
                            <input
                              type="text"
                              dir="ltr"
                              placeholder="name@instapay"
                              value={instapayEmail}
                              onChange={(e) => setInstapayEmail(e.target.value)}
                              className="w-full rounded-xl border border-white/15 bg-black/60 px-4 py-2.5 font-mono-code text-sm text-white outline-none focus:border-red-500"
                            />
                          </div>

                          <div>
                            <label className="mb-1.5 block text-xs font-bold text-zinc-300">
                              رابط صورة كود QR (أو ارفع صورة من جهازك)
                            </label>
                            <input
                              type="text"
                              dir="ltr"
                              placeholder="https://... أو ارفع صورة بالأسفل"
                              value={instapayQrUrl}
                              onChange={(e) => setInstapayQrUrl(e.target.value)}
                              className="w-full rounded-xl border border-white/15 bg-black/60 px-4 py-2.5 font-mono-code text-xs text-white outline-none focus:border-red-500"
                            />
                            <label className="mt-2 inline-flex cursor-pointer items-center gap-2 rounded-xl border border-purple-500/40 bg-purple-500/15 px-4 py-2 text-xs font-bold text-purple-200 hover:bg-purple-500/25">
                              <Upload className="h-3.5 w-3.5" />
                              <span>رفع صورة QR Code</span>
                              <input
                                type="file"
                                accept="image/*"
                                onChange={handleQrFileChange}
                                className="hidden"
                              />
                            </label>
                          </div>

                          <div>
                            <label className="mb-1.5 block text-xs font-bold text-zinc-300">
                              رسالة التعليمات للاعب عند الدفع
                            </label>
                            <textarea
                              rows={3}
                              value={instapayNote}
                              onChange={(e) => setInstapayNote(e.target.value)}
                              className="w-full rounded-xl border border-white/15 bg-black/60 px-4 py-2.5 text-xs text-white outline-none focus:border-red-500"
                            />
                          </div>

                          <label className="flex cursor-pointer items-center gap-2.5 text-xs font-bold text-zinc-200">
                            <input
                              type="checkbox"
                              checked={cardComingSoon}
                              onChange={(e) => setCardComingSoon(e.target.checked)}
                              className="h-4 w-4 accent-red-500"
                            />
                            <span>إظهار Credit/Debit Card كـ Coming Soon</span>
                          </label>
                        </div>

                        <div className="flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-black/40 p-5">
                          <span className="mb-3 text-xs font-bold text-zinc-400">
                            معاينة كود InstaPay QR
                          </span>
                          {instapayQrUrl ? (
                            <div className="rounded-2xl bg-white p-3">
                              <img
                                src={instapayQrUrl}
                                alt="QR Preview"
                                className="h-52 w-52 object-contain"
                              />
                            </div>
                          ) : (
                            <div className="flex h-52 w-52 items-center justify-center rounded-2xl border border-dashed border-white/15 text-xs text-zinc-500">
                              لا يوجد QR Code بعد
                            </div>
                          )}
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={savingSettings}
                        className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-red-600 to-rose-600 px-6 py-2.5 text-xs font-black text-white shadow-lg hover:brightness-110 disabled:opacity-60 cursor-pointer"
                      >
                        {savingSettings ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Save className="h-4 w-4" />
                        )}
                        <span>حفظ إعدادات InstaPay</span>
                      </button>
                    </form>
                  )}

                  {/* TAB 2: PRODUCTS */}
                  {tab === 'products' && (
                    <div className="space-y-4">
                      {products.map((p) => (
                        <div
                          key={p.id}
                          className="rounded-2xl border border-white/10 bg-black/40 p-4"
                        >
                          <div className="grid gap-4 sm:grid-cols-4">
                            <div>
                              <label className="mb-1 block text-[11px] font-bold text-zinc-400">
                                اسم المنتج
                              </label>
                              <input
                                type="text"
                                value={p.name}
                                onChange={(e) =>
                                  setProducts((prev) =>
                                    prev.map((x) =>
                                      x.id === p.id ? { ...x, name: e.target.value } : x
                                    )
                                  )
                                }
                                className="w-full rounded-xl border border-white/15 bg-zinc-950 px-3 py-2 text-xs text-white"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-[11px] font-bold text-zinc-400">
                                السعر (جنيه مصري EGP)
                              </label>
                              <input
                                type="number"
                                min={0}
                                value={p.price_egp}
                                onChange={(e) =>
                                  setProducts((prev) =>
                                    prev.map((x) =>
                                      x.id === p.id
                                        ? { ...x, price_egp: Number(e.target.value) }
                                        : x
                                    )
                                  )
                                }
                                className="w-full rounded-xl border border-white/15 bg-zinc-950 px-3 py-2 font-mono-code text-xs text-white"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-[11px] font-bold text-zinc-400">
                                الوصف المختصر
                              </label>
                              <input
                                type="text"
                                value={p.subtitle}
                                onChange={(e) =>
                                  setProducts((prev) =>
                                    prev.map((x) =>
                                      x.id === p.id ? { ...x, subtitle: e.target.value } : x
                                    )
                                  )
                                }
                                className="w-full rounded-xl border border-white/15 bg-zinc-950 px-3 py-2 text-xs text-white"
                              />
                            </div>
                            <div className="flex flex-col justify-between gap-2">
                              <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-zinc-200">
                                <input
                                  type="checkbox"
                                  checked={p.is_available}
                                  onChange={(e) =>
                                    setProducts((prev) =>
                                      prev.map((x) =>
                                        x.id === p.id
                                          ? { ...x, is_available: e.target.checked }
                                          : x
                                      )
                                    )
                                  }
                                  className="h-4 w-4 accent-emerald-500"
                                />
                                <span>{p.is_available ? 'متوفر في المتجر' : 'غير متوفر'}</span>
                              </label>
                              <button
                                type="button"
                                disabled={savingProductId === p.id}
                                onClick={() => handleUpdateProduct(p)}
                                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-3 py-2 text-xs font-black text-zinc-950 hover:brightness-110 cursor-pointer"
                              >
                                {savingProductId === p.id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Save className="h-3.5 w-3.5" />
                                )}
                                <span>حفظ المنتج</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* TAB 3: INSTAPAY ORDERS */}
                  {tab === 'orders' && (
                    <div className="space-y-3">
                      {orders.length === 0 ? (
                        <p className="py-10 text-center text-xs text-zinc-400">
                          لا توجد طلبات دفع حتى الآن.
                        </p>
                      ) : (
                        orders.map((ord) => (
                          <div
                            key={ord.id}
                            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/40 p-4"
                          >
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="font-mono-code text-sm font-black text-white">
                                  {ord.mc_username}
                                </span>
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-black ${
                                    ord.status === 'paid'
                                      ? 'bg-emerald-500/20 text-emerald-300'
                                      : ord.status === 'pending'
                                      ? 'bg-amber-500/20 text-amber-300'
                                      : 'bg-red-500/20 text-red-300'
                                  }`}
                                >
                                  {ord.status}
                                </span>
                                <span className="font-mono-code text-xs font-bold text-amber-400">
                                  {Math.round(ord.amount_cents / 100)} {ord.currency}
                                </span>
                              </div>
                              <p className="text-xs text-zinc-300">
                                حساب التحويل:{' '}
                                <span className="font-mono-code font-bold text-purple-300">
                                  {ord.instapay_sender || '-'}
                                </span>
                              </p>
                              {ord.instapay_proof_url ? (
                                <button
                                  type="button"
                                  onClick={() => setPreviewProofUrl(ord.instapay_proof_url || null)}
                                  className="mt-1 inline-flex items-center gap-2 rounded-xl border border-purple-500/35 bg-purple-500/10 px-2.5 py-1.5 text-[11px] font-bold text-purple-200 transition hover:bg-purple-500/20 cursor-pointer"
                                >
                                  <img
                                    src={ord.instapay_proof_url}
                                    alt="صورة التحويل"
                                    className="h-8 w-8 rounded-lg object-cover"
                                  />
                                  <span>عرض صورة التحويل</span>
                                </button>
                              ) : (
                                <p className="text-[11px] text-zinc-500">
                                  لا توجد صورة تحويل مرفقة لهذا الطلب
                                </p>
                              )}
                              <p className="font-mono-code text-[10px] text-zinc-500">
                                {new Date(ord.created_at).toLocaleString('ar-EG')}
                              </p>
                            </div>

                            {ord.status === 'pending' && (
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={busyId === ord.id}
                                  onClick={() => handleReviewOrder(ord.id, 'approve')}
                                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-black text-zinc-950 hover:brightness-110 cursor-pointer"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  <span>موافقة وتفعيل VIP</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={busyId === ord.id}
                                  onClick={() => handleReviewOrder(ord.id, 'reject')}
                                  className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/40 bg-red-500/15 px-3.5 py-2 text-xs font-bold text-red-300 hover:bg-red-600 hover:text-white cursor-pointer"
                                >
                                  <XCircle className="h-3.5 w-3.5" />
                                  <span>رفض</span>
                                </button>
                              </div>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {/* TAB 4: USERS */}
                  {tab === 'users' && (
                    <div className="space-y-4">
                      <div className="relative">
                        <Search className="absolute top-2.5 right-3 h-4 w-4 text-zinc-500" />
                        <input
                          type="text"
                          placeholder="ابحث بالاسم أو الإيميل أو اسم ماينكرافت أو ديسكورد..."
                          value={userSearch}
                          onChange={(e) => setUserSearch(e.target.value)}
                          className="w-full rounded-xl border border-white/15 bg-black/60 py-2 pr-9 pl-4 text-xs text-white outline-none focus:border-red-500"
                        />
                      </div>

                      <div className="space-y-2.5">
                        {filteredUsers.map((u) => (
                          <div
                            key={u.id}
                            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/40 p-4"
                          >
                            <div className="space-y-1 text-xs">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-black text-white">
                                  {u.username}
                                </span>
                                {u.vip_owned && (
                                  <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/20 px-2 py-0.5 text-[10px] font-black text-amber-300">
                                    <Crown className="h-3 w-3" />
                                    VIP
                                  </span>
                                )}
                                {u.is_admin && (
                                  <span className="rounded-md bg-red-500/20 px-2 py-0.5 text-[10px] font-black text-red-300">
                                    ADMIN
                                  </span>
                                )}
                                <span className="rounded-md bg-white/5 px-2 py-0.5 font-mono-code text-[10px] text-zinc-300">
                                  الأرواح: {u.lives}/5
                                </span>
                              </div>
                              <p className="font-mono-code text-[11px] text-zinc-400">
                                Email: {u.email || '—'} | MC: {u.mc_username || 'غير مربوط'} | Discord:{' '}
                                {u.discord_username || '—'}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                disabled={busyId === u.id}
                                onClick={() => handleImpersonate(u)}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-500 hover:text-zinc-950 cursor-pointer"
                              >
                                <LogIn className="h-3.5 w-3.5" />
                                <span>دخول كـ الحساب</span>
                              </button>
                              {!u.is_admin && (
                                <button
                                  type="button"
                                  disabled={busyId === u.id}
                                  onClick={() => handleDeleteUser(u)}
                                  className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/35 bg-red-500/15 px-3 py-1.5 text-xs font-bold text-red-300 hover:bg-red-600 hover:text-white cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  <span>حذف</span>
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}

      {previewProofUrl && (
        <div
          onClick={() => setPreviewProofUrl(null)}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[90vh] max-w-2xl overflow-hidden rounded-2xl border border-white/15 bg-zinc-950 p-2 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setPreviewProofUrl(null)}
              className="absolute top-3 left-3 rounded-xl bg-black/70 p-2 text-zinc-200 hover:bg-red-600 cursor-pointer"
              aria-label="إغلاق الصورة"
            >
              <X className="h-4 w-4" />
            </button>
            <img
              src={previewProofUrl}
              alt="صورة إيصال التحويل"
              className="max-h-[82vh] w-auto rounded-xl object-contain"
            />
          </div>
        </div>
      )}
    </AnimatePresence>
  );
}
