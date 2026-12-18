import { ExternalLink, FileCheck2 } from 'lucide-react';
import { SERVER_INFO } from '../data/serverData';

interface FooterProps {
  onOpenTerms: () => void;
}

export function Footer({ onOpenTerms }: FooterProps) {
  return (
    <footer className="relative z-10 border-t border-white/8 bg-[#050508]/90 py-10">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-4 text-center sm:flex-row sm:px-6 sm:text-right lg:px-8">
        <div className="flex items-center gap-3">
          <img
            src="/blackcore-logo.jpg"
            alt="BlackCore"
            className="h-10 w-10 rounded-xl border border-red-500/30 object-cover"
          />
          <div>
            <p className="text-base font-black text-white">
              Black<span className="text-red-500">Core</span> SMP
            </p>
            <p className="text-xs text-zinc-400">
              أول سيرفر عربي بنظام الـ 5 أرواح والإنعاش • منذ {SERVER_INFO.launchDate}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 text-xs font-bold text-zinc-400">
          <span className="font-mono-code rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-zinc-200">
            {SERVER_INFO.ip}
          </span>
          <button
            type="button"
            onClick={onOpenTerms}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-zinc-200 transition-colors hover:border-amber-500/40 hover:text-amber-300 cursor-pointer"
          >
            <FileCheck2 className="h-3.5 w-3.5 text-amber-400" />
            <span>الشروط والأحكام</span>
          </button>
          <a
            href={SERVER_INFO.discordUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/30 bg-indigo-950/30 px-3 py-1.5 text-indigo-300 transition-colors hover:bg-indigo-900/40"
          >
            <span>سيرفر الديسكورد</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </footer>
  );
}
