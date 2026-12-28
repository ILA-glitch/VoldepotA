import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Flame, Music, RotateCcw, Shield, Volume2, VolumeX } from 'lucide-react';
import { thrashSynth } from '../audio/thrashSynth';
import { DEFAULT_CHARACTER_APPEARANCE } from '../data/characterAppearance';
import { MOUTH_POSITIONS, PROTAGONIST_CAST } from './RealisticStage';
import { TransparentActor } from './TransparentActor';
import type { BandMemberId, CharacterAppearance, SpeechGestureMode } from '../types/game';

const CONCERT_BACKDROP_URL =
  '/src/assets/images/concierto_volldepota_escenario_1798416714388.jpg';
const VOLLDEPOTA_LOGO_URL =
  '/assets/aistudio/Screenshot_2026-12-08-10-36-25-369_com.android.chrome-edit_8eb9a15b.jpg';
const CROWD_FAN_RAW_URL =
  '/src/assets/images/crowd_metalhead_volldepota_1798416715815.jpg';

type SlayerId = 'tom' | 'kerry' | 'dave';
type MinigamePhase = 'PLAYING' | 'VICTORY' | 'GAME_OVER';

interface SlayerMemberMeta {
  id: SlayerId;
  name: string;
  role: string;
  photoUrl: string;
  tiltDir: number;
}

const SLAYER_MEMBERS: SlayerMemberMeta[] = [
  {
    id: 'tom',
    name: 'Tom Araya',
    role: 'Slayer · Bajo y Voz',
    photoUrl: '/src/assets/images/slayer_tom_araya_1798416714666.jpg',
    tiltDir: -1,
  },
  {
    id: 'kerry',
    name: 'Kerry King',
    role: 'Slayer · Guitarra',
    photoUrl: '/src/assets/images/slayer_kerry_king_1798416715721.jpg',
    tiltDir: 1,
  },
  {
    id: 'dave',
    name: 'Dave Lombardo',
    role: 'Slayer · Batería',
    photoUrl: '/src/assets/images/slayer_dave_lombardo_final.jpg',
    tiltDir: 1,
  },
];

const BAND_ORDER: BandMemberId[] = ['iker', 'oihan', 'boni'];

const CROWD_SPECTATORS: Array<{
  id: string;
  leftPct: number;
  bottomPct: number;
  heightPct: number;
  flip: boolean;
  pushSign: number;
  phase: number;
  zClass: string;
  brightness: number;
}> = [
  {
    id: 'fan-far-left',
    leftPct: -4,
    bottomPct: -2,
    heightPct: 50,
    flip: false,
    pushSign: 1,
    phase: 0.2,
    zClass: 'z-[18]',
    brightness: 0.88,
  },
  {
    id: 'fan-mid-left',
    leftPct: 12,
    bottomPct: -3,
    heightPct: 45,
    flip: true,
    pushSign: 1,
    phase: 1.5,
    zClass: 'z-[14]',
    brightness: 0.78,
  },
  {
    id: 'fan-back-center-l',
    leftPct: 33,
    bottomPct: 0,
    heightPct: 42,
    flip: false,
    pushSign: 0.4,
    phase: 2.3,
    zClass: 'z-[13]',
    brightness: 0.72,
  },
  {
    id: 'fan-back-center-r',
    leftPct: 56,
    bottomPct: 0,
    heightPct: 42,
    flip: true,
    pushSign: -0.4,
    phase: 3.1,
    zClass: 'z-[13]',
    brightness: 0.74,
  },
  {
    id: 'fan-mid-right',
    leftPct: 71,
    bottomPct: -3,
    heightPct: 46,
    flip: false,
    pushSign: -1,
    phase: 0.9,
    zClass: 'z-[14]',
    brightness: 0.8,
  },
  {
    id: 'fan-far-right',
    leftPct: 84,
    bottomPct: -2,
    heightPct: 50,
    flip: true,
    pushSign: -1,
    phase: 2.0,
    zClass: 'z-[18]',
    brightness: 0.9,
  },
];

// Cached data URLs for transparent studio cutouts and VolldepotA-stamped crowd fan
const cutoutCache = new Map<string, string>();

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function buildStudioCutout(img: HTMLImageElement, options?: { cropLeftRatio?: number; cropRightRatio?: number; logoImg?: HTMLImageElement }): string {
  const sx = Math.round(img.width * (options?.cropLeftRatio ?? 0));
  const sw = Math.round(img.width * ((options?.cropRightRatio ?? 1) - (options?.cropLeftRatio ?? 0)));
  const sy = 0;
  const sh = img.height;

  const targetH = 560;
  const scale = targetH / Math.max(1, sh);
  const w = Math.max(1, Math.round(sw * scale));
  const h = targetH;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return '';

  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);

  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;

  // Sample average flat studio gray background from upper corners
  const samplePixel = (px: number, py: number): [number, number, number] => {
    const i = (py * w + px) * 4;
    return [data[i], data[i + 1], data[i + 2]];
  };

  const corners = [
    samplePixel(4, 4),
    samplePixel(w - 5, 4),
    samplePixel(4, Math.min(h - 5, Math.round(h * 0.25))),
    samplePixel(w - 5, Math.min(h - 5, Math.round(h * 0.25))),
  ];
  const bgR = corners.reduce((s, c) => s + c[0], 0) / corners.length;
  const bgG = corners.reduce((s, c) => s + c[1], 0) / corners.length;
  const bgB = corners.reduce((s, c) => s + c[2], 0) / corners.length;

  const distToBg = (i: number) => {
    const dr = data[i] - bgR;
    const dg = data[i + 1] - bgG;
    const db = data[i + 2] - bgB;
    return Math.sqrt(dr * dr + dg * dg + db * db);
  };

  // Flood-fill from top, left, and right borders to strip only studio background
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const tryPush = (px: number, py: number) => {
    if (px < 0 || px >= w || py < 0 || py >= h) return;
    const idx = py * w + px;
    if (visited[idx]) return;
    const di = idx * 4;
    const r = data[di];
    const g = data[di + 1];
    const b = data[di + 2];
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const neutral = maxC - minC < 28;
    const d = distToBg(di);
    if (d < 44 || (neutral && d < 62 && r > 98)) {
      visited[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < w; x++) {
    tryPush(x, 0);
    tryPush(x, 1);
  }
  for (let y = 0; y < h; y++) {
    tryPush(0, y);
    tryPush(1, y);
    tryPush(w - 1, y);
    tryPush(w - 2, y);
  }

  while (head < tail) {
    const cur = queue[head++];
    const cx = cur % w;
    const cy = Math.floor(cur / w);
    tryPush(cx - 1, cy);
    tryPush(cx + 1, cy);
    tryPush(cx, cy - 1);
    tryPush(cx, cy + 1);
  }

  // Zero out visited background pixels and soften immediate 1px boundary rim
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const di = idx * 4;
      if (visited[idx]) {
        data[di + 3] = 0;
      } else {
        let touchesBg = false;
        if (x > 0 && visited[idx - 1]) touchesBg = true;
        else if (x < w - 1 && visited[idx + 1]) touchesBg = true;
        else if (y > 0 && visited[idx - w]) touchesBg = true;
        else if (y < h - 1 && visited[idx + w]) touchesBg = true;
        if (touchesBg) {
          const d = distToBg(di);
          if (d < 70) {
            data[di + 3] = Math.min(data[di + 3], 150);
          }
        }
      }
    }
  }

  // For the crowd metalhead, smoothly mask out stray left-side bystanders
  // so only the foreground black-clad long-haired VolldepotA fan remains.
  if (options?.cropLeftRatio && options.cropLeftRatio > 0) {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = y * w + x;
        const di = idx * 4;
        if (data[di + 3] === 0) continue;
        const nx = x / w;
        const ny = y / h;
        // Cleanly drop blurred background people peeking behind his left shoulder/arm
        if (nx < 0.14 && ny < 0.42) {
          data[di + 3] = 0;
        } else if (nx < 0.16 && ny > 0.30 && ny < 0.65) {
          // Keep his dark sleeve/black clothing, discard bright gray shirt behind him
          const lum = (data[di] + data[di + 1] + data[di + 2]) / 3;
          if (lum > 90 && data[di] - data[di + 2] < 18) {
            data[di + 3] = 0;
          }
        }
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);

  // Stamp the real uploaded metallic VOLLDEPOTA logo onto the crowd fan's black t-shirt
  if (options?.logoImg) {
    const logo = options.logoImg;
    const lw = Math.round(w * 0.48);
    const lh = Math.round(lw * (logo.height / Math.max(1, logo.width)));
    const lx = Math.round(w * 0.28);
    const ly = Math.round(h * 0.47);

    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = lw;
    tempCanvas.height = lh;
    const tCtx = tempCanvas.getContext('2d');
    if (tCtx) {
      // Crop tightly around the metallic wordmark band in the uploaded screenshot
      const lsy = Math.round(logo.height * 0.34);
      const lsh = Math.round(logo.height * 0.32);
      const drawH = Math.round(lw * (lsh / Math.max(1, logo.width)));
      tempCanvas.height = Math.max(16, drawH);
      tCtx.drawImage(logo, 0, lsy, logo.width, lsh, 0, 0, lw, drawH);
      const lData = tCtx.getImageData(0, 0, lw, drawH);
      const ld = lData.data;
      for (let i = 0; i < ld.length; i += 4) {
        const lum = Math.max(ld[i], ld[i + 1], ld[i + 2]);
        if (lum < 48) {
          ld[i + 3] = 0;
        } else {
          ld[i + 3] = Math.min(255, Math.round(((lum - 42) / 140) * 255));
        }
      }
      tCtx.putImageData(lData, 0, 0);

      ctx.save();
      ctx.globalAlpha = 0.96;
      ctx.drawImage(tempCanvas, lx, ly + Math.round((lh - drawH) * 0.15));
      ctx.restore();
    }
  }

  return canvas.toDataURL('image/png');
}

function getBalanceStatus(value: number): {
  label: string;
  barClass: string;
  textClass: string;
  badgeClass: string;
} {
  if (value <= 0) {
    return {
      label: 'En el suelo',
      barClass: 'bg-red-600',
      textClass: 'text-red-400',
      badgeClass: 'border-red-500/80 bg-red-950/90',
    };
  }
  if (value < 35) {
    return {
      label: '¡Se cae!',
      barClass: 'bg-red-500',
      textClass: 'text-red-300',
      badgeClass: 'border-red-400/80 bg-red-950/85 animate-pulse',
    };
  }
  if (value < 65) {
    return {
      label: 'Tambaleando',
      barClass: 'bg-amber-400',
      textClass: 'text-amber-300',
      badgeClass: 'border-amber-400/70 bg-black/85',
    };
  }
  return {
    label: 'Firme',
    barClass: 'bg-emerald-400',
    textClass: 'text-emerald-300',
    badgeClass: 'border-emerald-400/60 bg-black/85',
  };
}

interface SlayerConcertMinigameProps {
  locationName: string;
  timeLabel: string;
  targetSaves: number;
  beatIndex: number;
  isSnareHit: boolean;
  isMuted: boolean;
  onToggleMute: () => void;
  memberAppearance?: Record<BandMemberId, CharacterAppearance>;
  gestureMode?: SpeechGestureMode;
  onWin: () => void;
}

export const SlayerConcertMinigame: React.FC<SlayerConcertMinigameProps> = ({
  locationName,
  timeLabel,
  targetSaves,
  beatIndex,
  isSnareHit,
  isMuted,
  onToggleMute,
  memberAppearance = DEFAULT_CHARACTER_APPEARANCE,
  gestureMode = 'alternar',
  onWin,
}) => {
  const [phase, setPhase] = useState<MinigamePhase>('PLAYING');
  const [saves, setSaves] = useState(0);
  const [balances, setBalances] = useState<Record<SlayerId, number>>({
    tom: 92,
    kerry: 88,
    dave: 95,
  });
  const [fallenName, setFallenName] = useState<string | null>(null);
  const [crowdPush, setCrowdPush] = useState(0); // 0 = pushed back, 1 = slamming hard
  const [hitShake, setHitShake] = useState(false);
  const [callout, setCallout] = useState<string | null>(null);
  const [animTime, setAnimTime] = useState(0);
  const [slayerCutouts, setSlayerCutouts] = useState<Partial<Record<SlayerId, string>>>({});
  const [crowdCutout, setCrowdCutout] = useState<string | null>(null);

  const phaseRef = useRef<MinigamePhase>('PLAYING');
  const balancesRef = useRef<Record<SlayerId, number>>({ tom: 92, kerry: 88, dave: 95 });
  const savesRef = useRef(0);
  const pushWaveRef = useRef(0);
  const focusWaveIdxRef = useRef(0);
  const winFiredRef = useRef(false);
  const shakeTimerRef = useRef<number | null>(null);
  const calloutTimerRef = useRef<number | null>(null);
  const winTimerRef = useRef<number | null>(null);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    balancesRef.current = balances;
  }, [balances]);

  useEffect(() => {
    savesRef.current = saves;
  }, [saves]);

  // Pre-build clean studio cutouts for Tom, Kerry, Dave, and the black-clad VolldepotA crowd fan
  useEffect(() => {
    let cancelled = false;
    const prepareSprites = async () => {
      await Promise.all(
        SLAYER_MEMBERS.map(async (member) => {
          const cached = cutoutCache.get(member.photoUrl);
          if (cached) {
            if (!cancelled) {
              setSlayerCutouts((prev) => ({ ...prev, [member.id]: cached }));
            }
            return;
          }
          try {
            const img = await loadImage(member.photoUrl);
            const url = buildStudioCutout(img);
            if (url) {
              cutoutCache.set(member.photoUrl, url);
              if (!cancelled) {
                setSlayerCutouts((prev) => ({ ...prev, [member.id]: url }));
              }
            }
          } catch {
            // Fallback to original image if canvas cutout fails
          }
        })
      );

      const crowdCacheKey = `${CROWD_FAN_RAW_URL}::volldepota_v2`;
      const cachedCrowd = cutoutCache.get(crowdCacheKey);
      if (cachedCrowd) {
        if (!cancelled) setCrowdCutout(cachedCrowd);
        return;
      }

      try {
        const [fanImg, logoImg] = await Promise.all([
          loadImage(CROWD_FAN_RAW_URL),
          loadImage(VOLLDEPOTA_LOGO_URL),
        ]);
        const url = buildStudioCutout(fanImg, {
          cropLeftRatio: 0.16,
          cropRightRatio: 0.94,
          logoImg,
        });
        if (url) {
          cutoutCache.set(crowdCacheKey, url);
          if (!cancelled) setCrowdCutout(url);
        }
      } catch {
        // Fallback handled in render
      }
    };

    void prepareSprites();
    return () => {
      cancelled = true;
    };
  }, []);

  // Ensure the uploaded song plays while inside the concert minigame
  useEffect(() => {
    thrashSynth.startFullSong(0.58, true);
    return () => {
      thrashSynth.stopFullSong(false);
    };
  }, []);

  // Clean up transient timers on unmount
  useEffect(() => {
    return () => {
      if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
      if (calloutTimerRef.current !== null) window.clearTimeout(calloutTimerRef.current);
      if (winTimerRef.current !== null) window.clearTimeout(winTimerRef.current);
    };
  }, []);

  // Smooth 60fps animation clock for band headbanging & pushing fans
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let rafId = 0;
    const start = performance.now();
    const tick = (now: number) => {
      setAnimTime((now - start) / 1000);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  // Crowd surge loop: pushes Tom, Kerry, and Dave steadily downward in rhythmic waves
  useEffect(() => {
    if (phase !== 'PLAYING') return;

    let tickCount = 0;
    const intervalId = window.setInterval(() => {
      if (phaseRef.current !== 'PLAYING') return;
      tickCount += 1;
      if (tickCount % 16 === 0) {
        focusWaveIdxRef.current = (focusWaveIdxRef.current + 1) % 3;
      }

      // Give players a tiny 0.7s grace period right at start before shoves intensify
      const ramp = Math.min(1.0, tickCount / 18);
      const wavePulse = 0.65 + 0.55 * Math.abs(Math.sin(tickCount * 0.24));
      pushWaveRef.current = Math.min(1, pushWaveRef.current + 0.045 * wavePulse);
      setCrowdPush(pushWaveRef.current);

      const focusedId = SLAYER_MEMBERS[focusWaveIdxRef.current].id;
      const cur = balancesRef.current;
      const next: Record<SlayerId, number> = { ...cur };

      let fell: SlayerMemberMeta | null = null;
      for (const m of SLAYER_MEMBERS) {
        const pressure = (m.id === focusedId ? 1.55 : 0.85) * wavePulse * ramp;
        next[m.id] = Math.max(0, Number((cur[m.id] - pressure).toFixed(1)));
        if (next[m.id] <= 0 && !fell) {
          fell = m;
        }
      }

      balancesRef.current = next;
      setBalances(next);

      if (fell) {
        phaseRef.current = 'GAME_OVER';
        setPhase('GAME_OVER');
        setFallenName(fell.name);
        setCallout(`¡${fell.name} al suelo!`);
        thrashSynth.playBadChord();
      }
    }, 110);

    return () => window.clearInterval(intervalId);
  }, [phase]);

  const showTempCallout = useCallback((text: string) => {
    setCallout(text);
    if (calloutTimerRef.current !== null) window.clearTimeout(calloutTimerRef.current);
    calloutTimerRef.current = window.setTimeout(() => {
      setCallout(null);
    }, 650);
  }, []);

  const triggerHitShake = useCallback(() => {
    setHitShake(true);
    if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
    shakeTimerRef.current = window.setTimeout(() => {
      setHitShake(false);
    }, 140);
  }, []);

  const handleHoldSlayer = useCallback(
    (targetMember?: SlayerId) => {
      if (phaseRef.current !== 'PLAYING') return;

      // Ensure song starts if browser blocked initial autoplay before first user click
      if (!isMuted) {
        thrashSynth.startFullSong(0.58, false);
      }

      thrashSynth.playVinylSmash();
      triggerHitShake();

      // Push the black-clad crowd back sharply
      pushWaveRef.current = Math.max(0, pushWaveRef.current - 0.36);
      setCrowdPush(pushWaveRef.current);

      const cur = balancesRef.current;
      // Pick either clicked member or whoever is lowest right now for priority rescue
      let priority: SlayerId = targetMember ?? 'tom';
      if (!targetMember) {
        let lowest = cur.tom;
        priority = 'tom';
        if (cur.kerry < lowest) {
          lowest = cur.kerry;
          priority = 'kerry';
        }
        if (cur.dave < lowest) {
          priority = 'dave';
        }
      }

      const nextBalances: Record<SlayerId, number> = {
        tom: Math.min(100, cur.tom + (priority === 'tom' ? 25 : 13)),
        kerry: Math.min(100, cur.kerry + (priority === 'kerry' ? 25 : 13)),
        dave: Math.min(100, cur.dave + (priority === 'dave' ? 25 : 13)),
      };
      balancesRef.current = nextBalances;
      setBalances(nextBalances);

      const nextSaves = Math.min(targetSaves, savesRef.current + 1);
      savesRef.current = nextSaves;
      setSaves(nextSaves);

      if (nextSaves >= targetSaves) {
        phaseRef.current = 'VICTORY';
        setPhase('VICTORY');
        pushWaveRef.current = 0;
        setCrowdPush(0);
        setCallout('¡Slayer sigue en pie!');
        setBalances({ tom: 100, kerry: 100, dave: 100 });
        balancesRef.current = { tom: 100, kerry: 100, dave: 100 };

        if (!winFiredRef.current) {
          winFiredRef.current = true;
          winTimerRef.current = window.setTimeout(() => {
            onWin();
          }, 1250);
        }
      } else {
        const phrases = ['¡Aguanta!', '¡Firme!', '¡Atrás!', '¡Arriba Slayer!'];
        const pick = targetMember
          ? `¡${SLAYER_MEMBERS.find((m) => m.id === targetMember)?.name.split(' ')[0]} firme!`
          : phrases[nextSaves % phrases.length];
        showTempCallout(pick);
      }
    },
    [isMuted, onWin, showTempCallout, targetSaves, triggerHitShake]
  );

  const handleRetry = useCallback(() => {
    if (winTimerRef.current !== null) {
      window.clearTimeout(winTimerRef.current);
      winTimerRef.current = null;
    }
    winFiredRef.current = false;
    phaseRef.current = 'PLAYING';
    savesRef.current = 0;
    pushWaveRef.current = 0;
    focusWaveIdxRef.current = 0;
    const resetBalances = { tom: 94, kerry: 90, dave: 96 };
    balancesRef.current = resetBalances;
    setBalances(resetBalances);
    setSaves(0);
    setCrowdPush(0);
    setFallenName(null);
    setCallout(null);
    setPhase('PLAYING');
    if (!isMuted) {
      thrashSynth.startFullSong(0.58, false);
    }
  }, [isMuted]);

  // Allow pressing Spacebar to hold Slayer upright
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        e.preventDefault();
        if (phaseRef.current === 'PLAYING') {
          handleHoldSlayer();
        } else if (phaseRef.current === 'GAME_OVER') {
          handleRetry();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleHoldSlayer, handleRetry]);

  const progressPct = Math.min(100, Math.round((saves / Math.max(1, targetSaves)) * 100));
  const lowestBalance = Math.min(balances.tom, balances.kerry, balances.dave);

  return (
    <div className="w-full overflow-hidden rounded-lg border border-red-500/40 bg-[#07080C] shadow-2xl">
      {/* Top Concert Bar */}
      <div className="bg-[#0F1117] border-b border-white/10 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-200">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <Flame className="w-3.5 h-3.5 text-red-500 shrink-0" />
          <span className="font-semibold text-amber-400 truncate">{locationName}</span>
          <span aria-hidden="true" className="text-zinc-600">·</span>
          <span className="font-mono-tab text-zinc-300 whitespace-nowrap">{timeLabel}</span>
          <span aria-hidden="true" className="text-zinc-600 hidden sm:inline">·</span>
          <span className="inline-flex items-center gap-1.5 text-emerald-300 whitespace-nowrap">
            <Music className="w-3.5 h-3.5" />
            En directo: canción subida
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleMute}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border border-white/15 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {isMuted ? (
            <>
              <VolumeX className="w-3.5 h-3.5 text-red-400" />
              Activar canción
            </>
          ) : (
            <>
              <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
              Silenciar
            </>
          )}
        </button>
      </div>

      {/* Hold Progress & Primary Action Bar */}
      <div className="bg-[#161015] border-b border-red-500/30 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-semibold text-zinc-100">
            Aguanta el empuje del público para que Slayer no caiga al suelo
          </span>
          <div className="w-36 sm:w-44 h-2.5 bg-zinc-900 border border-white/10 rounded overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-red-600 via-amber-400 to-emerald-400 transition-transform duration-150 origin-left"
              style={{
                width: '100%',
                transform: `scaleX(${progressPct / 100})`,
              }}
            />
          </div>
          <span className="font-mono-tab text-[11px] font-semibold text-amber-300 whitespace-nowrap">
            {saves} / {targetSaves} empujones
          </span>
        </div>

        <button
          type="button"
          disabled={phase !== 'PLAYING'}
          onClick={() => handleHoldSlayer()}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-display tracking-wider uppercase bg-red-600 hover:bg-red-500 disabled:bg-zinc-700 text-white border border-red-300/50 rounded shadow-lg whitespace-nowrap shrink-0 transition-transform active:scale-95 cursor-pointer disabled:cursor-default"
        >
          <Shield className="w-4 h-4" />
          ¡Sostener a Slayer!
        </button>
      </div>

      {/* 16:9 Live Concert Stage + Front-Row Slayer Pit */}
      <div
        className={`relative w-full aspect-video overflow-hidden bg-[#07080C] select-none ${
          hitShake ? 'thrash-shake-active' : ''
        }`}
      >
        {/* Concert Stage Photo Backdrop */}
        <img
          src={CONCERT_BACKDROP_URL}
          alt="Escenario del concierto de VolldepotA"
          className="absolute inset-0 w-full h-full object-cover"
        />

        {/* Animated crimson/amber concert spotlight beams & snare pulse */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse at 25% 12%, rgba(220,38,38,0.34) 0%, transparent 46%), radial-gradient(ellipse at 75% 12%, rgba(245,158,11,0.30) 0%, transparent 46%), linear-gradient(to top, rgba(4,5,8,0.92) 0%, rgba(8,8,12,0.28) 46%, rgba(4,5,8,0.52) 100%)',
            opacity: isSnareHit || beatIndex % 8 === 0 ? 1 : 0.76,
          }}
        />

        {/* Subtle Glowing VolldepotA Stage Backdrop Wordmark */}
        <div className="pointer-events-none absolute inset-x-0 top-[6%] flex justify-center z-[5]">
          <img
            src={VOLLDEPOTA_LOGO_URL}
            alt="VolldepotA en directo"
            className="h-6 sm:h-9 md:h-11 object-contain mix-blend-lighten opacity-90 drop-shadow-[0_0_16px_rgba(220,38,38,0.85)]"
          />
        </div>

        {/* UPPER STAGE: Iker, Oihan & Boni playing live (arms remain static per config rule) */}
        <div className="pointer-events-none absolute inset-x-0 top-[14%] h-[42%] flex items-end justify-center gap-3 sm:gap-8 px-6 z-[8]">
          {BAND_ORDER.map((memberId, idx) => {
            const member = PROTAGONIST_CAST[memberId];
            const phaseOffset = idx * 1.9;
            const bounceY = -Math.abs(Math.sin(animTime * 8.2 + phaseOffset)) * 7 - (isSnareHit ? 3 : 0);
            const swayX = Math.sin(animTime * 4.4 + phaseOffset) * 5;
            const tilt = Math.sin(animTime * 6.0 + phaseOffset) * 3.2;
            const singingMouth =
              phase === 'PLAYING' || phase === 'VICTORY'
                ? 0.22 + 0.58 * Math.abs(Math.sin(animTime * 11 + phaseOffset))
                : 0;

            return (
              <div
                key={memberId}
                className="relative h-full aspect-[3/4] flex flex-col items-center justify-end"
                style={{
                  transform: `translate3d(${swayX.toFixed(1)}px, ${bounceY.toFixed(1)}px, 0) rotate(${tilt.toFixed(2)}deg)`,
                  transformOrigin: '50% 85%',
                }}
              >
                <TransparentActor
                  src={member.photoUrl}
                  alt={member.name}
                  mouthOpen={singingMouth}
                  mouthPos={MOUTH_POSITIONS[memberId]}
                  shirtId={memberAppearance[memberId]?.shirtId}
                  bulgeSize={memberAppearance[memberId]?.bulgeSize}
                  gestureMode={gestureMode}
                  isGesturing={false}
                  className="drop-shadow-[0_8px_16px_rgba(0,0,0,0.9)]"
                />
                <span className="sr-only">{member.name}</span>
              </div>
            );
          })}
        </div>

        {/* Stage front monitor glow + metal barricade rail separating band & crowd */}
        <div className="pointer-events-none absolute inset-x-0 top-[53%] h-[6%] bg-gradient-to-b from-black/30 via-zinc-900/75 to-black/85 border-y border-zinc-500/40 z-[11] flex items-center justify-around px-6">
          {[0, 1, 2, 3, 4].map((idx) => (
            <span
              key={idx}
              className="text-[8px] sm:text-[9px] font-display tracking-[0.25em] text-zinc-400/80 uppercase"
            >
              {idx === 2 ? 'VOLLDEPOTA · LIVE' : '////'}
            </span>
          ))}
        </div>

        {/* Small compact stage-edge name labels for the band above barricade */}
        <div className="pointer-events-none absolute inset-x-0 top-[49.5%] flex justify-center gap-6 sm:gap-14 z-[12]">
          {BAND_ORDER.map((id) => (
            <span
              key={id}
              className="px-2 py-0.5 rounded bg-black/80 border border-amber-400/40 text-[9px] sm:text-[10px] font-semibold text-amber-300"
            >
              {PROTAGONIST_CAST[id].name.split(' ')[0]}
            </span>
          ))}
        </div>

        {/* SURGING AUDIENCE: Long-haired metalheads in black with VolldepotA shirts pushing toward Slayer */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[52%] overflow-hidden">
          {CROWD_SPECTATORS.map((fan) => {
            const surgePx =
              phase === 'VICTORY'
                ? -fan.pushSign * 14
                : fan.pushSign * (6 + crowdPush * 34 + Math.sin(animTime * 6.4 + fan.phase) * 6);
            const bounceY = Math.abs(Math.sin(animTime * 7.6 + fan.phase)) * -6;
            const leanDeg =
              phase === 'VICTORY'
                ? -fan.pushSign * 4
                : fan.pushSign * (4 + crowdPush * 11 + Math.sin(animTime * 5.2 + fan.phase) * 2.5);

            return (
              <div
                key={fan.id}
                className={`absolute ${fan.zClass}`}
                style={{
                  left: `${fan.leftPct}%`,
                  bottom: `${fan.bottomPct}%`,
                  height: `${fan.heightPct + 42}%`,
                  transform: `translate3d(${surgePx.toFixed(1)}px, ${bounceY.toFixed(1)}px, 0) rotate(${leanDeg.toFixed(1)}deg)`,
                  transformOrigin: '50% 95%',
                  filter: `brightness(${fan.brightness}) contrast(1.08)`,
                }}
              >
                {crowdCutout ? (
                  <img
                    src={crowdCutout}
                    alt="Público de negro con camiseta de VolldepotA"
                    className="h-full w-auto max-w-none object-contain drop-shadow-[0_10px_18px_rgba(0,0,0,0.95)]"
                    style={{
                      transform: fan.flip ? 'scaleX(-1)' : undefined,
                    }}
                  />
                ) : (
                  <div className="w-24 h-36 rounded-t-full bg-zinc-950/90 border border-white/10" />
                )}
              </div>
            );
          })}
        </div>

        {/* FRONT ROW: Slayer (Tom Araya, Kerry King, Dave Lombardo) right near the stage */}
        <div className="absolute inset-x-0 bottom-[6%] h-[42%] flex items-end justify-center gap-3 sm:gap-9 px-10 sm:px-20 z-[22]">
          {SLAYER_MEMBERS.map((member, idx) => {
            const val = balances[member.id];
            const status = getBalanceStatus(val);
            const instability = Math.max(0, 1 - val / 100);
            const wobble =
              phase === 'VICTORY'
                ? 0
                : Math.sin(animTime * (6.5 + instability * 8) + idx * 1.7) * (2.5 + instability * 9);
            const fallAngle =
              val <= 0
                ? member.tiltDir * 68
                : member.tiltDir * instability * 28 + wobble;
            const dropY = val <= 0 ? 52 : instability * 22;
            const pushX =
              val <= 0
                ? member.tiltDir * 24
                : Math.sin(animTime * 4.8 + idx) * (2 + instability * 8);
            const imgSrc = slayerCutouts[member.id] ?? member.photoUrl;

            return (
              <button
                key={member.id}
                type="button"
                disabled={phase !== 'PLAYING'}
                onClick={() => handleHoldSlayer(member.id)}
                title={`Ayudar a sostener a ${member.name}`}
                className="relative h-full aspect-[3/4] flex flex-col items-center justify-end cursor-pointer disabled:cursor-default focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-lg"
                style={{
                  transform: `translate3d(${pushX.toFixed(1)}px, ${dropY.toFixed(1)}px, 0) rotate(${fallAngle.toFixed(1)}deg)`,
                  transformOrigin: '50% 96%',
                  transition: val <= 0 ? 'transform 360ms ease-in' : 'transform 110ms ease-out',
                }}
              >
                <img
                  src={imgSrc}
                  alt={member.name}
                  className={`h-full w-auto object-contain select-none ${
                    val < 35
                      ? 'drop-shadow-[0_0_18px_rgba(220,38,38,0.9)]'
                      : 'drop-shadow-[0_10px_20px_rgba(0,0,0,0.95)]'
                  }`}
                />
              </button>
            );
          })}
        </div>

        {/* Fixed Upright Balance Meters for Tom, Kerry & Lombardo at bottom edge */}
        <div className="pointer-events-none absolute inset-x-2 sm:inset-x-6 bottom-1.5 grid grid-cols-3 gap-2 sm:gap-4 z-[28]">
          {SLAYER_MEMBERS.map((member) => {
            const val = balances[member.id];
            const status = getBalanceStatus(val);
            return (
              <div
                key={member.id}
                className={`rounded px-2 py-1 border ${status.badgeClass} backdrop-blur-sm`}
              >
                <div className="flex items-center justify-between gap-1 text-[10px] sm:text-xs leading-tight">
                  <span className="font-bold text-zinc-100 truncate">
                    {member.name}
                  </span>
                  <span className={`font-semibold whitespace-nowrap ${status.textClass}`}>
                    {status.label}
                  </span>
                </div>
                <div className="mt-1 h-1.5 w-full rounded bg-zinc-800 overflow-hidden">
                  <div
                    className={`h-full ${status.barClass} transition-transform duration-100 origin-left`}
                    style={{
                      width: '100%',
                      transform: `scaleX(${Math.max(0, Math.min(1, val / 100))})`,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Temporary Punchy Action Callout */}
        {callout && phase === 'PLAYING' && (
          <div className="pointer-events-none absolute inset-x-0 top-3 flex justify-center z-[30]">
            <span className="px-4 py-1 rounded bg-red-700/95 border border-amber-300/70 font-display text-base sm:text-xl tracking-wider text-amber-200 shadow-xl">
              {callout}
            </span>
          </div>
        )}

        {/* Danger Rim Vignette when any Slayer member is close to falling */}
        {phase === 'PLAYING' && lowestBalance < 38 && (
          <div
            className="pointer-events-none absolute inset-0 z-[26]"
            style={{
              boxShadow: 'inset 0 0 60px rgba(220,38,38,0.65)',
            }}
          />
        )}

        {/* Film grain */}
        <div className="pointer-events-none absolute inset-0 film-grain-overlay opacity-55 z-[25]" />

        {/* VICTORY Overlay */}
        {phase === 'VICTORY' && (
          <div className="absolute inset-0 z-[35] bg-black/60 backdrop-blur-[2px] flex flex-col items-center justify-center p-4 text-center">
            <h3 className="font-display text-2xl sm:text-4xl tracking-wider text-amber-300 drop-shadow-[0_2px_12px_rgba(245,158,11,0.75)]">
              ¡SLAYER SIGUE EN PIE!
            </h3>
            <p className="mt-2 text-sm sm:text-base text-zinc-100 max-w-md">
              Habéis aguantado el empuje del público de negro y Tom Araya, Kerry King y Lombardo os aplauden desde la valla.
            </p>
            <button
              type="button"
              onClick={onWin}
              className="mt-4 px-5 py-2 text-xs sm:text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded border border-emerald-300/50 cursor-pointer"
            >
              Continuar aventura
            </button>
          </div>
        )}

        {/* GAME OVER Overlay */}
        {phase === 'GAME_OVER' && (
          <div className="absolute inset-0 z-[35] bg-black/75 backdrop-blur-[2px] flex flex-col items-center justify-center p-4 text-center">
            <h3 className="font-display text-2xl sm:text-4xl tracking-wider text-red-400">
              ¡{fallenName ?? 'SLAYER'} SE HA CAÍDO!
            </h3>
            <p className="mt-2 text-sm text-zinc-200 max-w-md">
              La avalancha de fans con camisetas de VolldepotA les ha tirado al suelo. ¡Pulsa más rápido para mantenerlos en pie!
            </p>
            <button
              type="button"
              onClick={handleRetry}
              className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 text-sm font-display tracking-wider uppercase bg-red-600 hover:bg-red-500 text-white rounded border border-red-300/50 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Reintentar
            </button>
          </div>
        )}
      </div>

      {/* Bottom Interactive Tap Strip */}
      <div className="bg-[#0F1117] border-t border-white/10 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-300">
        <span>
          Pulsa <strong className="text-amber-300">«¡Sostener a Slayer!»</strong>, la barra <strong className="text-amber-300">Espacio</strong> o haz clic directo sobre Tom, Kerry o Lombardo.
        </span>
        <span className="text-zinc-400">
          Primera fila: Tom Araya, Kerry King y Dave Lombardo
        </span>
      </div>
    </div>
  );
};
