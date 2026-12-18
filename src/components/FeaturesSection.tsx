import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Heart,
  Skull,
  Hammer,
  Mic,
  ShieldAlert,
  MessageSquareWarning,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';

const ANTICHEAT_MODULES = [
  'Speed & Bhop',
  'Fly & Glide',
  'Aimbot & KillAura',
  'X-Ray Protection',
  'Freecam Block',
  'Player & Base ESP',
  'Anti-Spam & Flood',
];

export function FeaturesSection() {
  const [simulatedLives, setSimulatedLives] = useState(5);

  return (
    <section id="features" className="relative z-10 py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          className="mx-auto max-w-3xl text-center"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-red-500/30 bg-red-950/40 px-4 py-1 text-xs font-extrabold text-red-400">
            <Sparkles className="h-3.5 w-3.5" />
            فكرة السيرفر والمميزات
          </span>
          <h2 className="mt-4 text-3xl font-black text-white sm:text-4xl">
            تجربة بقاء <span className="text-red-500">حقيقية</span> بلا رحمة
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-zinc-400 sm:text-base">
            نظام فريد يجمع بين حماس الـ Lifesteal، الفويس شات، وأقوى حماية ضد الغشاشين.
          </p>
        </motion.div>

        {/* Bento Grid */}
        <div className="mt-14 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {/* Card 1: 5 Lives Interactive Card */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            whileHover={{ y: -5 }}
            className="glass-crimson flex flex-col justify-between rounded-3xl p-6 sm:p-7"
          >
            <div>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-red-600/20 text-red-400">
                <Heart className="h-6 w-6 fill-red-500/30" />
              </div>
              <h3 className="mt-5 text-xl font-black text-white">نظام الـ 5 أرواح</h3>
              <p className="mt-2.5 text-sm leading-relaxed text-zinc-300">
                تبدأ رحلتك بـ <strong className="text-white">5 أرواح</strong>؛ كل مرة تموت تخسر
                روحاً، وعندما تقتل لاعباً آخر <strong className="text-red-400">تسرق روحه</strong>{' '}
                لتصبح أقوى.
              </p>
            </div>

            {/* Interactive Heart Preview */}
            <div className="mt-6 rounded-2xl border border-white/10 bg-black/40 p-4">
              <div className="flex items-center justify-between text-xs font-bold text-zinc-400">
                <span>جرّب محاكاة الأرواح:</span>
                <span className={simulatedLives === 0 ? 'text-red-500' : 'text-emerald-400'}>
                  {simulatedLives === 0 ? 'BAN (الموتة الأخيرة!)' : `${simulatedLives} / 5 أرواح`}
                </span>
              </div>
              <div className="mt-3 flex items-center justify-center gap-2">
                {[1, 2, 3, 4, 5].map((num) => (
                  <button
                    key={num}
                    onClick={() => setSimulatedLives(num)}
                    className="transition-transform hover:scale-125 cursor-pointer"
                    title={`${num} أرواح`}
                  >
                    <Heart
                      className={`h-7 w-7 transition-colors ${
                        num <= simulatedLives
                          ? 'fill-red-500 text-red-500 drop-shadow-[0_0_8px_rgba(239,68,68,0.8)]'
                          : 'fill-zinc-800 text-zinc-700'
                      }`}
                    />
                  </button>
                ))}
              </div>
              <div className="mt-3 flex justify-center gap-2">
                <button
                  onClick={() => setSimulatedLives((v) => Math.max(0, v - 1))}
                  className="rounded-lg bg-zinc-800 px-3 py-1 text-xs font-bold text-zinc-300 hover:bg-red-900/50 hover:text-white cursor-pointer"
                >
                  - موتة
                </button>
                <button
                  onClick={() => setSimulatedLives((v) => Math.min(5, v + 1))}
                  className="rounded-lg bg-zinc-800 px-3 py-1 text-xs font-bold text-zinc-300 hover:bg-emerald-900/50 hover:text-white cursor-pointer"
                >
                  + قتلة
                </button>
              </div>
            </div>
          </motion.div>

          {/* Card 2: Final Death + Head + Mace -> Revive Area */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ delay: 0.08 }}
            whileHover={{ y: -5 }}
            className="glass-obsidian flex flex-col justify-between rounded-3xl p-6 sm:p-7"
          >
            <div>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400">
                <Skull className="h-6 w-6" />
              </div>
              <h3 className="mt-5 text-xl font-black text-white">الموتة الأخيرة والإنعاش</h3>
              <p className="mt-2.5 text-sm leading-relaxed text-zinc-300">
                لما تخلص الـ 5 أرواح، اللاعب بياخد <strong className="text-red-400">Ban</strong>{' '}
                ويسقط <strong className="text-white">رأسه (Player Head)</strong>. تقدر تاخد الرأس
                وترميها مع <strong className="text-amber-400">Mace</strong> في منطقة الـ{' '}
                <span className="font-mono-code text-xs text-red-300">Revive Area</span> عشان يرجع
                للحياة تاني!
              </p>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-black/40 p-3 text-center text-xs font-bold sm:flex-nowrap sm:p-3.5">
              <div className="flex flex-1 flex-col items-center gap-1 rounded-xl bg-zinc-900/90 p-2.5">
                <Skull className="h-5 w-5 text-red-400" />
                <span>رأس اللاعب</span>
              </div>
              <span className="text-red-500 font-black">+</span>
              <div className="flex flex-1 flex-col items-center gap-1 rounded-xl bg-zinc-900/90 p-2.5">
                <Hammer className="h-5 w-5 text-amber-400" />
                <span>Mace</span>
              </div>
              <span className="text-emerald-400 font-black">⬅️</span>
              <div className="flex flex-1 flex-col items-center gap-1 rounded-xl border border-emerald-500/30 bg-emerald-950/30 p-2.5 text-emerald-300">
                <Sparkles className="h-5 w-5" />
                <span>Revive Area</span>
              </div>
            </div>
          </motion.div>

          {/* Card 3: Voice Chat & Discord Community */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ delay: 0.16 }}
            whileHover={{ y: -5 }}
            className="glass-obsidian flex flex-col justify-between rounded-3xl p-6 sm:p-7"
          >
            <div>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-400">
                <Mic className="h-6 w-6" />
              </div>
              <h3 className="mt-5 text-xl font-black text-white">فويس شات وكوميونيتي قوي</h3>
              <p className="mt-2.5 text-sm leading-relaxed text-zinc-300">
                تواصل صوتي مباشر داخل اللعبة (<strong className="text-white">Voice Chat</strong>)
                للتحالفات والمعارك، مع سيرفر ديسكورد منظم للإبلاغ السريع عن أي لاعب شتمك أو تعرض
                لك.
              </p>
            </div>

            <div className="mt-6 space-y-2.5 rounded-2xl border border-white/10 bg-black/40 p-4 text-xs font-bold text-zinc-300">
              <div className="flex items-center gap-2.5">
                <Mic className="h-4 w-4 text-indigo-400" />
                <span>فويس شات قريب المدى داخل السيرفر</span>
              </div>
              <div className="flex items-center gap-2.5">
                <MessageSquareWarning className="h-4 w-4 text-red-400" />
                <span>نظام تذاكر وشكاوى فوري في الديسكورد</span>
              </div>
            </div>
          </motion.div>

          {/* Card 4: Full-Width Anti-Cheat Banner */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            className="glass-obsidian rounded-3xl p-6 sm:p-8 md:col-span-2 lg:col-span-3"
          >
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-xl">
                <div className="inline-flex items-center gap-2 rounded-xl bg-emerald-500/15 px-3 py-1.5 text-xs font-extrabold text-emerald-400">
                  <ShieldAlert className="h-4 w-4" />
                  نظام حماية Anti-Cheat فائق القوة
                </div>
                <h3 className="mt-3 text-2xl font-black text-white">
                  لعب نظيف 100% بدون هاكات أو سبام
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-300">
                  سيرفر BlackCore محمي بأحدث أنظمة الكشف الفوري عن أي تعديل أو هاك يضر بتجربة
                  اللاعبين أو يكشف أماكن البيوت.
                </p>
              </div>

              <div className="flex flex-wrap gap-2.5 lg:max-w-lg lg:justify-end">
                {ANTICHEAT_MODULES.map((mod) => (
                  <span
                    key={mod}
                    className="font-mono-code inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/25 bg-emerald-950/25 px-3.5 py-2 text-xs font-bold text-emerald-300"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                    {mod}
                  </span>
                ))}
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
