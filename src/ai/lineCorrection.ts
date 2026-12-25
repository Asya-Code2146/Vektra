import type { StrokePoint } from '@/types/studio';

export type RecognizedShapeType =
  | 'freehand'
  | 'line'
  | 'rectangle'
  | 'square'
  | 'circle'
  | 'ellipse'
  | 'triangle';

export interface LineCorrectionOptions {
  smoothStrength: number;
  angleSnapDegrees: number;
  recognizeShape: boolean;
  jitterThreshold: number;
}

export interface LineCorrectionResult {
  points: StrokePoint[];
  detectedShape: RecognizedShapeType;
  confidence: number;
}

function dist(a: StrokePoint, b: StrokePoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function perpendicularDistance(
  p: StrokePoint,
  a: StrokePoint,
  b: StrokePoint
): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return dist(p, a);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  const projX = a.x + t * dx;
  const projY = a.y + t * dy;
  return Math.hypot(p.x - projX, p.y - projY);
}

export function rdpSimplify(
  points: StrokePoint[],
  epsilon: number
): StrokePoint[] {
  if (points.length < 3) return points;

  let maxDist = 0;
  let index = 0;
  const end = points.length - 1;

  for (let i = 1; i < end; i++) {
    const d = perpendicularDistance(points[i], points[0], points[end]);
    if (d > maxDist) {
      index = i;
      maxDist = d;
    }
  }

  if (maxDist > epsilon) {
    const left = rdpSimplify(points.slice(0, index + 1), epsilon);
    const right = rdpSimplify(points.slice(index), epsilon);
    return [...left.slice(0, -1), ...right];
  }

  return [points[0], points[end]];
}

export function removeJitter(
  points: StrokePoint[],
  minSpacing: number
): StrokePoint[] {
  if (points.length <= 2) return points;
  const filtered: StrokePoint[] = [points[0]];

  for (let i = 1; i < points.length - 1; i++) {
    const prev = filtered[filtered.length - 1];
    if (dist(prev, points[i]) >= minSpacing) {
      filtered.push(points[i]);
    }
  }

  filtered.push(points[points.length - 1]);
  return filtered;
}

export function smoothStrokeChaikin(
  points: StrokePoint[],
  iterations = 2
): StrokePoint[] {
  if (points.length < 3) return points;
  let current = points;

  for (let iter = 0; iter < iterations; iter++) {
    const next: StrokePoint[] = [current[0]];
    for (let i = 0; i < current.length - 1; i++) {
      const p0 = current[i];
      const p1 = current[i + 1];
      next.push({
        x: 0.75 * p0.x + 0.25 * p1.x,
        y: 0.75 * p0.y + 0.25 * p1.y,
        pressure: 0.75 * p0.pressure + 0.25 * p1.pressure,
      });
      next.push({
        x: 0.25 * p0.x + 0.75 * p1.x,
        y: 0.25 * p0.y + 0.75 * p1.y,
        pressure: 0.25 * p0.pressure + 0.75 * p1.pressure,
      });
    }
    next.push(current[current.length - 1]);
    current = next;
  }

  return current;
}

export function snapLineAngle(
  start: StrokePoint,
  end: StrokePoint,
  snapStepDeg: number
): [StrokePoint, StrokePoint] {
  if (snapStepDeg <= 0) return [start, end];
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const length = Math.hypot(dx, dy);
  if (length < 4) return [start, end];

  const angleRad = Math.atan2(dy, dx);
  const angleDeg = (angleRad * 180) / Math.PI;
  const snappedDeg = Math.round(angleDeg / snapStepDeg) * snapStepDeg;
  const diff = Math.abs(angleDeg - snappedDeg);

  if (diff <= 10) {
    const rad = (snappedDeg * Math.PI) / 180;
    return [
      start,
      {
        x: start.x + Math.cos(rad) * length,
        y: start.y + Math.sin(rad) * length,
        pressure: end.pressure,
      },
    ];
  }

  return [start, end];
}

function getBoundingBox(points: StrokePoint[]) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }

  return {
    minX,
    minY,
    maxX,
    maxY,
    width: maxX - minX,
    height: maxY - minY,
    cx: (minX + maxX) / 2,
    cy: (minY + maxY) / 2,
  };
}

function pathLength(points: StrokePoint[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += dist(points[i - 1], points[i]);
  }
  return total;
}

function sampleCirclePoints(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  pressure: number,
  segments = 48
): StrokePoint[] {
  const pts: StrokePoint[] = [];
  for (let i = 0; i <= segments; i++) {
    const theta = (i / segments) * Math.PI * 2;
    pts.push({
      x: cx + Math.cos(theta) * rx,
      y: cy + Math.sin(theta) * ry,
      pressure,
    });
  }
  return pts;
}

export function correctStroke(
  rawPoints: StrokePoint[],
  options: Partial<LineCorrectionOptions> = {}
): LineCorrectionResult {
  const opts: LineCorrectionOptions = {
    smoothStrength: options.smoothStrength ?? 2,
    angleSnapDegrees: options.angleSnapDegrees ?? 15,
    recognizeShape: options.recognizeShape ?? true,
    jitterThreshold: options.jitterThreshold ?? 2.2,
  };

  if (rawPoints.length < 2) {
    return { points: rawPoints, detectedShape: 'freehand', confidence: 1 };
  }

  const dejittered = removeJitter(rawPoints, opts.jitterThreshold);
  const bbox = getBoundingBox(dejittered);
  const diag = Math.hypot(bbox.width, bbox.height);
  const totalLen = pathLength(dejittered);
  const avgPressure =
    dejittered.reduce((acc, p) => acc + p.pressure, 0) / dejittered.length;

  if (diag < 8) {
    return { points: dejittered, detectedShape: 'freehand', confidence: 0.5 };
  }

  const start = dejittered[0];
  const end = dejittered[dejittered.length - 1];
  const directDist = dist(start, end);

  if (opts.recognizeShape) {
    let maxLineDev = 0;
    for (const p of dejittered) {
      const d = perpendicularDistance(p, start, end);
      if (d > maxLineDev) maxLineDev = d;
    }

    if (directDist > 12 && maxLineDev < Math.max(8, directDist * 0.06)) {
      const [snappedStart, snappedEnd] = snapLineAngle(
        start,
        end,
        opts.angleSnapDegrees
      );
      return {
        points: [snappedStart, snappedEnd],
        detectedShape: 'line',
        confidence: 1 - maxLineDev / Math.max(1, directDist),
      };
    }

    const isClosed = directDist < Math.max(24, diag * 0.28);
    if (isClosed && totalLen > 30) {
      const rx = bbox.width / 2;
      const ry = bbox.height / 2;
      if (rx > 6 && ry > 6) {
        let radialError = 0;
        for (const p of dejittered) {
          const nx = (p.x - bbox.cx) / rx;
          const ny = (p.y - bbox.cy) / ry;
          const r = Math.hypot(nx, ny);
          radialError += Math.abs(r - 1);
        }
        const meanRadialError = radialError / dejittered.length;

        if (meanRadialError < 0.16) {
          const aspect = Math.min(rx, ry) / Math.max(rx, ry);
          const isCircle = aspect > 0.85;
          const rAvg = (rx + ry) / 2;
          return {
            points: sampleCirclePoints(
              bbox.cx,
              bbox.cy,
              isCircle ? rAvg : rx,
              isCircle ? rAvg : ry,
              avgPressure
            ),
            detectedShape: isCircle ? 'circle' : 'ellipse',
            confidence: Math.max(0.6, 1 - meanRadialError * 2),
          };
        }
      }

      const simplified = rdpSimplify(dejittered, Math.max(6, diag * 0.065));
      const vertices = simplified.slice(0, -1);

      if (vertices.length === 3) {
        return {
          points: [...vertices, vertices[0]].map((v) => ({
            ...v,
            pressure: avgPressure,
          })),
          detectedShape: 'triangle',
          confidence: 0.86,
        };
      }

      if (vertices.length === 4 || vertices.length === 5) {
        const aspect = Math.min(bbox.width, bbox.height) / Math.max(bbox.width, bbox.height);
        const isSquare = aspect > 0.85;
        const size = (bbox.width + bbox.height) / 2;
        const w = isSquare ? size : bbox.width;
        const h = isSquare ? size : bbox.height;
        const left = bbox.cx - w / 2;
        const top = bbox.cy - h / 2;

        return {
          points: [
            { x: left, y: top, pressure: avgPressure },
            { x: left + w, y: top, pressure: avgPressure },
            { x: left + w, y: top + h, pressure: avgPressure },
            { x: left, y: top + h, pressure: avgPressure },
            { x: left, y: top, pressure: avgPressure },
          ],
          detectedShape: isSquare ? 'square' : 'rectangle',
          confidence: 0.88,
        };
      }
    }
  }

  const simplified = rdpSimplify(dejittered, 1.4);
  const smoothed = smoothStrokeChaikin(simplified, opts.smoothStrength);
  return {
    points: smoothed,
    detectedShape: 'freehand',
    confidence: 0.95,
  };
}
