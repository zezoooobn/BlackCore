import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Copy, Check, Menu, X, User, LogIn, ShieldCheck } from 'lucide-react';
import { SERVER_INFO } from '../data/serverData';
import { type UserProfile } from '../lib/supabase';
import { MinecraftHead } from './MinecraftHead';

interface NavbarProps {
  profile: UserProfile | null;
  onOpenAuth: () => void;
  onOpenProfile: () => void;
  onOpenTerms: () => void;
  onOpenAdmin: () => void;
}

const NAV_LINKS = [
  { href: '#hero', label: 'الرئيسية' },
  { href: '#features', label: 'فكرة السيرفر' },
  { href: '#shop', label: 'المتجر' },
  { href: '#applications', label: 'التقديم على الرتب' },
  { href: '#rules', label: 'القوانين' },
];

export function Navbar({
  profile,
  onOpenAuth,
  onOpenProfile,
  onOpenTerms,
  onOpenAdmin,
}: NavbarProps) {
  const [copied, setCopied] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleCopyIp = async () => {
    await navigator.clipboard.writeText(SERVER_INFO.ip);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-white/8 bg-[#07070b]/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        {/* Brand */}
        <a href="#hero" className="group flex items-center gap-3">
          <div className="relative h-10 w-10 overflow-hidden rounded-xl border border-red-500/40 bg-black shadow-lg shadow-red-600/20 transition-transform group-hover:scale-105">
            <img
              src="/blackcore-logo.jpg"
              alt="BlackCore Logo"
              className="h-full w-full object-cover"
            />
          </div>
          <div>
            <span className="text-lg font-black tracking-wide text-white">
              Black<span className="text-red-500">Core</span>
            </span>
            <span className="block text-[11px] font-semibold text-zinc-400">
              Lifesteal SMP
            </span>
          </div>
        </a>

        {/* Desktop Links */}
        <nav className="hidden items-center gap-6 md:flex">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-sm font-bold text-zinc-300 transition-colors hover:text-red-400"
            >
              {link.label}
            </a>
          ))}
          <button
            type="button"
            onClick={onOpenTerms}
            className="text-sm font-bold text-zinc-300 transition-colors hover:text-amber-400 cursor-pointer"
          >
            الشروط والأحكام
          </button>
        </nav>

        {/* Actions */}
        <div className="hidden items-center gap-3 md:flex">
          <button
            onClick={handleCopyIp}
            className="font-mono-code flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-950/30 px-3.5 py-2 text-xs font-bold text-red-200 transition-all hover:border-red-500/70 hover:bg-red-900/40 cursor-pointer"
            title="نسخ عنوان السيرفر"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                <span className="text-emerald-300">Copied!</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-red-400" />
                <span>{SERVER_INFO.ip}</span>
              </>
            )}
          </button>

          {profile ? (
            <div className="flex items-center gap-2">
              {profile.is_admin && (
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="flex items-center gap-1.5 rounded-xl border border-red-500/40 bg-red-600/20 px-3 py-1.5 text-xs font-black text-red-200 transition hover:bg-red-600 hover:text-white cursor-pointer"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Admin</span>
                </button>
              )}
              <button
                onClick={onOpenProfile}
                className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-zinc-900/90 px-3.5 py-1.5 text-sm font-bold text-white transition-all hover:border-red-500/50 hover:bg-zinc-800 cursor-pointer"
              >
                {profile.mc_username ? (
                  <MinecraftHead
                    username={profile.mc_username}
                    skinUrl={profile.mc_skin_url}
                    size={32}
                    className="h-6 w-6 rounded-md border border-red-500/40"
                  />
                ) : (
                  <User className="h-4 w-4 text-red-400" />
                )}
                <span>{profile.mc_username || profile.username}</span>
                {profile.vip_owned && (
                  <span className="rounded-md bg-amber-500/20 px-1.5 py-0.5 font-mono-code text-[10px] font-black text-amber-300">
                    VIP
                  </span>
                )}
                {profile.mc_username && (
                  <ShieldCheck className="h-4 w-4 text-emerald-400" />
                )}
              </button>
            </div>
          ) : (
            <button
              onClick={onOpenAuth}
              className="flex items-center gap-2 rounded-xl bg-gradient-to-l from-red-600 to-rose-700 px-4 py-2 text-sm font-extrabold text-white shadow-lg shadow-red-600/25 transition-all hover:brightness-110 active:scale-95 cursor-pointer"
            >
              <LogIn className="h-4 w-4" />
              <span>تسجيل الدخول</span>
            </button>
          )}
        </div>

        {/* Mobile Menu Toggle */}
        <button
          onClick={() => setMobileOpen((prev) => !prev)}
          className="rounded-xl border border-white/10 bg-zinc-900/80 p-2 text-zinc-200 md:hidden cursor-pointer"
          aria-label="Toggle menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Dropdown */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden border-t border-white/8 bg-[#09090e] md:hidden"
          >
            <div className="flex flex-col gap-3 px-4 py-4">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm font-bold text-zinc-200 hover:bg-white/5 hover:text-red-400"
                >
                  {link.label}
                </a>
              ))}

              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenTerms();
                }}
                className="rounded-lg px-3 py-2 text-right text-sm font-bold text-zinc-200 hover:bg-white/5 hover:text-amber-400"
              >
                الشروط والأحكام
              </button>

              <button
                onClick={handleCopyIp}
                className="font-mono-code flex items-center justify-center gap-2 rounded-xl border border-red-500/30 bg-red-950/30 px-4 py-2.5 text-xs font-bold text-red-200"
              >
                {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4 text-red-400" />}
                <span>{copied ? 'تم نسخ الـ IP!' : SERVER_INFO.ip}</span>
              </button>

              {profile ? (
                <button
                  onClick={() => {
                    setMobileOpen(false);
                    onOpenProfile();
                  }}
                  className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-zinc-900 px-4 py-2.5 text-sm font-bold text-white"
                >
                  {profile.mc_username ? (
                    <MinecraftHead
                      username={profile.mc_username}
                      skinUrl={profile.mc_skin_url}
                      size={28}
                      className="h-5 w-5 rounded"
                    />
                  ) : (
                    <User className="h-4 w-4 text-red-400" />
                  )}
                  <span>حسابي ({profile.mc_username || profile.username})</span>
                </button>
              ) : (
                <button
                  onClick={() => {
                    setMobileOpen(false);
                    onOpenAuth();
                  }}
                  className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-red-600 to-rose-700 px-4 py-2.5 text-sm font-extrabold text-white"
                >
                  <LogIn className="h-4 w-4" />
                  <span>تسجيل الدخول / إنشاء حساب</span>
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
