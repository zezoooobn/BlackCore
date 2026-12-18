import { useEffect, useRef, useState } from 'react';

interface MinecraftHeadProps {
  username: string;
  skinUrl?: string | null;
  size?: number;
  className?: string;
}

export function MinecraftHead({
  username,
  skinUrl,
  size = 64,
  className = '',
}: MinecraftHeadProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [canvasReady, setCanvasReady] = useState(false);
  const [fallbackStep, setFallbackStep] = useState(0);

  const isDataUrl = Boolean(skinUrl && skinUrl.startsWith('data:image/'));

  useEffect(() => {
    setCanvasReady(false);
    setFallbackStep(0);

    if (!skinUrl || isDataUrl) return;

    const img = new Image();
    img.onload = () => {
      const canvas = canvasRef.current;
      if (!canvas || !img.naturalWidth) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const u = img.naturalWidth / 64;

      ctx.clearRect(0, 0, size, size);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, 8 * u, 8 * u, 8 * u, 8 * u, 0, 0, size, size);
      ctx.drawImage(img, 40 * u, 8 * u, 8 * u, 8 * u, 0, 0, size, size);
      setCanvasReady(true);
    };
    img.onerror = () => {
      setCanvasReady(false);
    };
    img.src = skinUrl;
  }, [skinUrl, size, isDataUrl]);

  if (isDataUrl && skinUrl) {
    return (
      <div className={`relative overflow-hidden ${className}`}>
        <img
          src={skinUrl}
          alt={username}
          className="h-full w-full object-cover"
          style={{ imageRendering: 'pixelated' }}
        />
      </div>
    );
  }

  const fallbackUrl =
    fallbackStep === 0
      ? `https://minotar.net/helm/${encodeURIComponent(username)}/${size}.png`
      : `https://mc-heads.net/avatar/${encodeURIComponent(username)}/${size}`;

  return (
    <div className={`relative overflow-hidden ${className}`}>
      {skinUrl && (
        <canvas
          ref={canvasRef}
          width={size}
          height={size}
          className={`h-full w-full ${canvasReady ? 'block' : 'hidden'}`}
          style={{ imageRendering: 'pixelated' }}
        />
      )}
      {!canvasReady && (
        <img
          src={fallbackUrl}
          onError={() => {
            if (fallbackStep === 0) setFallbackStep(1);
          }}
          alt={username}
          className="h-full w-full object-cover"
          style={{ imageRendering: 'pixelated' }}
        />
      )}
    </div>
  );
}
