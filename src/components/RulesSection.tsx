import { motion } from 'framer-motion';
import { Ban, Swords, HeartHandshake, ScrollText } from 'lucide-react';
import { SERVER_RULES } from '../data/serverData';

export function RulesSection() {
  return (
    <section id="rules" className="relative z-10 py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          className="mx-auto max-w-3xl text-center"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-red-500/30 bg-red-950/40 px-4 py-1 text-xs font-extrabold text-red-400">
            <ScrollText className="h-3.5 w-3.5" />
            دستور السيرفر
          </span>
          <h2 className="mt-4 text-3xl font-black text-white sm:text-4xl">
            قوانين <span className="text-red-500">BlackCore</span>
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-zinc-400 sm:text-base">
            الالتزام بالقوانين يضمن متعة عادلة للجميع؛ استمتع باللعب والـ PvP بعيداً عن الغش
            والإساءة.
          </p>
        </motion.div>

        <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {SERVER_RULES.map((rule, index) => {
            const isAllowed = rule.type === 'allowed';
            const isRespect = rule.type === 'respect';

            const Icon = isAllowed ? Swords : isRespect ? HeartHandshake : Ban;
            const badgeText = isAllowed ? 'مسموح بالكامل' : isRespect ? 'إرشاد هام' : 'يؤدي للبان';
            const borderClass = isAllowed
              ? 'border-emerald-500/35 bg-emerald-950/15'
              : isRespect
                ? 'border-sky-500/30 bg-sky-950/15'
                : 'border-red-500/25 bg-red-950/15';
            const iconClass = isAllowed
              ? 'bg-emerald-500/20 text-emerald-400'
              : isRespect
                ? 'bg-sky-500/20 text-sky-400'
                : 'bg-red-500/20 text-red-400';

            return (
              <motion.div
                key={rule.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ delay: index * 0.06 }}
                whileHover={{ y: -4 }}
                className={`glass-obsidian rounded-3xl border p-6 ${borderClass}`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className={`flex h-11 w-11 items-center justify-center rounded-2xl ${iconClass}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-[11px] font-extrabold ${
                      isAllowed
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : isRespect
                          ? 'bg-sky-500/20 text-sky-300'
                          : 'bg-red-500/20 text-red-300'
                    }`}
                  >
                    {badgeText}
                  </span>
                </div>
                <h3 className="mt-4 text-lg font-black text-white">{rule.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-300">{rule.description}</p>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
