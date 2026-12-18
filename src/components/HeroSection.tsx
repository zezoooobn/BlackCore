import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Copy,
  Check,
  Users,
  Activity,
  Calendar,
  Sparkles,
  Gamepad2,
  ExternalLink,
  Link2,
} from 'lucide-react';
import { SERVER_INFO } from '../data/serverData';
import type { ServerStatus } from '../lib/supabase';

interface HeroSectionProps {
  onOpenAuth: () => void;
  isLoggedIn: boolean;
  onOpenProfile: () => void;
  serverStatus: ServerStatus;
}

export function HeroSection({
  onOpenAuth,
  isLoggedIn,
  onOpenProfile,
  serverStatus,
}: HeroSectionProps) {
  const [copied, setCopied] = useState(false);
  const [displayPlayers, setDisplayPlayers] = useState(0);

  // Smooth integer counter for online player count
  useEffect(() => {
    const target = serverStatus.is_online ? Math.trunc(serverStatus.online_players) : 0;
    if (!serverStatus.is_online || target <= 0) {
      setDisplayPlayers(0);
      return;
    }
    const duration = 900;
    const startTime = performance.now();

    let frameId = 0;
    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayPlayers(Math.trunc(eased * target));
      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [serverStatus.is_online, serverStatus.online_players]);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(SERVER_INFO.ip);
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  return (
    <section id="hero" className="relative z-10 pt-10 pb-20 sm:pt-16 sm:pb-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          {/* Text & Info Column */}
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65 }}
            className="text-center lg:col-span-7 lg:text-right"
          >
            {/* First Arab Server Pill */}
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-red-500/35 bg-red-950/40 px-4 py-1.5 text-xs font-extrabold text-red-300 shadow-sm shadow-red-600/20">
              <Sparkles className="h-3.5 w-3.5 text-red-400" />
              <span>أول سيرفر عربي يقدم فكرة الـ 5 أرواح والإنعاش</span>
            </div>

            <h1 className="text-4xl font-black leading-tight tracking-tight text-white sm:text-5xl lg:text-6xl">
              اهلاً بك في عالم{' '}
              <span className="bg-gradient-to-l from-red-500 via-rose-400 to-red-600 bg-clip-text text-transparent">
                BlackCore
              </span>
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-zinc-300 sm:text-lg lg:mx-0">
              تنزل بـ <span className="font-extrabold text-red-400">5 أرواح</span> فقط؛ كل قتلة تمنحك
              روحاً جديدة، وكل موتة تقرّبك من النهاية. عند انتهاء أرواحك تسقط رأسك ليحملها
              أصدقاؤك مع <span className="font-extrabold text-white">Mace</span> إلى منطقة
              الإنعاش ويعيدوك للحياة!
            </p>

            {/* Platform Badges */}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5 lg:justify-start">
              {SERVER_INFO.platforms.map((item) => (
                <span
                  key={item}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-zinc-900/80 px-3 py-1.5 text-xs font-bold text-zinc-200"
                >
                  <Gamepad2 className="h-3.5 w-3.5 text-red-400" />
                  {item}
                </span>
              ))}
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/25 bg-red-950/30 px-3 py-1.5 text-xs font-bold text-red-200">
                <Calendar className="h-3.5 w-3.5 text-red-400" />
                تاريخ الإنشاء: {SERVER_INFO.launchDate}
              </span>
            </div>

            {/* IP Copy Box + Primary CTAs */}
            <div className="mt-8 flex flex-col items-center gap-3.5 sm:flex-row sm:justify-center lg:justify-start">
              <button
                onClick={handleCopy}
                className="group flex w-full items-center justify-between gap-4 rounded-2xl border border-red-500/45 bg-gradient-to-l from-red-950/60 to-zinc-950/90 px-5 py-3.5 shadow-xl shadow-red-900/20 transition-all hover:border-red-400 sm:w-auto cursor-pointer"
              >
                <div className="text-right">
                  <span className="block text-[11px] font-bold text-zinc-400">
                    انسخ الـ IP وادخل الآن (Java & Bedrock)
                  </span>
                  <span className="font-mono-code text-base font-extrabold text-white sm:text-lg">
                    {SERVER_INFO.ip}
                  </span>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-600/20 text-red-400 transition-colors group-hover:bg-red-600 group-hover:text-white">
                  {copied ? <Check className="h-5 w-5 text-emerald-400" /> : <Copy className="h-5 w-5" />}
                </div>
              </button>

              <div className="flex w-full gap-3 sm:w-auto">
                <button
                  onClick={isLoggedIn ? onOpenProfile : onOpenAuth}
                  className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-red-600 to-rose-700 px-6 py-4 text-sm font-extrabold text-white shadow-lg shadow-red-600/30 transition-all hover:scale-[1.02] hover:brightness-110 active:scale-95 sm:flex-initial cursor-pointer"
                >
                  <Link2 className="h-4 w-4" />
                  <span>{isLoggedIn ? 'ربط حساب ماينكرافت' : 'حسابك وربط ماينكرافت'}</span>
                </button>

                <a
                  href={SERVER_INFO.discordUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-center gap-2 rounded-2xl border border-white/15 bg-zinc-900/80 px-5 py-4 text-sm font-extrabold text-zinc-100 transition-all hover:border-indigo-400/60 hover:bg-indigo-950/40"
                >
                  <span>الديسكورد</span>
                  <ExternalLink className="h-4 w-4 text-indigo-400" />
                </a>
              </div>
            </div>

            {/* Live Server Stats Cards */}
            <div className="mt-8 grid grid-cols-2 gap-3 sm:mx-auto sm:max-w-lg sm:gap-4 lg:mx-0">
              {/* Online Players Card */}
              <motion.div
                whileHover={{ y: -4 }}
                className="glass-crimson relative overflow-hidden rounded-2xl p-3.5 text-right sm:p-4"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-bold text-zinc-400 sm:text-xs">اللاعبين أونلاين</span>
                  {serverStatus.is_online ? (
                    <span className="relative flex h-2.5 w-2.5 shrink-0">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                      <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
                    </span>
                  ) : (
                    <span className="relative inline-flex h-2.5 w-2.5 shrink-0 rounded-full bg-amber-400" />
                  )}
                </div>
                {serverStatus.is_online ? (
                  <div className="mt-2 flex items-baseline gap-1.5 sm:gap-2">
                    <Users className="h-4 w-4 text-red-400 sm:h-5 sm:w-5" />
                    <span className="font-mono-code text-xl font-black text-white sm:text-3xl">
                      {displayPlayers}
                    </span>
                    <span className="text-[11px] font-bold text-emerald-400 sm:text-xs">متصل</span>
                  </div>
                ) : (
                  <div className="mt-2 flex items-center gap-1.5 sm:gap-2">
                    <Users className="h-4 w-4 shrink-0 text-amber-400 sm:h-5 sm:w-5" />
                    <span
                      dir="ltr"
                      className="font-mono-code text-sm font-black tracking-tight text-amber-300 sm:text-base"
                    >
                      {serverStatus.offline_label || 'Under Development'}
                    </span>
                  </div>
                )}
              </motion.div>

              {/* Server Ping Card */}
              <motion.div
                whileHover={{ y: -4 }}
                className="glass-obsidian relative overflow-hidden rounded-2xl p-3.5 text-right sm:p-4"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-bold text-zinc-400 sm:text-xs">بينج السيرفر</span>
                  <div className="flex items-end gap-0.5 shrink-0">
                    <span className="h-1.5 w-1 rounded-xs bg-emerald-400" />
                    <span className="h-2.5 w-1 rounded-xs bg-emerald-400" />
                    <span className="h-3.5 w-1 rounded-xs bg-emerald-400" />
                    <span className="h-4 w-1 rounded-xs bg-emerald-500/40" />
                  </div>
                </div>
                <div className="mt-2 flex items-baseline gap-1.5 sm:gap-2">
                  <Activity className="h-4 w-4 text-emerald-400 sm:h-5 sm:w-5" />
                  <span className="font-mono-code text-xl font-black text-white sm:text-3xl">
                    {serverStatus.is_online ? Math.trunc(serverStatus.ping_ms) : 51}
                  </span>
                  <span className="font-mono-code text-[11px] font-bold text-emerald-400 sm:text-xs">ms</span>
                </div>
              </motion.div>
            </div>
          </motion.div>

          {/* Animated Logo Showcase Column */}
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.75, delay: 0.15 }}
            className="flex justify-center overflow-visible py-4 lg:col-span-5"
          >
            <div className="relative">
              {/* Outer Rotating Crimson Ring */}
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 24, repeat: Infinity, ease: 'linear' }}
                className="absolute -inset-4 rounded-full border border-dashed border-red-500/30 sm:-inset-6"
              />
              <motion.div
                animate={{ rotate: -360 }}
                transition={{ duration: 36, repeat: Infinity, ease: 'linear' }}
                className="absolute -inset-7 rounded-full border border-red-600/15 sm:-inset-11"
              />

              {/* Floating Logo Frame */}
              <motion.div
                animate={{ y: [0, -10, 0] }}
                transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
                className="animate-core-pulse relative h-56 w-56 overflow-hidden rounded-3xl border-2 border-red-600/50 bg-black p-2 sm:h-72 sm:w-72 lg:h-80 lg:w-80"
              >
                <img
                  src="/blackcore-logo.jpg"
                  alt="BlackCore Server Logo"
                  className="h-full w-full rounded-2xl object-cover"
                />
                <div className="pointer-events-none absolute inset-0 rounded-3xl ring-1 ring-inset ring-white/10" />
              </motion.div>

              {/* Floating Bedrock Port Pill */}
              <div className="glass-obsidian absolute -bottom-4 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-red-500/30 px-4 py-1.5 text-xs font-bold text-zinc-200 shadow-lg">
                Bedrock Port:{' '}
                <span className="font-mono-code font-extrabold text-red-400">
                  {SERVER_INFO.bedrockPort}
                </span>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
