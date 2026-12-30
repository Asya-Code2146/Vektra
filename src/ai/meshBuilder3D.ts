import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { OBJExporter } from 'three/examples/jsm/exporters/OBJExporter.js';
import type { MeshBuildMode } from '@/types/studio';

export interface MeshBuildOptions {
  mode: MeshBuildMode;
  resolution: number;
  depthScale: number;
  baseThickness: number;
  wireframe?: boolean;
}

function findArtworkBounds(imageData: ImageData) {
  const { width, height, data } = imageData;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const a = data[idx + 3];
      const isInk = a > 25 && (r < 242 || g < 242 || b < 242);
      if (isInk) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return null;
  }

  const padX = Math.max(8, Math.round((maxX - minX) * 0.08));
  const padY = Math.max(8, Math.round((maxY - minY) * 0.08));
  return {
    x0: Math.max(0, minX - padX),
    y0: Math.max(0, minY - padY),
    x1: Math.min(width - 1, maxX + padX),
    y1: Math.min(height - 1, maxY + padY),
  };
}

export function hasDrawableArtwork(imageData: ImageData): boolean {
  return findArtworkBounds(imageData) !== null;
}

export function buildProcedural3DFromImageData(
  imageData: ImageData,
  options: Partial<MeshBuildOptions> = {}
): THREE.Group {
  const mode: MeshBuildMode = options.mode ?? 'extrude';
  const resolution = Math.max(20, Math.min(96, options.resolution ?? 64));
  const depthScale = options.depthScale ?? 1.0;
  const baseThickness = options.baseThickness ?? 0.22;

  const group = new THREE.Group();
  const { width, height, data } = imageData;
  const bounds = findArtworkBounds(imageData);

  if (!bounds) {
    const fallbackGeo = new THREE.BoxGeometry(1.4, 1.4, 0.5);
    const fallbackMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.35,
      metalness: 0.2,
      wireframe: Boolean(options.wireframe),
    });
    group.add(new THREE.Mesh(fallbackGeo, fallbackMat));
    return group;
  }

  const cropW = Math.max(1, bounds.x1 - bounds.x0 + 1);
  const cropH = Math.max(1, bounds.y1 - bounds.y0 + 1);
  const aspect = cropH / cropW;

  const gridCols = resolution;
  const gridRows = Math.max(16, Math.round(aspect * resolution));
  const worldW = aspect > 1 ? 3.2 / aspect : 3.2;
  const worldH = worldW * aspect;
  const cellW = worldW / gridCols;
  const cellH = worldH / gridRows;

  const sampleCell = (gx: number, gy: number) => {
    const sx = Math.min(
      width - 1,
      bounds.x0 + Math.floor((gx / gridCols) * cropW)
    );
    const sy = Math.min(
      height - 1,
      bounds.y0 + Math.floor((gy / gridRows) * cropH)
    );
    const idx = (sy * width + sx) * 4;
    const r = data[idx] / 255;
    const g = data[idx + 1] / 255;
    const b = data[idx + 2] / 255;
    const a = data[idx + 3] / 255;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const isBg = a < 0.12 || (r > 0.95 && g > 0.95 && b > 0.95);
    return { r, g, b, a, lum, isBg };
  };

  if (mode === 'relief') {
    const texCanvas = document.createElement('canvas');
    texCanvas.width = Math.min(512, cropW);
    texCanvas.height = Math.min(512, cropH);
    const tctx = texCanvas.getContext('2d');
    if (tctx) {
      const srcCanvas = document.createElement('canvas');
      srcCanvas.width = width;
      srcCanvas.height = height;
      const sctx = srcCanvas.getContext('2d');
      if (sctx) {
        sctx.putImageData(imageData, 0, 0);
        tctx.drawImage(
          srcCanvas,
          bounds.x0,
          bounds.y0,
          cropW,
          cropH,
          0,
          0,
          texCanvas.width,
          texCanvas.height
        );
      }
    }

    const texture = new THREE.CanvasTexture(texCanvas);
    texture.colorSpace = THREE.SRGBColorSpace;

    const vCols = gridCols + 1;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let gy = 0; gy <= gridRows; gy++) {
      for (let gx = 0; gx <= gridCols; gx++) {
        const s = sampleCell(Math.min(gx, gridCols - 1), Math.min(gy, gridRows - 1));
        const px = (gx / gridCols - 0.5) * worldW;
        const py = (0.5 - gy / gridRows) * worldH;
        const pz = s.isBg ? 0 : (0.25 + (1 - s.lum) * 0.75) * depthScale * 0.45;
        positions.push(px, py, pz);
        uvs.push(gx / gridCols, 1 - gy / gridRows);
      }
    }

    for (let gy = 0; gy < gridRows; gy++) {
      for (let gx = 0; gx < gridCols; gx++) {
        const s0 = sampleCell(gx, gy);
        const s1 = sampleCell(Math.min(gx + 1, gridCols - 1), gy);
        const s2 = sampleCell(gx, Math.min(gy + 1, gridRows - 1));
        if (s0.isBg && s1.isBg && s2.isBg) continue;
        const a = gy * vCols + gx;
        const b = a + 1;
        const c = a + vCols;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();

    const material = new THREE.MeshStandardMaterial({
      map: texture,
      roughness: 0.45,
      metalness: 0.1,
      side: THREE.DoubleSide,
      wireframe: Boolean(options.wireframe),
    });

    const mesh = new THREE.Mesh(geometry, material);
    group.add(mesh);
    return group;
  }

  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  let vertOffset = 0;

  const pushBox = (
    cx: number,
    cy: number,
    cz: number,
    bw: number,
    bh: number,
    bd: number,
    r: number,
    g: number,
    b: number
  ) => {
    const hx = bw / 2;
    const hy = bh / 2;
    const hz = bd / 2;

    const corners = [
      [cx - hx, cy - hy, cz + hz],
      [cx + hx, cy - hy, cz + hz],
      [cx + hx, cy + hy, cz + hz],
      [cx - hx, cy + hy, cz + hz],
      [cx - hx, cy - hy, cz - hz],
      [cx + hx, cy - hy, cz - hz],
      [cx + hx, cy + hy, cz - hz],
      [cx - hx, cy + hy, cz - hz],
    ];

    for (const c of corners) {
      positions.push(c[0], c[1], c[2]);
      colors.push(r, g, b);
    }

    const boxFaces = [
      [0, 1, 2, 0, 2, 3],
      [5, 4, 7, 5, 7, 6],
      [4, 0, 3, 4, 3, 7],
      [1, 5, 6, 1, 6, 2],
      [3, 2, 6, 3, 6, 7],
      [4, 5, 1, 4, 1, 0],
    ];

    for (const f of boxFaces) {
      for (const idx of f) {
        indices.push(vertOffset + idx);
      }
    }

    vertOffset += 8;
  };

  for (let gy = 0; gy < gridRows; gy++) {
    for (let gx = 0; gx < gridCols; gx++) {
      const s = sampleCell(gx, gy);
      if (s.isBg) continue;

      const px = (gx / gridCols - 0.5) * worldW + cellW / 2;
      const py = (0.5 - gy / gridRows) * worldH - cellH / 2;

      let hDepth = baseThickness + (1 - s.lum * 0.5) * depthScale * 0.65;
      if (mode === 'architecture') {
        hDepth = baseThickness + (1 - s.lum) * depthScale * 1.4;
      } else if (mode === 'voxel') {
        hDepth = cellW * Math.max(1, Math.round((1 - s.lum * 0.5) * depthScale * 3));
      }

      pushBox(px, py, hDepth / 2, cellW * 0.98, cellH * 0.98, hDepth, s.r, s.g, s.b);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: mode === 'architecture' ? 0.65 : 0.4,
    metalness: mode === 'voxel' ? 0.1 : 0.2,
    wireframe: Boolean(options.wireframe),
  });

  const mesh = new THREE.Mesh(geometry, material);
  group.add(mesh);

  if (mode === 'architecture') {
    const plinthGeo = new THREE.BoxGeometry(worldW + 0.4, worldH + 0.4, 0.1);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.85,
    });
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.z = -0.05;
    group.add(plinth);
  }

  return group;
}

export function exportGroupToGLB(group: THREE.Group): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const exporter = new GLTFExporter();
    exporter.parse(
      group,
      (result) => {
        if (result instanceof ArrayBuffer) {
          resolve(new Blob([result], { type: 'model/gltf-binary' }));
        } else {
          const json = JSON.stringify(result);
          resolve(new Blob([json], { type: 'model/gltf+json' }));
        }
      },
      (err) => reject(err),
      { binary: true }
    );
  });
}

export function exportGroupToOBJ(group: THREE.Group): Blob {
  const exporter = new OBJExporter();
  const objText = exporter.parse(group);
  return new Blob([objText], { type: 'text/plain;charset=utf-8' });
}
