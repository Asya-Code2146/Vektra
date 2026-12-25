export type HarmonyScheme =
  | 'complementary'
  | 'analogous'
  | 'triadic'
  | 'split_complementary'
  | 'monochromatic';

export interface RgbColor {
  r: number;
  g: number;
  b: number;
  a?: number;
}

export function hexToRgb(hex: string): RgbColor {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
    a: 255,
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;

  if (max === min) return [0, 0, l * 100];

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;

  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;

  return [(h / 6) * 360, s * 100, l * 100];
}

export function hslToRgb(h: number, s: number, l: number): RgbColor {
  const hn = (((h % 360) + 360) % 360) / 360;
  const sn = Math.max(0, Math.min(100, s)) / 100;
  const ln = Math.max(0, Math.min(100, l)) / 100;

  if (sn === 0) {
    const val = Math.round(ln * 255);
    return { r: val, g: val, b: val };
  }

  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };

  const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
  const p = 2 * ln - q;

  return {
    r: Math.round(hue2rgb(p, q, hn + 1 / 3) * 255),
    g: Math.round(hue2rgb(p, q, hn) * 255),
    b: Math.round(hue2rgb(p, q, hn - 1 / 3) * 255),
  };
}

export function generateHarmonyPalette(
  baseHex: string,
  scheme: HarmonyScheme
): string[] {
  const { r, g, b } = hexToRgb(baseHex);
  const [h, s, l] = rgbToHsl(r, g, b);

  const fromHsl = (hh: number, ss: number, ll: number) => {
    const c = hslToRgb(hh, ss, ll);
    return rgbToHex(c.r, c.g, c.b);
  };

  switch (scheme) {
    case 'complementary':
      return [
        baseHex,
        fromHsl(h, s, Math.min(88, l + 18)),
        fromHsl(h + 180, s, l),
        fromHsl(h + 180, s, Math.max(18, l - 18)),
        fromHsl(h, Math.max(12, s - 25), Math.min(92, l + 28)),
      ];
    case 'analogous':
      return [
        fromHsl(h - 30, s, l),
        fromHsl(h - 15, s, Math.min(85, l + 10)),
        baseHex,
        fromHsl(h + 15, s, Math.max(20, l - 10)),
        fromHsl(h + 30, s, l),
      ];
    case 'triadic':
      return [
        baseHex,
        fromHsl(h + 120, s, l),
        fromHsl(h + 240, s, l),
        fromHsl(h + 120, Math.max(15, s - 20), Math.min(88, l + 18)),
        fromHsl(h + 240, Math.max(15, s - 20), Math.max(18, l - 15)),
      ];
    case 'split_complementary':
      return [
        baseHex,
        fromHsl(h + 150, s, l),
        fromHsl(h + 210, s, l),
        fromHsl(h, Math.max(10, s - 20), Math.min(90, l + 24)),
        fromHsl(h + 180, Math.max(10, s - 30), Math.max(18, l - 22)),
      ];
    case 'monochromatic':
      return [
        fromHsl(h, s, Math.max(14, l - 28)),
        fromHsl(h, s, Math.max(22, l - 14)),
        baseHex,
        fromHsl(h, Math.max(10, s - 10), Math.min(82, l + 16)),
        fromHsl(h, Math.max(10, s - 22), Math.min(92, l + 30)),
      ];
  }
}

export function smartFloodFill(
  imageData: ImageData,
  startX: number,
  startY: number,
  fillHex: string,
  tolerance = 36,
  antiAliasGap = 2
): ImageData {
  const { width, height, data } = imageData;
  const sx = Math.floor(startX);
  const sy = Math.floor(startY);
  if (sx < 0 || sy < 0 || sx >= width || sy >= height) return imageData;

  const fill = hexToRgb(fillHex);
  const startIdx = (sy * width + sx) * 4;
  const sr = data[startIdx];
  const sg = data[startIdx + 1];
  const sb = data[startIdx + 2];
  const sa = data[startIdx + 3];

  if (
    Math.abs(sr - fill.r) < 3 &&
    Math.abs(sg - fill.g) < 3 &&
    Math.abs(sb - fill.b) < 3 &&
    sa > 250
  ) {
    return imageData;
  }

  const visited = new Uint8Array(width * height);
  const filledMask = new Uint8Array(width * height);
  const tolSq = tolerance * tolerance * 3;

  const matchesStart = (pixelIndex: number) => {
    const i = pixelIndex * 4;
    const dr = data[i] - sr;
    const dg = data[i + 1] - sg;
    const db = data[i + 2] - sb;
    const da = data[i + 3] - sa;
    return dr * dr + dg * dg + db * db + da * da <= tolSq;
  };

  const stack: number[] = [sx, sy];

  while (stack.length > 0) {
    const y = stack.pop()!;
    const x = stack.pop()!;
    const pIdx = y * width + x;
    if (visited[pIdx] || !matchesStart(pIdx)) continue;

    let left = x;
    while (left > 0 && !visited[y * width + left - 1] && matchesStart(y * width + left - 1)) {
      left--;
    }

    let right = x;
    while (
      right < width - 1 &&
      !visited[y * width + right + 1] &&
      matchesStart(y * width + right + 1)
    ) {
      right++;
    }

    let spanUp = false;
    let spanDown = false;

    for (let cx = left; cx <= right; cx++) {
      const cIdx = y * width + cx;
      visited[cIdx] = 1;
      filledMask[cIdx] = 1;

      const dIdx = cIdx * 4;
      data[dIdx] = fill.r;
      data[dIdx + 1] = fill.g;
      data[dIdx + 2] = fill.b;
      data[dIdx + 3] = 255;

      if (y > 0) {
        const upIdx = (y - 1) * width + cx;
        const upMatch = !visited[upIdx] && matchesStart(upIdx);
        if (!spanUp && upMatch) {
          stack.push(cx, y - 1);
          spanUp = true;
        } else if (spanUp && !upMatch) {
          spanUp = false;
        }
      }

      if (y < height - 1) {
        const downIdx = (y + 1) * width + cx;
        const downMatch = !visited[downIdx] && matchesStart(downIdx);
        if (!spanDown && downMatch) {
          stack.push(cx, y + 1);
          spanDown = true;
        } else if (spanDown && !downMatch) {
          spanDown = false;
        }
      }
    }
  }

  if (antiAliasGap > 0) {
    for (let pass = 0; pass < antiAliasGap; pass++) {
      const nextEdges: number[] = [];
      for (let y = 1; y < height - 1; y++) {
        for (let x = 1; x < width - 1; x++) {
          const idx = y * width + x;
          if (filledMask[idx]) continue;

          const hasFilledNeighbor =
            filledMask[idx - 1] ||
            filledMask[idx + 1] ||
            filledMask[idx - width] ||
            filledMask[idx + width];

          if (!hasFilledNeighbor) continue;

          const dIdx = idx * 4;
          const lum = (data[dIdx] + data[dIdx + 1] + data[dIdx + 2]) / 3;
          const alpha = data[dIdx + 3];
          if (alpha < 180 || lum > 110) {
            nextEdges.push(idx);
          }
        }
      }

      for (const idx of nextEdges) {
        filledMask[idx] = 1;
        const dIdx = idx * 4;
        const blend = 0.65;
        data[dIdx] = Math.round(data[dIdx] * (1 - blend) + fill.r * blend);
        data[dIdx + 1] = Math.round(data[dIdx + 1] * (1 - blend) + fill.g * blend);
        data[dIdx + 2] = Math.round(data[dIdx + 2] * (1 - blend) + fill.b * blend);
        data[dIdx + 3] = Math.max(data[dIdx + 3], 220);
      }
    }
  }

  return imageData;
}

export function applyAutoShading(
  imageData: ImageData,
  lightAngleDeg = 45,
  intensity = 0.35
): ImageData {
  const { width, height, data } = imageData;
  const rad = (lightAngleDeg * Math.PI) / 180;
  const lx = Math.cos(rad);
  const ly = -Math.sin(rad);

  const cx = width / 2;
  const cy = height / 2;
  const maxDist = Math.hypot(cx, cy) || 1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const alpha = data[idx + 3];
      if (alpha < 20) continue;

      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const lum = (r + g + b) / 3;
      if (lum < 32) continue;

      const nx = (x - cx) / maxDist;
      const ny = (y - cy) / maxDist;
      const dot = nx * lx + ny * ly;
      const factor = 1 + dot * intensity;

      data[idx] = Math.max(0, Math.min(255, Math.round(r * factor)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(g * factor)));
      data[idx + 2] = Math.max(0, Math.min(255, Math.round(b * factor)));
    }
  }

  return imageData;
}
