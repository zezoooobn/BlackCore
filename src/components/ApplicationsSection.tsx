import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Shield,
  Code2,
  Video,
  CheckSquare,
  Square,
  ExternalLink,
  Copy,
  Check,
  Lock,
  Sparkles,
} from 'lucide-react';
import { APPLICATION_ROLES, SERVER_INFO, type RoleApplicationData } from '../data/serverData';

const ROLE_ICONS = {
  admin: Shield,
  developer: Code2,
  streamer: Video,
};

export function ApplicationsSection() {
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>({});
  const [copiedRole, setCopiedRole] = useState<string | null>(null);

  const toggleRequirement = (reqId: string) => {
    setCheckedMap((prev) => ({ ...prev, [reqId]: !prev[reqId] }));
  };

  const isRoleReady = (role: RoleApplicationData) =>
    role.requirements.every((req) => Boolean(checkedMap[req.id]));

  const handleCopyTemplate = async (role: RoleApplicationData) => {
    const template = `تقديم على رتبة: ${role.titleEn}\n- اسمي في ماينكرافت:\n- عدد ساعات اللعب:\n- هل استوفيت جميع الشروط؟ نعم\n- نبذة عن خبرتي:`;
    await navigator.clipboard.writeText(template);
    setCopiedRole(role.id);
    setTimeout(() => setCopiedRole(null), 2200);
  };

  return (
    <section id="applications" className="relative z-10 py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          className="mx-auto max-w-3xl text-center"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-red-500/30 bg-red-950/40 px-4 py-1 text-xs font-extrabold text-red-400">
            <Sparkles className="h-3.5 w-3.5" />
            انضم لفريق BlackCore
          </span>
          <h2 className="mt-4 text-3xl font-black text-white sm:text-4xl">
            التقديم على <span className="text-red-500">الرتب</span> والصلاحيات
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-zinc-400 sm:text-base">
            علّم على كل الشروط المطلوبة للرتبة اللي تناسبك؛ بمجرد استيفاء جميع الشروط هيفتحلك زر
            التحويل المباشر لقناة التقديم في الديسكورد.
          </p>
        </motion.div>

        <div className="mt-14 grid gap-7 lg:grid-cols-3">
          {APPLICATION_ROLES.map((role, index) => {
            const Icon = ROLE_ICONS[role.id];
            const ready = isRoleReady(role);

            return (
              <motion.div
                key={role.id}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ delay: index * 0.08 }}
                className={`glass-obsidian flex flex-col justify-between rounded-3xl p-6 transition-all duration-300 sm:p-7 ${
                  ready ? 'border-emerald-500/50 shadow-2xl shadow-emerald-950/30' : ''
                }`}
              >
                <div>
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5">
                      <div
                        className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${role.accent} text-white shadow-lg ${role.glow}`}
                      >
                        <Icon className="h-6 w-6" />
                      </div>
                      <div>
                        <h3 className="text-xl font-black text-white">{role.titleAr}</h3>
                        <span className="font-mono-code text-xs font-bold text-red-400">
                          {role.titleEn}
                        </span>
                      </div>
                    </div>
                    <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-bold text-zinc-300">
                      {role.badge}
                    </span>
                  </div>

                  <p className="mt-4 text-sm leading-relaxed text-zinc-300">{role.summary}</p>

                  {/* Responsibilities / Perks */}
                  <div className="mt-5 rounded-2xl border border-white/8 bg-black/35 p-4">
                    <h4 className="text-xs font-extrabold text-zinc-400">
                      {role.perks ? 'المميزات والصلاحيات:' : 'المهام والمسؤوليات:'}
                    </h4>
                    <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-zinc-200">
                      {(role.perks || role.responsibilities).map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-red-500" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Interactive Requirements Checklist */}
                  <div className="mt-5">
                    <h4 className="mb-2.5 text-xs font-extrabold text-red-400">
                      تحقق من الشروط أولاً ({role.requirements.filter((r) => checkedMap[r.id]).length}/
                      {role.requirements.length}):
                    </h4>
                    <div className="space-y-2.5">
                      {role.requirements.map((req) => {
                        const checked = Boolean(checkedMap[req.id]);
                        return (
                          <button
                            key={req.id}
                            type="button"
                            onClick={() => toggleRequirement(req.id)}
                            className={`flex w-full items-start gap-2.5 rounded-xl border p-3 text-right text-xs font-bold transition-all cursor-pointer ${
                              checked
                                ? 'border-emerald-500/40 bg-emerald-950/25 text-emerald-200'
                                : 'border-white/8 bg-zinc-900/60 text-zinc-300 hover:border-red-500/30'
                            }`}
                          >
                            {checked ? (
                              <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                            ) : (
                              <Square className="mt-0.5 h-4 w-4 shrink-0 text-zinc-500" />
                            )}
                            <span>{req.text}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Action Footer */}
                <div className="mt-6 space-y-2.5 pt-4 border-t border-white/8">
                  {ready ? (
                    <a
                      href={SERVER_INFO.discordUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-emerald-500 to-teal-600 px-5 py-3.5 text-sm font-black text-white shadow-lg shadow-emerald-600/25 transition-all hover:brightness-110 active:scale-95"
                    >
                      <span>قدّم الآن في قناة الديسكورد</span>
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  ) : (
                    <div className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-zinc-900/80 px-5 py-3.5 text-xs font-bold text-zinc-400">
                      <Lock className="h-4 w-4 text-zinc-500" />
                      <span>علّم على كل الشروط لفتح التقديم</span>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => handleCopyTemplate(role)}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-xs font-bold text-zinc-300 transition-colors hover:bg-white/10 cursor-pointer"
                  >
                    {copiedRole === role.id ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        <span className="text-emerald-300">تم نسخ نموذج التقديم!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 text-zinc-400" />
                        <span>{role.templateLabel}</span>
                      </>
                    )}
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
