function pickAccentColor(prompt: string): string {
  const q = prompt.toLowerCase();
  if (q.includes('merah')) return '#ef4444';
  if (q.includes('hijau')) return '#10b981';
  if (q.includes('kuning') || q.includes('emas')) return '#facc15';
  if (q.includes('ungu')) return '#8b5cf6';
  if (q.includes('pink') || q.includes('merah muda')) return '#ec4899';
  if (q.includes('oranye') || q.includes('jingga')) return '#f97316';
  if (q.includes('biru')) return '#3b82f6';
  return '#38bdf8';
}

function drawSky(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  isNight: boolean,
  isSunset: boolean
) {
  const grad = ctx.createLinearGradient(0, 0, 0, h * 0.72);
  if (isNight) {
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(1, '#1e1b4b');
  } else if (isSunset) {
    grad.addColorStop(0, '#7c3aed');
    grad.addColorStop(0.55, '#f97316');
    grad.addColorStop(1, '#fde047');
  } else {
    grad.addColorStop(0, '#38bdf8');
    grad.addColorStop(1, '#e0f2fe');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
}

function drawCloud(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number
) {
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.beginPath();
  ctx.arc(x, y, 26 * scale, 0, Math.PI * 2);
  ctx.arc(x + 28 * scale, y - 10 * scale, 32 * scale, 0, Math.PI * 2);
  ctx.arc(x + 58 * scale, y, 24 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHouse(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  accent: string,
  sketchOnly: boolean
) {
  ctx.save();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#141619';

  if (!sketchOnly) {
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(cx - 140, baseY - 170, 280, 170);
  }
  ctx.strokeRect(cx - 140, baseY - 170, 280, 170);

  ctx.beginPath();
  ctx.moveTo(cx - 165, baseY - 170);
  ctx.lineTo(cx, baseY - 290);
  ctx.lineTo(cx + 165, baseY - 170);
  ctx.closePath();
  if (!sketchOnly) {
    ctx.fillStyle = accent;
    ctx.fill();
  }
  ctx.stroke();

  if (!sketchOnly) {
    ctx.fillStyle = '#78350f';
    ctx.fillRect(cx - 32, baseY - 95, 64, 95);
  }
  ctx.strokeRect(cx - 32, baseY - 95, 64, 95);

  if (!sketchOnly) {
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(cx - 110, baseY - 125, 52, 52);
    ctx.fillRect(cx + 58, baseY - 125, 52, 52);
  }
  ctx.strokeRect(cx - 110, baseY - 125, 52, 52);
  ctx.strokeRect(cx + 58, baseY - 125, 52, 52);
  ctx.restore();
}

function drawMountainLandscape(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  isNight: boolean,
  isSunset: boolean,
  sketchOnly: boolean
) {
  if (!sketchOnly) {
    drawSky(ctx, w, h, isNight, isSunset);
  }

  ctx.save();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#141619';

  ctx.beginPath();
  ctx.arc(w * 0.78, h * 0.24, 58, 0, Math.PI * 2);
  if (!sketchOnly) {
    ctx.fillStyle = isNight ? '#f8fafc' : '#fde047';
    ctx.fill();
  }
  ctx.stroke();

  if (!sketchOnly && !isNight) {
    drawCloud(ctx, w * 0.18, h * 0.2, 1.1);
    drawCloud(ctx, w * 0.45, h * 0.15, 0.9);
  }

  ctx.beginPath();
  ctx.moveTo(0, h * 0.72);
  ctx.lineTo(w * 0.28, h * 0.34);
  ctx.lineTo(w * 0.54, h * 0.65);
  ctx.lineTo(w * 0.76, h * 0.38);
  ctx.lineTo(w, h * 0.72);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  if (!sketchOnly) {
    ctx.fillStyle = isNight ? '#334155' : '#475569';
    ctx.fill();
  }
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(0, h * 0.72);
  ctx.quadraticCurveTo(w * 0.35, h * 0.62, w * 0.65, h * 0.72);
  ctx.quadraticCurveTo(w * 0.85, h * 0.78, w, h * 0.7);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  if (!sketchOnly) {
    ctx.fillStyle = isNight ? '#065f46' : '#22c55e';
    ctx.fill();
  }
  ctx.stroke();
  ctx.restore();
}

function drawRobotOrCharacter(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  accent: string,
  isCat: boolean,
  sketchOnly: boolean
) {
  ctx.save();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#141619';

  if (isCat) {
    ctx.beginPath();
    ctx.moveTo(cx - 85, cy - 55);
    ctx.lineTo(cx - 105, cy - 145);
    ctx.lineTo(cx - 25, cy - 105);
    ctx.moveTo(cx + 85, cy - 55);
    ctx.lineTo(cx + 105, cy - 145);
    ctx.lineTo(cx + 25, cy - 105);
    if (!sketchOnly) {
      ctx.fillStyle = accent;
      ctx.fill();
    }
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(cx, cy - 110);
    ctx.lineTo(cx, cy - 155);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy - 165, 14, 0, Math.PI * 2);
    if (!sketchOnly) {
      ctx.fillStyle = '#fde047';
      ctx.fill();
    }
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.roundRect(cx - 110, cy - 110, 220, 180, 48);
  if (!sketchOnly) {
    ctx.fillStyle = isCat ? accent : '#e2e8f0';
    ctx.fill();
  }
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx - 45, cy - 25, 22, 0, Math.PI * 2);
  ctx.arc(cx + 45, cy - 25, 22, 0, Math.PI * 2);
  if (!sketchOnly) ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#141619';
  ctx.beginPath();
  ctx.arc(cx - 42, cy - 25, 10, 0, Math.PI * 2);
  ctx.arc(cx + 42, cy - 25, 10, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy + 20, 34, 0.1 * Math.PI, 0.9 * Math.PI);
  ctx.stroke();

  ctx.beginPath();
  ctx.roundRect(cx - 80, cy + 80, 160, 130, 28);
  if (!sketchOnly) {
    ctx.fillStyle = accent;
    ctx.fill();
  }
  ctx.stroke();
  ctx.restore();
}

function drawRocketSpace(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  accent: string,
  sketchOnly: boolean
) {
  ctx.save();
  if (!sketchOnly) {
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fef08a';
    for (let i = 0; i < 45; i++) {
      const sx = ((i * 193) % 100) * (w / 100);
      const sy = ((i * 317) % 100) * (h / 100);
      ctx.beginPath();
      ctx.arc(sx, sy, (i % 3) + 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const cx = w / 2;
  const cy = h / 2;
  ctx.lineWidth = 5;
  ctx.strokeStyle = sketchOnly ? '#141619' : '#f8fafc';

  ctx.beginPath();
  ctx.moveTo(cx, cy - 170);
  ctx.quadraticCurveTo(cx + 80, cy - 40, cx + 60, cy + 110);
  ctx.lineTo(cx - 60, cy + 110);
  ctx.quadraticCurveTo(cx - 80, cy - 40, cx, cy - 170);
  if (!sketchOnly) {
    ctx.fillStyle = '#f8fafc';
    ctx.fill();
  }
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy - 30, 32, 0, Math.PI * 2);
  if (!sketchOnly) {
    ctx.fillStyle = accent;
    ctx.fill();
  }
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx - 34, cy + 115);
  ctx.lineTo(cx, cy + 205);
  ctx.lineTo(cx + 34, cy + 115);
  if (!sketchOnly) {
    ctx.fillStyle = '#f97316';
    ctx.fill();
  }
  ctx.stroke();
  ctx.restore();
}

function drawFlowerGarden(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  accent: string,
  sketchOnly: boolean
) {
  ctx.save();
  const cx = w / 2;
  const cy = h * 0.42;
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#141619';

  ctx.beginPath();
  ctx.moveTo(cx, cy + 40);
  ctx.quadraticCurveTo(cx - 18, cy + 160, cx, h * 0.85);
  ctx.stroke();

  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const px = cx + Math.cos(angle) * 78;
    const py = cy + Math.sin(angle) * 78;
    ctx.beginPath();
    ctx.arc(px, py, 44, 0, Math.PI * 2);
    if (!sketchOnly) {
      ctx.fillStyle = accent;
      ctx.fill();
    }
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.arc(cx, cy, 46, 0, Math.PI * 2);
  if (!sketchOnly) {
    ctx.fillStyle = '#facc15';
    ctx.fill();
  }
  ctx.stroke();
  ctx.restore();
}

function drawFashionDress(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  accent: string,
  sketchOnly: boolean
) {
  ctx.save();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#141619';
  ctx.beginPath();
  ctx.moveTo(cx - 60, cy - 170);
  ctx.quadraticCurveTo(cx, cy - 135, cx + 60, cy - 170);
  ctx.lineTo(cx + 125, cy - 115);
  ctx.lineTo(cx + 95, cy - 55);
  ctx.lineTo(cx + 62, cy - 75);
  ctx.lineTo(cx + 52, cy - 10);
  ctx.lineTo(cx + 135, cy + 190);
  ctx.lineTo(cx - 135, cy + 190);
  ctx.lineTo(cx - 52, cy - 10);
  ctx.lineTo(cx - 62, cy - 75);
  ctx.lineTo(cx - 95, cy - 55);
  ctx.lineTo(cx - 125, cy - 115);
  ctx.closePath();
  if (!sketchOnly) {
    ctx.fillStyle = accent;
    ctx.fill();
  }
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx - 52, cy - 10);
  ctx.lineTo(cx + 52, cy - 10);
  ctx.stroke();
  ctx.restore();
}

function drawPosterComposition(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  accent: string,
  prompt: string,
  sketchOnly: boolean
) {
  ctx.save();
  if (!sketchOnly) {
    ctx.fillStyle = '#faf7f0';
    ctx.fillRect(0, 0, w, h);
  }
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#141619';

  ctx.beginPath();
  ctx.arc(w * 0.36, h * 0.44, 150, 0, Math.PI * 2);
  if (!sketchOnly) {
    ctx.fillStyle = accent;
    ctx.fill();
  }
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(w * 0.62, h * 0.24);
  ctx.lineTo(w * 0.8, h * 0.66);
  ctx.lineTo(w * 0.44, h * 0.66);
  ctx.closePath();
  if (!sketchOnly) {
    ctx.fillStyle = '#fde047';
    ctx.fill();
  }
  ctx.stroke();

  ctx.fillStyle = '#141619';
  ctx.font = '900 44px sans-serif';
  ctx.textAlign = 'center';
  const label = prompt.trim().slice(0, 28).toUpperCase() || 'VEKTRA ART';
  ctx.fillText(label, w / 2, h * 0.84);
  ctx.restore();
}

export function paintPromptToCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  prompt: string
): string {
  const q = prompt.toLowerCase();
  const accent = pickAccentColor(prompt);
  const sketchOnly = q.includes('sketsa') || q.includes('line art') || q.includes('hitam putih');
  const isNight = q.includes('malam') || q.includes('bulan') || q.includes('bintang');
  const isSunset = q.includes('senja') || q.includes('sore') || q.includes('sunset');

  ctx.clearRect(0, 0, w, h);

  if (q.includes('gunung') || q.includes('pemandangan') || q.includes('alam')) {
    drawMountainLandscape(ctx, w, h, isNight, isSunset, sketchOnly);
    if (q.includes('rumah')) {
      drawHouse(ctx, w * 0.34, h * 0.78, accent, sketchOnly);
    }
    return 'Pemandangan dibuat oleh AI';
  }

  if (q.includes('rumah') || q.includes('bangunan') || q.includes('arsitek')) {
    if (!sketchOnly) drawSky(ctx, w, h, isNight, isSunset);
    ctx.fillStyle = sketchOnly ? 'rgba(0,0,0,0)' : '#22c55e';
    if (!sketchOnly) ctx.fillRect(0, h * 0.74, w, h * 0.26);
    drawHouse(ctx, w / 2, h * 0.76, accent, sketchOnly);
    return 'Desain rumah digambar oleh AI';
  }

  if (q.includes('kucing') || q.includes('robot') || q.includes('karakter') || q.includes('wajah')) {
    drawRobotOrCharacter(ctx, w / 2, h / 2, accent, q.includes('kucing'), sketchOnly);
    return 'Karakter digambar oleh AI';
  }

  if (q.includes('roket') || q.includes('luar angkasa') || q.includes('planet')) {
    drawRocketSpace(ctx, w, h, accent, sketchOnly);
    return 'Ilustrasi roket luar angkasa dibuat oleh AI';
  }

  if (q.includes('bunga') || q.includes('taman')) {
    drawFlowerGarden(ctx, w, h, accent, sketchOnly);
    return 'Ilustrasi bunga dibuat oleh AI';
  }

  if (q.includes('baju') || q.includes('gaun') || q.includes('fashion')) {
    drawFashionDress(ctx, w / 2, h / 2, accent, sketchOnly);
    return 'Sketsa busana dibuat oleh AI';
  }

  drawPosterComposition(ctx, w, h, accent, prompt, sketchOnly);
  return 'Komposisi visual dibuat oleh AI';
}
