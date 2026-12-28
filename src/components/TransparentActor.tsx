import React, { useEffect, useState } from 'react';
import {
  ACTOR_BODY_CALIBRATION,
  DEFAULT_SHIRT_BY_MEMBER,
  PHOTO_URL_TO_MEMBER,
  SHIRT_MAP,
} from '../data/characterAppearance';
import type {
  BandMemberId,
  BulgeSizeId,
  ShirtId,
  SpeechGestureMode,
} from '../types/game';

type ArmPoseMask = 'normal' | 'tuck_both' | 'tuck_right';

interface ArmSpritesBundle {
  leftArmUrl: string;
  rightArmUrl: string;
  leftBox: { leftPct: number; topPct: number; widthPct: number; heightPct: number };
  rightBox: { leftPct: number; topPct: number; widthPct: number; heightPct: number };
}

const cutoutCache = new Map<string, string>();
const pendingCutouts = new Map<string, Promise<string>>();
const armSpritesCache = new Map<BandMemberId, Promise<ArmSpritesBundle | null>>();
const loadedImageCache = new Map<string, Promise<HTMLImageElement | null>>();
const shirtGraphicCache = new Map<ShirtId, Promise<HTMLCanvasElement | null>>();

function loadImageOnce(url: string): Promise<HTMLImageElement | null> {
  const existing = loadedImageCache.get(url);
  if (existing) return existing;

  const p = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
  loadedImageCache.set(url, p);
  return p;
}

function getShirtGraphicCanvas(shirtId: ShirtId): Promise<HTMLCanvasElement | null> {
  const cached = shirtGraphicCache.get(shirtId);
  if (cached) return cached;

  const task = (async (): Promise<HTMLCanvasElement | null> => {
    const spec = SHIRT_MAP[shirtId];
    if (!spec) return null;
    const img = await loadImageOnce(spec.sourceUrl);
    if (!img) return null;

    const sx = Math.round(img.width * spec.crop.x);
    const sy = Math.round(img.height * spec.crop.y);
    const sw = Math.max(8, Math.round(img.width * spec.crop.w));
    const sh = Math.max(8, Math.round(img.height * spec.crop.h));

    const canvas = document.createElement('canvas');
    canvas.width = sw;
    canvas.height = sh;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
    const imageData = ctx.getImageData(0, 0, sw, sh);
    const data = imageData.data;

    if (shirtId === 'volldepota_logo' || shirtId === 'volldepota_emblema') {
      const totalPx = sw * sh;
      const isMatteBg = (idx: number): boolean => {
        const p = idx * 4;
        const r = data[p];
        const g = data[p + 1];
        const b = data[p + 2];
        const max = r > g ? (r > b ? r : b) : g > b ? g : b;
        const min = r < g ? (r < b ? r : b) : g < b ? g : b;
        const lum = (r + g + b) / 3;
        return lum <= 36 && max - min <= 11;
      };

      const bgMask = new Uint8Array(totalPx);
      const visited = new Uint8Array(totalPx);
      const queue = new Int32Array(totalPx);

      const floodDark = (seeds: number[], minCompSize: number) => {
        let head = 0;
        let tail = 0;
        const comp: number[] = [];
        for (const s of seeds) {
          if (!visited[s] && isMatteBg(s)) {
            visited[s] = 1;
            queue[tail++] = s;
          }
        }
        while (head < tail) {
          const curr = queue[head++];
          comp.push(curr);
          const x = curr % sw;
          const y = (curr - x) / sw;
          if (x > 0 && !visited[curr - 1] && isMatteBg(curr - 1)) {
            visited[curr - 1] = 1;
            queue[tail++] = curr - 1;
          }
          if (x < sw - 1 && !visited[curr + 1] && isMatteBg(curr + 1)) {
            visited[curr + 1] = 1;
            queue[tail++] = curr + 1;
          }
          if (y > 0 && !visited[curr - sw] && isMatteBg(curr - sw)) {
            visited[curr - sw] = 1;
            queue[tail++] = curr - sw;
          }
          if (y < sh - 1 && !visited[curr + sw] && isMatteBg(curr + sw)) {
            visited[curr + sw] = 1;
            queue[tail++] = curr + sw;
          }
        }
        if (comp.length >= minCompSize) {
          for (let i = 0; i < comp.length; i++) {
            bgMask[comp[i]] = 1;
          }
        }
      };

      const borderSeeds: number[] = [];
      for (let x = 0; x < sw; x++) {
        borderSeeds.push(x, (sh - 1) * sw + x);
      }
      for (let y = 1; y < sh - 1; y++) {
        borderSeeds.push(y * sw, y * sw + (sw - 1));
      }
      floodDark(borderSeeds, 1);

      // Enclosed matte holes (inside A, O, P, or inner circle of V/A emblem)
      for (let y = 2; y < sh - 2; y += 2) {
        for (let x = 2; x < sw - 2; x += 2) {
          const idx = y * sw + x;
          if (visited[idx]) continue;
          const p = idx * 4;
          const r = data[p];
          const g = data[p + 1];
          const b = data[p + 2];
          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          const lum = (r + g + b) / 3;
          if (lum <= 30 && max - min <= 8) {
            floodDark([idx], 12);
          }
        }
      }

      for (let idx = 0; idx < totalPx; idx++) {
        const p = idx * 4;
        if (bgMask[idx]) {
          data[p + 3] = 0;
          continue;
        }
        const x = idx % sw;
        const y = (idx - x) / sw;
        let bgN = 0;
        if (x > 0 && bgMask[idx - 1]) bgN++;
        if (x < sw - 1 && bgMask[idx + 1]) bgN++;
        if (y > 0 && bgMask[idx - sw]) bgN++;
        if (y < sh - 1 && bgMask[idx + sw]) bgN++;
        if (bgN > 0) {
          data[p + 3] = bgN >= 2 ? 125 : 205;
        }
      }
    } else {
      for (let y = 0; y < sh; y++) {
        const ny = y / (sh - 1 || 1);
        const edgeY = Math.min(ny, 1 - ny) / 0.08;
        const edgeYAlpha = Math.max(0, Math.min(1, edgeY));

        for (let x = 0; x < sw; x++) {
          const nx = x / (sw - 1 || 1);
          const edgeX = Math.min(nx, 1 - nx) / 0.07;
          const edgeAlpha = Math.min(edgeYAlpha, Math.max(0, Math.min(1, edgeX)));

          const p = (y * sw + x) * 4;
          const r = data[p];
          const g = data[p + 1];
          const b = data[p + 2];
          const max = r > g ? (r > b ? r : b) : g > b ? g : b;
          const min = r < g ? (r < b ? r : b) : g < b ? g : b;
          const lum = (r + g + b) / 3;
          const chroma = max - min;

          let lumAlpha = 1;
          if (lum < 26 && chroma < 18) {
            lumAlpha = 0;
          } else if (lum < 48 && chroma < 24) {
            lumAlpha = (lum - 26) / 22;
          }

          const finalAlpha = Math.round(255 * Math.max(0, Math.min(1, lumAlpha * edgeAlpha)));
          data[p + 3] = finalAlpha;
        }
      }
    }

    ctx.putImageData(imageData, 0, 0);
    return canvas;
  })();

  shirtGraphicCache.set(shirtId, task);
  return task;
}

function detectBackgroundMask(
  data: Uint8ClampedArray,
  targetW: number,
  targetH: number
): Uint8Array {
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
    const x = idx % targetW;
    const y = (idx - x) / targetW;
    const inThighGap =
      y >= targetH * 0.44 &&
      y <= targetH * 0.88 &&
      x >= targetW * 0.36 &&
      x <= targetW * 0.64;
    if (inThighGap) {
      return chroma <= 7 && lum >= 142;
    }
    if (y < targetH * 0.75) {
      return chroma <= 7 && lum >= 174;
    }
    return chroma <= 8 && lum >= 140;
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

  // Fine scan for enclosed gaps between legs/crotch/straps (including small pockets < 350px)
  for (let y = Math.floor(targetH * 0.44); y < Math.floor(targetH * 0.88); y += 2) {
    for (let x = Math.floor(targetW * 0.36); x < Math.floor(targetW * 0.64); x += 2) {
      const idx = y * targetW + x;
      if (visited[idx]) continue;
      const p = idx * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const lum = (r + g + b) / 3;
      if (max - min <= 7 && lum >= 144) {
        floodFromSeeds([idx], 20);
      }
    }
  }

  // Broader scan for any trapped arm-to-torso gaps
  for (let y = Math.floor(targetH * 0.25); y < Math.floor(targetH * 0.92); y += 4) {
    for (let x = Math.floor(targetW * 0.16); x < Math.floor(targetW * 0.84); x += 4) {
      const idx = y * targetW + x;
      if (visited[idx]) continue;
      const p = idx * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const lum = (r + g + b) / 3;
      if (max - min <= 7 && lum >= 174) {
        floodFromSeeds([idx], 70);
      }
    }
  }

  return isBg;
}

function getRealArmSprites(src: string, memberId: BandMemberId): Promise<ArmSpritesBundle | null> {
  const cached = armSpritesCache.get(memberId);
  if (cached) return cached;

  const task = (async (): Promise<ArmSpritesBundle | null> => {
    try {
      const img = await loadImageOnce(src);
      if (!img) return null;

      const targetW = 540;
      const targetH = Math.round((img.height / img.width) * targetW) || 720;
      const fullCanvas = document.createElement('canvas');
      fullCanvas.width = targetW;
      fullCanvas.height = targetH;
      const fullCtx = fullCanvas.getContext('2d');
      if (!fullCtx) return null;

      fullCtx.drawImage(img, 0, 0, targetW, targetH);
      const fullData = fullCtx.getImageData(0, 0, targetW, targetH);
      const isBg = detectBackgroundMask(fullData.data, targetW, targetH);
      const cal = ACTOR_BODY_CALIBRATION[memberId];

      // Remove studio background cleanly from full image before cropping arms
      const px = fullData.data;
      const total = targetW * targetH;
      for (let idx = 0; idx < total; idx++) {
        const p = idx * 4;
        if (isBg[idx]) {
          px[p + 3] = 0;
          continue;
        }
        const x = idx % targetW;
        const y = (idx - x) / targetW;
        let bgN = 0;
        if (x > 0 && isBg[idx - 1]) bgN++;
        if (x < targetW - 1 && isBg[idx + 1]) bgN++;
        if (y > 0 && isBg[idx - targetW]) bgN++;
        if (y < targetH - 1 && isBg[idx + targetW]) bgN++;
        if (bgN > 0) {
          px[p + 3] = bgN >= 2 ? 130 : 205;
          const edgeLum = (px[p] + px[p + 1] + px[p + 2]) / 3;
          const dim = edgeLum > 140 ? 0.94 : 0.85;
          px[p] = Math.round(px[p] * dim);
          px[p + 1] = Math.round(px[p + 1] * dim);
          px[p + 2] = Math.round(px[p + 2] * dim);
        }
      }
      fullCtx.putImageData(fullData, 0, 0);

      const cropArm = (xStartNorm: number, xEndNorm: number, yStartNorm: number, yEndNorm: number) => {
        const sx = Math.max(0, Math.round(xStartNorm * targetW));
        const sy = Math.max(0, Math.round(yStartNorm * targetH));
        const sw = Math.max(10, Math.round((xEndNorm - xStartNorm) * targetW));
        const sh = Math.max(10, Math.round((yEndNorm - yStartNorm) * targetH));

        const armCanvas = document.createElement('canvas');
        armCanvas.width = sw;
        armCanvas.height = sh;
        const armCtx = armCanvas.getContext('2d');
        if (!armCtx) return '';

        armCtx.drawImage(fullCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
        const armImg = armCtx.getImageData(0, 0, sw, sh);
        const ad = armImg.data;
        // Soft round feather at top shoulder cap so arm blends seamlessly at sleeve cuff
        const capH = Math.max(6, Math.round(sh * 0.12));
        for (let y = 0; y < capH; y++) {
          const factor = y / capH;
          for (let x = 0; x < sw; x++) {
            const idx = (y * sw + x) * 4;
            ad[idx + 3] = Math.round(ad[idx + 3] * factor);
          }
        }
        armCtx.putImageData(armImg, 0, 0);
        return armCanvas.toDataURL('image/png');
      };

      const lx0 = 0.22;
      const lx1 = cal.leftArmCut.xMax;
      const ly0 = Math.max(0.24, cal.leftArmCut.yMin - 0.025);
      const ly1 = 0.605;

      const rx0 = cal.rightArmCut.xMin;
      const rx1 = 0.79;
      const ry0 = Math.max(0.24, cal.rightArmCut.yMin - 0.025);
      const ry1 = 0.605;

      return {
        leftArmUrl: cropArm(lx0, lx1, ly0, ly1),
        rightArmUrl: cropArm(rx0, rx1, ry0, ry1),
        leftBox: {
          leftPct: lx0 * 100,
          topPct: ly0 * 100,
          widthPct: (lx1 - lx0) * 100,
          heightPct: (ly1 - ly0) * 100,
        },
        rightBox: {
          leftPct: rx0 * 100,
          topPct: ry0 * 100,
          widthPct: (rx1 - rx0) * 100,
          heightPct: (ry1 - ry0) * 100,
        },
      };
    } catch {
      return null;
    }
  })();

  armSpritesCache.set(memberId, task);
  return task;
}

function applyShirtSwapOnCanvas(
  ctx: CanvasRenderingContext2D,
  targetW: number,
  targetH: number,
  memberId: BandMemberId,
  shirtCanvas: HTMLCanvasElement,
  shirtId: ShirtId
) {
  const cal = ACTOR_BODY_CALIBRATION[memberId];
  const imgData = ctx.getImageData(0, 0, targetW, targetH);
  const data = imgData.data;

  const sx0 = Math.round(cal.fabricSampleBox.x * targetW);
  const sy0 = Math.round(cal.fabricSampleBox.y * targetH);
  const sw0 = Math.max(4, Math.round(cal.fabricSampleBox.w * targetW));
  const sh0 = Math.max(4, Math.round(cal.fabricSampleBox.h * targetH));

  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let count = 0;
  for (let y = sy0; y < sy0 + sh0; y++) {
    for (let x = sx0; x < sx0 + sw0; x++) {
      const p = (y * targetW + x) * 4;
      const lum = (data[p] + data[p + 1] + data[p + 2]) / 3;
      if (lum < 58) {
        sumR += data[p];
        sumG += data[p + 1];
        sumB += data[p + 2];
        count++;
      }
    }
  }
  const baseR = count > 0 ? sumR / count : 24;
  const baseG = count > 0 ? sumG / count : 24;
  const baseB = count > 0 ? sumB / count : 26;

  const ex0 = Math.round(cal.eraseBox.x * targetW);
  const ey0 = Math.round(cal.eraseBox.y * targetH);
  const ew = Math.round(cal.eraseBox.w * targetW);
  const eh = Math.round(cal.eraseBox.h * targetH);

  for (let y = ey0; y < ey0 + eh; y++) {
    const ny = (y - ey0) / (eh - 1 || 1);
    const fy = Math.min(ny, 1 - ny) / 0.07;
    const wy = Math.max(0, Math.min(1, fy));

    for (let x = ex0; x < ex0 + ew; x++) {
      const nx = (x - ex0) / (ew - 1 || 1);
      const fx = Math.min(nx, 1 - nx) / 0.11;
      const wx = Math.max(0, Math.min(1, fx));
      const mask = Math.min(wx, wy);
      if (mask <= 0) continue;

      const chestCurve =
        Math.cos((nx - 0.5) * Math.PI) * 5 - Math.exp(-Math.pow((nx - 0.5) * 7, 2)) * 2.5;
      const grain = (((x * 37 + y * 17) % 11) - 5) * 0.45;
      const targetR = Math.max(8, Math.min(60, baseR + chestCurve + grain));
      const targetG = Math.max(8, Math.min(60, baseG + chestCurve + grain));
      const targetB = Math.max(10, Math.min(64, baseB + chestCurve + grain));

      const p = (y * targetW + x) * 4;
      data[p] = Math.round(data[p] * (1 - mask) + targetR * mask);
      data[p + 1] = Math.round(data[p + 1] * (1 - mask) + targetG * mask);
      data[p + 2] = Math.round(data[p + 2] * (1 - mask) + targetB * mask);
    }
  }

  ctx.putImageData(imgData, 0, 0);

  const maxW =
    shirtId === 'volldepota_logo'
      ? cal.placeBox.maxW * 1.1 * targetW
      : shirtId === 'volldepota_emblema'
      ? cal.placeBox.maxW * 0.72 * targetW
      : shirtId === 'dark_tranquillity'
      ? cal.placeBox.maxW * 0.92 * targetW
      : cal.placeBox.maxW * targetW;
  const maxH =
    shirtId === 'volldepota_emblema'
      ? cal.placeBox.maxH * 0.68 * targetH
      : shirtId === 'dark_tranquillity'
      ? cal.placeBox.maxH * 0.88 * targetH
      : cal.placeBox.maxH * targetH;
  const scale = Math.min(maxW / shirtCanvas.width, maxH / shirtCanvas.height);
  const drawW = shirtCanvas.width * scale;
  const drawH = shirtCanvas.height * scale;
  const drawX = cal.placeBox.cx * targetW - drawW / 2;
  const yOffset =
    shirtId === 'volldepota_emblema'
      ? targetH * 0.024
      : shirtId === 'dark_tranquillity'
      ? targetH * 0.036
      : shirtId === 'death'
      ? targetH * 0.012
      : shirtId === 'volldepota_logo'
      ? targetH * 0.008
      : 0;
  const drawY = cal.placeBox.cy * targetH - drawH / 2 + yOffset;

  ctx.save();
  ctx.globalAlpha = 0.96;
  ctx.drawImage(shirtCanvas, drawX, drawY, drawW, drawH);
  ctx.restore();
}

function applyPantsBulgeOnCanvas(
  ctx: CanvasRenderingContext2D,
  isBg: Uint8Array,
  targetW: number,
  targetH: number,
  memberId: BandMemberId,
  bulgeSize: BulgeSizeId
) {
  if (bulgeSize === 'normal') return;

  const cal = ACTOR_BODY_CALIBRATION[memberId];
  const presets: Record<
    Exclude<BulgeSizeId, 'normal'>,
    {
      rxScale: number;
      ryScale: number;
      bulgeWarp: number;
      highlight: number;
      shadow: number;
      protrudeDown: number;
    }
  > = {
    discreto: {
      rxScale: 0.95,
      ryScale: 0.95,
      bulgeWarp: -0.35,
      highlight: -0.22,
      shadow: 0.08,
      protrudeDown: 0,
    },
    grande: {
      rxScale: 1.18,
      ryScale: 1.24,
      bulgeWarp: 0.58,
      highlight: 0.34,
      shadow: 0.42,
      protrudeDown: 0.012,
    },
    enorme: {
      rxScale: 1.46,
      ryScale: 1.54,
      bulgeWarp: 0.96,
      highlight: 0.52,
      shadow: 0.58,
      protrudeDown: 0.028,
    },
    brutal: {
      rxScale: 1.78,
      ryScale: 1.9,
      bulgeWarp: 1.36,
      highlight: 0.72,
      shadow: 0.74,
      protrudeDown: 0.048,
    },
  };

  const cfg = presets[bulgeSize];
  const cx = cal.crotchBox.cx * targetW;
  const cy = (cal.crotchBox.cy + cfg.protrudeDown * 0.45) * targetH;
  const rx = cal.crotchBox.rx * cfg.rxScale * targetW;
  const ry = cal.crotchBox.ry * cfg.ryScale * targetH;

  const imgData = ctx.getImageData(0, 0, targetW, targetH);
  const src = new Uint8ClampedArray(imgData.data);
  const dst = imgData.data;

  let sumPantR = 0;
  let sumPantG = 0;
  let sumPantB = 0;
  let pantSamples = 0;
  const sampleCenterY = Math.round(cal.crotchBox.cy * targetH - targetH * 0.028);
  const sampleCenterX = Math.round(cx);
  for (let sy = Math.max(0, sampleCenterY - 8); sy <= Math.min(targetH - 1, sampleCenterY + 8); sy++) {
    for (let sx = Math.max(0, sampleCenterX - 10); sx <= Math.min(targetW - 1, sampleCenterX + 10); sx++) {
      const idx = sy * targetW + sx;
      if (isBg[idx]) continue;
      const sp = idx * 4;
      const lum = (src[sp] + src[sp + 1] + src[sp + 2]) / 3;
      if (lum >= 8 && lum <= 50) {
        sumPantR += src[sp];
        sumPantG += src[sp + 1];
        sumPantB += src[sp + 2];
        pantSamples++;
      }
    }
  }
  const pantR = pantSamples > 0 ? Math.min(28, Math.round(sumPantR / pantSamples)) : 20;
  const pantG = pantSamples > 0 ? Math.min(28, Math.round(sumPantG / pantSamples)) : 20;
  const pantB = pantSamples > 0 ? Math.min(31, Math.round(sumPantB / pantSamples)) : 23;

  const minX = Math.max(0, Math.floor(cx - rx - 2));
  const maxX = Math.min(targetW - 1, Math.ceil(cx + rx + 2));
  const minY = Math.max(0, Math.floor(cy - ry - 2));
  const maxY = Math.min(targetH - 1, Math.ceil(cy + ry + 2));

  for (let y = minY; y <= maxY; y++) {
    const ny = (y - cy) / ry;
    for (let x = minX; x <= maxX; x++) {
      const nx = (x - cx) / rx;
      const r2 = nx * nx + ny * ny;
      if (r2 >= 1) continue;

      const r = Math.sqrt(r2);
      const falloff = Math.pow(1 - r2, 1.3);

      let sx = x;
      let sy = y;
      if (cfg.bulgeWarp > 0) {
        sx = cx + (x - cx) * (1 - cfg.bulgeWarp * 0.34 * falloff);
        sy =
          cy +
          (y - cy) * (1 - cfg.bulgeWarp * 0.24 * falloff) -
          cfg.bulgeWarp * ry * 0.16 * falloff;
      } else {
        sx = cx + (x - cx) * (1 + Math.abs(cfg.bulgeWarp) * 0.28 * falloff);
        sy = cy + (y - cy) * (1 + Math.abs(cfg.bulgeWarp) * 0.16 * falloff);
      }

      const ix = Math.max(0, Math.min(targetW - 1, Math.round(sx)));
      const iy = Math.max(0, Math.min(targetH - 1, Math.round(sy)));
      const srcIdx = iy * targetW + ix;
      const dstIdx = y * targetW + x;

      const expandSilhouette =
        cfg.bulgeWarp > 0 && r < 0.85 && ny > -0.15 && Math.abs(nx) < 0.68;
      if (isBg[dstIdx] && !expandSilhouette) continue;

      const sPos = srcIdx * 4;
      const srcLum = (src[sPos] + src[sPos + 1] + src[sPos + 2]) / 3;
      const invalidFabric = isBg[srcIdx] || srcLum > 74;

      let baseR: number;
      let baseG: number;
      let baseB: number;

      if (invalidFabric) {
        if (!expandSilhouette) continue;
        baseR = pantR;
        baseG = pantG;
        baseB = pantB;
      } else {
        baseR = src[sPos];
        baseG = src[sPos + 1];
        baseB = src[sPos + 2];
      }

      const expandedIntoVoid = expandSilhouette && isBg[dstIdx];
      if (expandedIntoVoid) {
        isBg[dstIdx] = 0;
      }

      const hdx = nx * 1.15;
      const hdy = (ny + 0.14) * 1.25;
      const hDist2 = hdx * hdx + hdy * hdy;
      const domeHighlight =
        cfg.highlight >= 0
          ? cfg.highlight * Math.max(0, 1 - hDist2) * 20
          : cfg.highlight * Math.max(0, 1 - hDist2) * 18;

      const bottomCrease =
        ny > 0.08 ? Math.max(0, Math.sin(r * Math.PI)) * (ny - 0.08) * cfg.shadow * 28 : 0;
      const sideContour =
        r > 0.56 ? Math.sin(((r - 0.56) / 0.44) * Math.PI) * cfg.shadow * 16 : 0;

      const delta = domeHighlight - bottomCrease - sideContour;
      const maxChannel = expandedIntoVoid || invalidFabric ? 58 : 88;
      const dPos = dstIdx * 4;
      dst[dPos] = Math.max(6, Math.min(maxChannel, Math.round(baseR + delta)));
      dst[dPos + 1] = Math.max(6, Math.min(maxChannel, Math.round(baseG + delta)));
      dst[dPos + 2] = Math.max(8, Math.min(maxChannel + 4, Math.round(baseB + delta)));
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

function repairIkerTempleContour(
  data: Uint8ClampedArray,
  isBg: Uint8Array,
  targetW: number,
  targetH: number
) {
  const yStart = Math.round(targetH * 0.036);
  const yEnd = Math.round(targetH * 0.068);
  const xMinFill = Math.round(targetW * 0.538);

  for (let y = yStart; y <= yEnd; y++) {
    const t = Math.max(0, Math.min(1, (y - yStart) / (yEnd - yStart || 1)));
    const targetR = Math.round((0.539 + 0.0295 * Math.sin(t * Math.PI * 0.5)) * targetW);

    // Sample solid warm bald-temple skin cleanly inside the skull for this row
    const sampleX = Math.max(0, Math.round(targetW * 0.531));
    let sr = 192;
    let sg = 166;
    let sb = 156;
    for (let sx = sampleX; sx >= Math.round(targetW * 0.515); sx--) {
      const sIdx = y * targetW + sx;
      if (isBg[sIdx]) continue;
      const sp = sIdx * 4;
      const lum = (data[sp] + data[sp + 1] + data[sp + 2]) / 3;
      if (lum >= 120 && lum <= 228) {
        sr = data[sp];
        sg = data[sp + 1];
        sb = data[sp + 2];
        break;
      }
    }

    for (let x = xMinFill; x <= targetR; x++) {
      const idx = y * targetW + x;
      const p = idx * 4;
      const lum = (data[p] + data[p + 1] + data[p + 2]) / 3;
      const chroma = Math.max(data[p], data[p + 1], data[p + 2]) - Math.min(data[p], data[p + 1], data[p + 2]);
      const isDarkNotch = lum < 122;
      const isStudioHole = isBg[idx] || (chroma <= 7 && lum >= 174);

      if (isDarkNotch || isStudioHole) {
        isBg[idx] = 0;
        const distFromEdge = Math.max(0, targetR - x);
        const rimShade =
          distFromEdge < 8
            ? 1 - 0.16 * Math.pow((8 - distFromEdge) / 8, 1.35)
            : 1;
        data[p] = Math.round(Math.min(230, sr * rimShade));
        data[p + 1] = Math.round(Math.min(210, sg * rimShade));
        data[p + 2] = Math.round(Math.min(202, sb * rimShade));
        data[p + 3] = 255;
      }
    }
  }
}

function applyArmPoseMask(
  isBg: Uint8Array,
  targetW: number,
  targetH: number,
  memberId: BandMemberId,
  armPose: ArmPoseMask
) {
  if (armPose === 'normal') return;
  const cal = ACTOR_BODY_CALIBRATION[memberId];
  const minYLeft = Math.round(cal.leftArmCut.yMin * targetH);
  const maxXLeft = Math.round(cal.leftArmCut.xMax * targetW);
  const minYRight = Math.round(cal.rightArmCut.yMin * targetH);
  const minXRight = Math.round(cal.rightArmCut.xMin * targetW);

  if (armPose === 'tuck_both') {
    for (let y = minYLeft; y < targetH; y++) {
      for (let x = 0; x <= maxXLeft; x++) {
        isBg[y * targetW + x] = 1;
      }
    }
  }

  for (let y = minYRight; y < targetH; y++) {
    for (let x = minXRight; x < targetW; x++) {
      isBg[y * targetW + x] = 1;
    }
  }
}

async function buildActorCutout(
  src: string,
  shirtId?: ShirtId,
  bulgeSize: BulgeSizeId = 'normal',
  armPose: ArmPoseMask = 'normal'
): Promise<string> {
  const memberId = PHOTO_URL_TO_MEMBER[src];
  const effectiveShirt =
    memberId && shirtId ? shirtId : memberId ? DEFAULT_SHIRT_BY_MEMBER[memberId] : undefined;
  const cacheKey = `${src}::${effectiveShirt ?? 'native'}::${bulgeSize}::${armPose}`;

  const cached = cutoutCache.get(cacheKey);
  if (cached) return cached;

  const existingPromise = pendingCutouts.get(cacheKey);
  if (existingPromise) return existingPromise;

  const task = (async (): Promise<string> => {
    try {
      const img = await loadImageOnce(src);
      if (!img) return src;

      const targetW = 540;
      const targetH = Math.round((img.height / img.width) * targetW) || 720;
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) return src;

      ctx.drawImage(img, 0, 0, targetW, targetH);

      const rawImageData = ctx.getImageData(0, 0, targetW, targetH);
      const isBg = detectBackgroundMask(rawImageData.data, targetW, targetH);

      if (
        memberId &&
        effectiveShirt &&
        effectiveShirt !== DEFAULT_SHIRT_BY_MEMBER[memberId]
      ) {
        const shirtCanvas = await getShirtGraphicCanvas(effectiveShirt);
        if (shirtCanvas) {
          applyShirtSwapOnCanvas(ctx, targetW, targetH, memberId, shirtCanvas, effectiveShirt);
        }
      }

      if (memberId && bulgeSize !== 'normal') {
        applyPantsBulgeOnCanvas(ctx, isBg, targetW, targetH, memberId, bulgeSize);
      }

      if (memberId && armPose !== 'normal') {
        applyArmPoseMask(isBg, targetW, targetH, memberId, armPose);
      }

      const finalImageData = ctx.getImageData(0, 0, targetW, targetH);
      const data = finalImageData.data;
      const total = targetW * targetH;

      if (memberId === 'iker') {
        repairIkerTempleContour(data, isBg, targetW, targetH);
      }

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
          data[p + 3] = bgNeighbors >= 2 ? 130 : 205;
          const edgeLum = (data[p] + data[p + 1] + data[p + 2]) / 3;
          const dim = edgeLum > 140 ? 0.94 : 0.85;
          data[p] = Math.round(data[p] * dim);
          data[p + 1] = Math.round(data[p + 1] * dim);
          data[p + 2] = Math.round(data[p + 2] * dim);
        }
      }

      ctx.putImageData(finalImageData, 0, 0);
      const resultUrl = canvas.toDataURL('image/png');
      cutoutCache.set(cacheKey, resultUrl);
      return resultUrl;
    } catch {
      return src;
    }
  })();

  pendingCutouts.set(cacheKey, task);
  const url = await task;
  pendingCutouts.delete(cacheKey);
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
  shirtId?: ShirtId;
  bulgeSize?: BulgeSizeId;
  gestureMode?: SpeechGestureMode;
  isGesturing?: boolean;
}

export const TransparentActor: React.FC<TransparentActorProps> = ({
  src,
  alt,
  className = '',
  mouthOpen = 0,
  mouthPos,
  shirtId,
  bulgeSize = 'normal',
  gestureMode = 'alternar',
  isGesturing = false,
}) => {
  const memberId = PHOTO_URL_TO_MEMBER[src];
  const clampedOpen = Math.max(0, Math.min(1, mouthOpen));
  const gesturingActive = Boolean(memberId && isGesturing);

  const [gestureTime, setGestureTime] = useState(0);
  const [armSprites, setArmSprites] = useState<ArmSpritesBundle | null>(null);

  useEffect(() => {
    if (!memberId) {
      setArmSprites(null);
      return;
    }
    let active = true;
    void getRealArmSprites(src, memberId).then((bundle) => {
      if (active) setArmSprites(bundle);
    });
    return () => {
      active = false;
    };
  }, [src, memberId]);

  useEffect(() => {
    if (!gesturingActive || typeof window === 'undefined') {
      setGestureTime(0);
      return;
    }
    let rafId = 0;
    const start = performance.now();
    const tick = (now: number) => {
      setGestureTime((now - start) / 1000);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [gesturingActive]);

  const activeGesture: 'none' | 'fist_bump' | 'two_fingers' =
    !gesturingActive || !armSprites
      ? 'none'
      : gestureMode === 'alternar'
      ? Math.floor(gestureTime / 1.85) % 2 === 0
        ? 'fist_bump'
        : 'two_fingers'
      : gestureMode;

  const armPose: ArmPoseMask =
    activeGesture === 'fist_bump'
      ? 'tuck_both'
      : activeGesture === 'two_fingers'
      ? 'tuck_right'
      : 'normal';

  const effectiveShirt =
    memberId && shirtId ? shirtId : memberId ? DEFAULT_SHIRT_BY_MEMBER[memberId] : undefined;
  const cacheKey = `${src}::${effectiveShirt ?? 'native'}::${bulgeSize}::${armPose}`;

  const [cutoutSrc, setCutoutSrc] = useState<string>(
    () =>
      cutoutCache.get(cacheKey) ??
      cutoutCache.get(`${src}::${effectiveShirt ?? 'native'}::${bulgeSize}::normal`) ??
      src
  );

  useEffect(() => {
    let active = true;
    const cached = cutoutCache.get(cacheKey);
    if (cached) {
      setCutoutSrc(cached);
      return;
    }
    void buildActorCutout(src, effectiveShirt, bulgeSize, armPose).then((url) => {
      if (active) setCutoutSrc(url);
    });
    return () => {
      active = false;
    };
  }, [src, effectiveShirt, bulgeSize, armPose, cacheKey]);

  // Pre-warm gesture arm masks once member mounts so switching to gesture mid-speech has zero delay
  useEffect(() => {
    if (!memberId) return;
    void buildActorCutout(src, effectiveShirt, bulgeSize, 'tuck_both');
    void buildActorCutout(src, effectiveShirt, bulgeSize, 'tuck_right');
  }, [src, memberId, effectiveShirt, bulgeSize]);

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

  // Real-photo arm rotation calculations (2 movements only: hands low + hand raised)
  const phaseOffset = memberId === 'oihan' ? 0.3 : memberId === 'boni' ? 0.6 : 0;
  const strikeWave = Math.pow(Math.abs(Math.sin(gestureTime * 8.6 + phaseOffset)), 0.62);
  const leftSwingDeg = -22 - strikeWave * 21; // -22° out -> -43° clashing low
  const rightSwingDeg = 22 + strikeWave * 21; // +22° out -> +43° clashing low
  const fistLiftPx = -4 - strikeWave * 5;

  const raisePumpDeg = -132 + Math.sin(gestureTime * 7.8 + phaseOffset) * 11;
  const raisePumpY = -Math.abs(Math.sin(gestureTime * 7.8 + phaseOffset)) * 5;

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

      {/* Real-photo tattooed left arm (manos abajo) */}
      {armSprites && activeGesture === 'fist_bump' && (
        <img
          src={armSprites.leftArmUrl}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute select-none z-20"
          style={{
            left: `${armSprites.leftBox.leftPct}%`,
            top: `${armSprites.leftBox.topPct}%`,
            width: `${armSprites.leftBox.widthPct}%`,
            height: `${armSprites.leftBox.heightPct}%`,
            transformOrigin: '68% 10%',
            transform: `translateY(${fistLiftPx.toFixed(1)}px) rotate(${leftSwingDeg.toFixed(1)}deg)`,
          }}
        />
      )}

      {/* Real-photo tattooed right arm (manos abajo OR mano arriba) */}
      {armSprites && activeGesture !== 'none' && (
        <img
          src={armSprites.rightArmUrl}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute select-none z-20"
          style={{
            left: `${armSprites.rightBox.leftPct}%`,
            top: `${armSprites.rightBox.topPct}%`,
            width: `${armSprites.rightBox.widthPct}%`,
            height: `${armSprites.rightBox.heightPct}%`,
            transformOrigin: '32% 10%',
            transform:
              activeGesture === 'fist_bump'
                ? `translateY(${fistLiftPx.toFixed(1)}px) rotate(${rightSwingDeg.toFixed(1)}deg)`
                : `translateY(${raisePumpY.toFixed(1)}px) rotate(${raisePumpDeg.toFixed(1)}deg)`,
          }}
        />
      )}
    </div>
  );
};
