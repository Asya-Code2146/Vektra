export interface PaperScanOptions {
  contrast: number;
  thresholdBias: number;
  despeckle: boolean;
  inkColorHex: string;
}

function parseHexColor(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export function scanPaperSketchToLineArt(
  source: ImageData,
  options: Partial<PaperScanOptions> = {}
): ImageData {
  const contrast = options.contrast ?? 1.45;
  const thresholdBias = options.thresholdBias ?? 0.12;
  const despeckle = options.despeckle ?? true;
  const [inkR, inkG, inkB] = parseHexColor(options.inkColorHex ?? '#111827');

  const { width, height, data } = source;
  const total = width * height;
  const gray = new Float32Array(total);
  const integral = new Float64Array(total);

  for (let y = 0; y < height; y++) {
    let rowSum = 0;
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const p = idx * 4;
      const lum = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
      const boosted = Math.max(0, Math.min(255, (lum - 128) * contrast + 128));
      gray[idx] = boosted;
      rowSum += boosted;
      integral[idx] = rowSum + (y > 0 ? integral[(y - 1) * width + x] : 0);
    }
  }

  const radius = Math.max(6, Math.floor(Math.min(width, height) / 28));
  const inkMask = new Uint8Array(total);
  const inkStrength = new Uint8Array(total);

  for (let y = 0; y < height; y++) {
    const y1 = Math.max(0, y - radius);
    const y2 = Math.min(height - 1, y + radius);
    for (let x = 0; x < width; x++) {
      const x1 = Math.max(0, x - radius);
      const x2 = Math.min(width - 1, x + radius);
      const count = (x2 - x1 + 1) * (y2 - y1 + 1);

      const sum =
        integral[y2 * width + x2] -
        (x1 > 0 ? integral[y2 * width + (x1 - 1)] : 0) -
        (y1 > 0 ? integral[(y1 - 1) * width + x2] : 0) +
        (x1 > 0 && y1 > 0 ? integral[(y1 - 1) * width + (x1 - 1)] : 0);

      const localMean = sum / count;
      const idx = y * width + x;
      const val = gray[idx];
      const cutoff = localMean * (1 - thresholdBias);

      if (val < cutoff) {
        inkMask[idx] = 1;
        const diff = Math.min(1, (cutoff - val) / Math.max(12, localMean * 0.45));
        inkStrength[idx] = Math.round(130 + diff * 125);
      }
    }
  }

  if (despeckle) {
    const cleaned = new Uint8Array(inkMask);
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const idx = y * width + x;
        if (!inkMask[idx]) continue;

        let neighbors = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            if (inkMask[(y + dy) * width + (x + dx)]) neighbors++;
          }
        }

        if (neighbors <= 1) {
          cleaned[idx] = 0;
        }
      }
    }

    for (let i = 0; i < total; i++) {
      inkMask[i] = cleaned[i];
    }
  }

  const output = new ImageData(width, height);
  for (let i = 0; i < total; i++) {
    const p = i * 4;
    if (inkMask[i]) {
      output.data[p] = inkR;
      output.data[p + 1] = inkG;
      output.data[p + 2] = inkB;
      output.data[p + 3] = inkStrength[i];
    } else {
      output.data[p] = 0;
      output.data[p + 1] = 0;
      output.data[p + 2] = 0;
      output.data[p + 3] = 0;
    }
  }

  return output;
}
