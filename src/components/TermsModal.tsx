import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  FileCheck2,
  ShieldAlert,
  Ban,
  Gamepad2,
  RefreshCw,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { acceptTermsRpc, type UserProfile } from '../lib/supabase';

interface TermsModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: UserProfile | null;
  onAccepted: () => Promise<void> | void;
  onRequireAuth: () => void;
}

const TERMS_CLAUSES = [
  {
    icon: Ban,
    title: '1. السلع الرقمية وسياسة عدم الاسترجاع (No Refunds)',
    text: 'جميع الرتب والمميزات المعروضة في متجر BlackCore هي خدمات رقمية غير ملموسة يتم تفعيلها إلكترونياً. بمجرد إتمام عملية الدفع وتأكيدها، لا يحق للمستخدم طلب استرداد أو استبدال المبلغ المدفوع تحت أي ظرف.',
  },
  {
    icon: Gamepad2,
    title: '2. سيرفر مجتمعي ترفيهي',
    text: 'سيرفر BlackCore هو منصة ترفيهية مستقلة للاعبين وليس تابعاً أو معتمداً من شركة Mojang AB أو Microsoft بأي شكل من الأشكال.',
  },
  {
    icon: ShieldAlert,
    title: '3. إخلاء المسؤولية عن الحساب والأغراض',
    text: 'إدارة السيرفر غير مسؤولة نهائياً عن أي سرقة أو اختراق لحسابك الشخصي (ماينكرافت، ديسكورد، أو الموقع)، أو مشاركة كلمة المرور مع الغير، أو فقدان الأدوات والموارد داخل اللعب أو أثناء القتال (PvP). الحفاظ على أمان حسابك مسؤوليتك الكاملة.',
  },
  {
    icon: FileCheck2,
    title: '4. الالتزام بالقوانين والعقوبات',
    text: 'شراء رتبة VIP أو أي منتج في المتجر لا يمنحك حصانة ضد قوانين السيرفر. في حال حظر حسابك (Ban / Mute) بسبب الغش أو استغلال الثغرات أو مخالفة القوانين، يتم سحب صلاحياتك ولا يحق لك استرجاع أي مبالغ مدفوعة.',
  },
  {
    icon: RefreshCw,
    title: '5. التعديلات والصيانة وتحديث المواسم',
    text: 'يحتفظ فريق BlackCore بالحق في تطوير السيرفر، تعديل بعض خصائص الرتب للحفاظ على توازن اللعب، أو إجراء صيانة دورية وإطلاق مواسم جديدة دون أن يترتب على ذلك أي التزام مالي.',
  },
  {
    icon: ShieldAlert,
    title: '6. إخلاء المسؤولية عن البيانات الشخصية (الإيميل وكلمة المرور)',
    text: 'الموقع وإدارته غير مسؤولين نهائياً عن بياناتك المسجلة على الموقع مثل البريد الإلكتروني أو كلمة المرور أو أي معلومات أخرى. تقع مسؤولية حماية بياناتك وعدم استخدام كلمات مرور حساسة أو مكررة على عاتقك الشخصي بالكامل.',
  },
  {
    icon: Ban,
    title: '7. حظر رفع القضايا أو الملاحقة القانونية',
    text: 'بموافقتك على هذه الشروط واستخدامك للموقع، فإنك تقر وتوافق بشكل نهائي على أنه ممنوع رفع أي قضايا أو شكاوى أو ملاحقة قانونية أو محاكمة ضد الموقع أو المستضيف (Hosting) أو المطورين أو الإدارة أو أي شخص له علاقة بالموقع تحت أي ظرف كان.',
  },
];

export default function TermsModal({
  isOpen,
  onClose,
  profile,
  onAccepted,
  onRequireAuth,
}: TermsModalProps) {
  const [saving, setSaving] = useState(false);
  const [checked, setChecked] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleConfirm = async () => {
    if (!profile) {
      onClose();
      onRequireAuth();
      return;
    }

    if (!checked) {
      setErrorMsg('يرجى وضع علامة صح للموافقة على الشروط والأحكام أولاً.');
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    const res = await acceptTermsRpc();
    setSaving(false);

    if (!res.ok) {
      setErrorMsg(res.error || 'تعذر حفظ موافقتك حالياً، حاول مرة أخرى.');
      return;
    }

    await onAccepted();
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 16 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => e.stopPropagation()}
            className="glass-obsidian relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-white/10 shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.02] px-6 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-500/15 text-red-400">
                  <FileCheck2 className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-black text-white">الشروط والأحكام وسياسة الاستخدام</h2>
                  <p className="text-xs text-zinc-400">BlackCore Store &amp; Server Terms of Service</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-white/10 bg-white/5 p-2 text-zinc-400 transition hover:bg-white/10 hover:text-white"
                aria-label="إغلاق"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 space-y-3 overflow-y-auto p-6">
              <div className="rounded-2xl border border-amber-500/25 bg-amber-500/10 p-4 text-xs leading-relaxed text-amber-100">
                باستخدامك لموقع BlackCore أو شرائك لأي رتبة من المتجر، فإنك تقر بقراءتك وفهمك الكامل وموافقتك الصريحة على جميع البنود التالية:
              </div>

              {TERMS_CLAUSES.map((clause) => {
                const Icon = clause.icon;
                return (
                  <div
                    key={clause.title}
                    className="rounded-2xl border border-white/8 bg-black/40 p-4"
                  >
                    <div className="flex items-center gap-2.5 text-sm font-black text-white">
                      <Icon className="h-4 w-4 shrink-0 text-red-400" />
                      <span>{clause.title}</span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-zinc-300">{clause.text}</p>
                  </div>
                );
              })}

              {errorMsg && (
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs font-bold text-red-300">
                  {errorMsg}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex flex-col gap-3 border-t border-white/10 bg-white/[0.02] px-6 py-4">
              {!profile?.terms_accepted && profile && (
                <label className="flex cursor-pointer items-center gap-2.5 text-xs font-bold text-zinc-200 select-none">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => {
                      setChecked(e.target.checked);
                      if (e.target.checked) setErrorMsg(null);
                    }}
                    className="h-4 w-4 rounded border-white/20 bg-black/60 accent-red-600 cursor-pointer"
                  />
                  <span>أقر بقراءة وفهم جميع الشروط والأحكام أعلاه وأوافق عليها بنفسي</span>
                </label>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                {profile?.terms_accepted ? (
                  <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs font-bold text-emerald-300">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>تمت الموافقة والتأكيد على الشروط والأحكام</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={saving || (Boolean(profile) && !checked)}
                    onClick={handleConfirm}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-red-600 to-rose-600 px-5 py-2.5 text-xs font-black text-white shadow-lg shadow-red-600/25 transition hover:brightness-110 disabled:opacity-50 cursor-pointer"
                  >
                    {saving ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4" />
                    )}
                    <span>
                      {profile
                        ? 'تأكيد الموافقة على الشروط والأحكام'
                        : 'سجّل الدخول للموافقة والتأكيد'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-xs font-bold text-zinc-300 transition hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  إغلاق
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
