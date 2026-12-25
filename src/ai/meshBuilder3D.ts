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

export function buildProcedural3DFromImageData(
  imageData: ImageData,
  options: Partial<MeshBuildOptions> = {}
): THREE.Group {
  const mode: MeshBuildMode = options.mode ?? 'extrude';
  const resolution = Math.max(16, Math.min(96, options.resolution ?? 48));
  const depthScale = options.depthScale ?? 1.2;
  const baseThickness = options.baseThickness ?? 0.25;

  const group = new THREE.Group();
  const { width, height, data } = imageData;

  const gridCols = resolution;
  const gridRows = Math.max(12, Math.round((height / Math.max(1, width)) * resolution));
  const cellW = 4 / gridCols;
  const cellH = (4 * (gridRows / gridCols)) / gridRows;

  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const sampleCell = (gx: number, gy: number) => {
    const sx = Math.min(width - 1, Math.floor((gx / gridCols) * width));
    const sy = Math.min(height - 1, Math.floor((gy / gridRows) * height));
    const idx = (sy * width + sx) * 4;
    const r = data[idx] / 255;
    const g = data[idx + 1] / 255;
    const b = data[idx + 2] / 255;
    const a = data[idx + 3] / 255;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    return { r, g, b, a, lum };
  };

  if (mode === 'relief') {
    const vCols = gridCols + 1;
    const vRows = gridRows + 1;

    for (let gy = 0; gy <= gridRows; gy++) {
      for (let gx = 0; gx <= gridCols; gx++) {
        const s = sampleCell(Math.min(gx, gridCols - 1), Math.min(gy, gridRows - 1));
        const px = (gx / gridCols - 0.5) * 4;
        const py = (0.5 - gy / gridRows) * 4 * (gridRows / gridCols);
        const pz = s.a > 0.08 ? (1 - s.lum * 0.65) * depthScale * s.a : 0;
        positions.push(px, py, pz);
        colors.push(s.a > 0.08 ? s.r : 0.15, s.a > 0.08 ? s.g : 0.18, s.a > 0.08 ? s.b : 0.24);
      }
    }

    for (let gy = 0; gy < gridRows; gy++) {
      for (let gx = 0; gx < gridCols; gx++) {
        const a = gy * vCols + gx;
        const b = a + 1;
        const c = a + vCols;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();

    const material = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.45,
      metalness: 0.15,
      side: THREE.DoubleSide,
      wireframe: Boolean(options.wireframe),
    });

    const mesh = new THREE.Mesh(geometry, material);
    group.add(mesh);
    return group;
  }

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

  let activeCells = 0;
  for (let gy = 0; gy < gridRows; gy++) {
    for (let gx = 0; gx < gridCols; gx++) {
      const s = sampleCell(gx, gy);
      if (s.a < 0.12) continue;

      activeCells++;
      const px = (gx / gridCols - 0.5) * 4 + cellW / 2;
      const py = (0.5 - gy / gridRows) * 4 * (gridRows / gridCols) - cellH / 2;

      let hDepth = baseThickness + (1 - s.lum * 0.5) * depthScale;
      if (mode === 'architecture') {
        hDepth = baseThickness + (1 - s.lum) * depthScale * 1.8;
      } else if (mode === 'voxel') {
        hDepth = cellW * Math.max(1, Math.round((1 - s.lum * 0.5) * depthScale * 3));
      }

      pushBox(px, py, hDepth / 2, cellW * 0.98, cellH * 0.98, hDepth, s.r, s.g, s.b);
    }
  }

  if (activeCells === 0) {
    const fallbackGeo = new THREE.BoxGeometry(1.6, 1.6, 0.6);
    const fallbackMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.35,
      metalness: 0.25,
      wireframe: Boolean(options.wireframe),
    });
    group.add(new THREE.Mesh(fallbackGeo, fallbackMat));
    return group;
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
    const plinthGeo = new THREE.BoxGeometry(4.4, 4.4 * (gridRows / gridCols), 0.12);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.85,
    });
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.z = -0.06;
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
