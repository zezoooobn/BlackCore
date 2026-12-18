import { useMemo } from 'react';

export function EmberBackground() {
  const embers = useMemo(
    () =>
      Array.from({ length: 22 }, (_, i) => ({
        id: i,
        left: `${(i * 4.7 + (i % 3) * 7) % 100}%`,
        size: 3 + (i % 4) * 2,
        duration: 9 + (i % 7) * 2.4,
        delay: -(i * 1.1),
        opacity: 0.35 + (i % 4) * 0.15,
      })),
    []
  );

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      {/* Deep Obsidian Base */}
      <div className="absolute inset-0 bg-[#050507]" />

      {/* Crimson Radial Glows */}
      <div className="absolute -top-48 left-1/2 h-[540px] w-[780px] -translate-x-1/2 rounded-full bg-red-600/15 blur-[140px]" />
      <div className="absolute bottom-0 right-0 h-[420px] w-[420px] rounded-full bg-rose-900/10 blur-[130px]" />

      {/* Pixel Grid Overlay */}
      <div className="bg-pixel-grid absolute inset-0 opacity-60" />

      {/* Floating Crimson Embers */}
      {embers.map((e) => (
        <span
          key={e.id}
          className="ember-particle absolute -bottom-6 rounded-xs bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.9)]"
          style={{
            left: e.left,
            width: `${e.size}px`,
            height: `${e.size}px`,
            animationDuration: `${e.duration}s`,
            animationDelay: `${e.delay}s`,
            opacity: e.opacity,
          }}
        />
      ))}
    </div>
  );
}
