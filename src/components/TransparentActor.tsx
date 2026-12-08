import React, { useEffect, useState } from 'react';

const cutoutCache = new Map<string, string>();
const pendingCutouts = new Map<string, Promise<string>>();

async function removeStudioBackground(src: string): Promise<string> {
  const cached = cutoutCache.get(src);
  if (cached) return cached;

  const existingPromise = pendingCutouts.get(src);
  if (existingPromise) return existingPromise;

  const task = new Promise<string>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const targetW = 540;
        const targetH = Math.round((img.height / img.width) * targetW) || 720;
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }

        ctx.drawImage(img, 0, 0, targetW, targetH);
        const imageData = ctx.getImageData(0, 0, targetW, targetH);
        const data = imageData.data;
        const total = targetW * targetH;

        const isNeutralBg = (idx: number): boolean => {
          const p = idx * 4;
          const r = data[p];
          const g = data[p + 1];
          const b = data[p + 2];
          const max = r > g ? (r > b ? r : b) : g > b ? g : b;
          const min = r < g ? (r < b ? r : b) : g < b ? g : b;
          const chroma = max - min;
          const lum = (r + g + b) / 3;
          // Studio light-gray backdrop & soft floor shadow: very low color saturation & bright/mid-bright luminance
          return chroma <= 15 && lum >= 132;
        };

        const isBg = new Uint8Array(total);
        const visited = new Uint8Array(total);
        const queue = new Int32Array(total);

        const floodFromSeeds = (seeds: number[], minRegionSize: number) => {
          let head = 0;
          let tail = 0;
          const component: number[] = [];

          for (const s of seeds) {
            if (!visited[s] && isNeutralBg(s)) {
              visited[s] = 1;
              queue[tail++] = s;
            }
          }

          while (head < tail) {
            const curr = queue[head++];
            component.push(curr);
            const x = curr % targetW;
            const y = (curr - x) / targetW;

            if (x > 0) {
              const n = curr - 1;
              if (!visited[n] && isNeutralBg(n)) {
                visited[n] = 1;
                queue[tail++] = n;
              }
            }
            if (x < targetW - 1) {
              const n = curr + 1;
              if (!visited[n] && isNeutralBg(n)) {
                visited[n] = 1;
                queue[tail++] = n;
              }
            }
            if (y > 0) {
              const n = curr - targetW;
              if (!visited[n] && isNeutralBg(n)) {
                visited[n] = 1;
                queue[tail++] = n;
              }
            }
            if (y < targetH - 1) {
              const n = curr + targetW;
              if (!visited[n] && isNeutralBg(n)) {
                visited[n] = 1;
                queue[tail++] = n;
              }
            }
          }

          if (component.length >= minRegionSize) {
            for (let i = 0; i < component.length; i++) {
              isBg[component[i]] = 1;
            }
          }
        };

        // 1) Outer border seeds (removes main studio background around silhouette)
        const borderSeeds: number[] = [];
        for (let x = 0; x < targetW; x++) {
          borderSeeds.push(x);
          borderSeeds.push((targetH - 1) * targetW + x);
        }
        for (let y = 1; y < targetH - 1; y++) {
          borderSeeds.push(y * targetW);
          borderSeeds.push(y * targetW + (targetW - 1));
        }
        floodFromSeeds(borderSeeds, 1);

        // 2) Interior trapped studio gaps (between arms/torso & between legs)
        // Strict pure neutral-gray check + large minimum region size (>= 350 px) so eyes/teeth/shirt text stay untouched
        for (let y = Math.floor(targetH * 0.32); y < Math.floor(targetH * 0.9); y += 8) {
          for (let x = Math.floor(targetW * 0.2); x < Math.floor(targetW * 0.8); x += 8) {
            const idx = y * targetW + x;
            if (visited[idx]) continue;
            const p = idx * 4;
            const r = data[p];
            const g = data[p + 1];
            const b = data[p + 2];
            const max = Math.max(r, g, b);
            const min = Math.min(r, g, b);
            const lum = (r + g + b) / 3;
            if (max - min <= 10 && lum >= 175 && lum <= 232) {
              floodFromSeeds([idx], 350);
            }
          }
        }

        // Apply transparency + 1px edge feather & de-fringe
        for (let idx = 0; idx < total; idx++) {
          const p = idx * 4;
          if (isBg[idx]) {
            data[p + 3] = 0;
            continue;
          }

          const x = idx % targetW;
          const y = (idx - x) / targetW;
          let bgNeighbors = 0;
          if (x > 0 && isBg[idx - 1]) bgNeighbors++;
          if (x < targetW - 1 && isBg[idx + 1]) bgNeighbors++;
          if (y > 0 && isBg[idx - targetW]) bgNeighbors++;
          if (y < targetH - 1 && isBg[idx + targetW]) bgNeighbors++;

          if (bgNeighbors > 0) {
            // Soften silhouette border and slightly darken light-gray fringe
            data[p + 3] = bgNeighbors >= 2 ? 120 : 195;
            data[p] = Math.round(data[p] * 0.82);
            data[p + 1] = Math.round(data[p + 1] * 0.82);
            data[p + 2] = Math.round(data[p + 2] * 0.82);
          }
        }

        ctx.putImageData(imageData, 0, 0);
        const resultUrl = canvas.toDataURL('image/png');
        cutoutCache.set(src, resultUrl);
        resolve(resultUrl);
      } catch {
        resolve(src);
      }
    };
    img.onerror = () => resolve(src);
    img.src = src;
  });

  pendingCutouts.set(src, task);
  const url = await task;
  pendingCutouts.delete(src);
  return url;
}

interface MouthPosition {
  xPct: number;
  yPct: number;
  wPct: number;
}

interface TransparentActorProps {
  src: string;
  alt: string;
  className?: string;
  mouthOpen?: number; // 0..1
  mouthPos?: MouthPosition;
}

export const TransparentActor: React.FC<TransparentActorProps> = ({
  src,
  alt,
  className = '',
  mouthOpen = 0,
  mouthPos,
}) => {
  const [cutoutSrc, setCutoutSrc] = useState<string>(() => cutoutCache.get(src) ?? src);

  useEffect(() => {
    let active = true;
    const cached = cutoutCache.get(src);
    if (cached) {
      setCutoutSrc(cached);
      return;
    }
    void removeStudioBackground(src).then((url) => {
      if (active) setCutoutSrc(url);
    });
    return () => {
      active = false;
    };
  }, [src]);

  const clampedOpen = Math.max(0, Math.min(1, mouthOpen));

  if (!mouthPos) {
    return (
      <img
        src={cutoutSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        className={className}
      />
    );
  }

  const jawDropPct = clampedOpen * 1.65;
  const mouthHeightPct = 0.75 + clampedOpen * 1.85;

  return (
    <div className={`relative w-full h-full ${className}`}>
      {/* Base cutout body & upper face */}
      <img
        src={cutoutSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        className="w-full h-full object-contain object-bottom select-none"
      />

      {/* Animated dark oral cavity + subtle upper teeth when speaking, laughing or shouting */}
      {clampedOpen > 0.04 && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-[50%]"
            style={{
              left: `${mouthPos.xPct}%`,
              top: `${mouthPos.yPct + clampedOpen * 0.48}%`,
              width: `${mouthPos.wPct * (0.88 + clampedOpen * 0.28)}%`,
              height: `${mouthHeightPct}%`,
              background:
                'radial-gradient(ellipse at 50% 45%, rgba(16, 4, 6, 0.96) 55%, rgba(74, 22, 22, 0.85) 100%)',
              boxShadow: 'inset 0 2px 2px rgba(245, 240, 235, 0.55)',
              opacity: Math.min(1, clampedOpen * 1.45),
            }}
          />
          {/* Moving lower jaw patch shifted down to open the mouth naturally */}
          <img
            src={cutoutSrc}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute inset-0 w-full h-full object-contain object-bottom select-none"
            style={{
              clipPath: `ellipse(${mouthPos.wPct * 0.95}% 2.8% at ${mouthPos.xPct}% ${mouthPos.yPct + 2.1}%)`,
              transform: `translateY(${jawDropPct.toFixed(2)}%)`,
            }}
          />
        </>
      )}
    </div>
  );
};
