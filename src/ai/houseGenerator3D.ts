import * as THREE from 'three';

export type MaterialPreset =
  | 'plain'
  | 'wood'
  | 'marble'
  | 'brick'
  | 'fabric'
  | 'metal'
  | 'custom';

export type MeshPrimitiveType =
  | 'cube'
  | 'sphere'
  | 'cylinder'
  | 'cone'
  | 'plane'
  | 'torus';

export interface SceneObjectSpec {
  id: string;
  name: string;
  primitive: MeshPrimitiveType;
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
  color: string;
  roughness: number;
  metalness: number;
  materialPreset: MaterialPreset;
  customTextureDataUrl?: string;
  visible: boolean;
}

export function createProceduralTexture(preset: MaterialPreset): THREE.CanvasTexture | null {
  if (preset === 'plain' || preset === 'custom') return null;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  if (preset === 'brick') {
    ctx.fillStyle = '#d6d3d1';
    ctx.fillRect(0, 0, 256, 256);
    const brickH = 32;
    const brickW = 64;
    for (let row = 0; row < 8; row++) {
      const offset = row % 2 === 0 ? 0 : brickW / 2;
      for (let col = -1; col < 5; col++) {
        const shade = ((row * 7 + col * 13) % 3) * 10;
        ctx.fillStyle = `rgb(${168 + shade}, ${72 + shade}, ${54 + shade})`;
        ctx.fillRect(
          col * brickW + offset + 3,
          row * brickH + 3,
          brickW - 6,
          brickH - 6
        );
      }
    }
  } else if (preset === 'wood') {
    ctx.fillStyle = '#92400e';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(69, 26, 3, 0.45)';
    ctx.lineWidth = 3;
    for (let y = 8; y < 256; y += 16) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(80, y - 8, 170, y + 8, 256, y);
      ctx.stroke();
    }
  } else if (preset === 'marble') {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.32)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      ctx.beginPath();
      ctx.moveTo(0, i * 26);
      ctx.quadraticCurveTo(128, i * 26 + ((i % 2) * 28 - 14), 256, i * 26 + 8);
      ctx.stroke();
    }
  } else if (preset === 'fabric') {
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.25)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 256; i += 12) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 256);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(256, i);
      ctx.stroke();
    }
  } else if (preset === 'metal') {
    const grad = ctx.createLinearGradient(0, 0, 256, 256);
    grad.addColorStop(0, '#94a3b8');
    grad.addColorStop(0.5, '#e2e8f0');
    grad.addColorStop(1, '#64748b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function generateArchitecturalSceneSpecs(promptText: string): SceneObjectSpec[] {
  const q = promptText.toLowerCase();
  const isTwoFloor = q.includes('2 lantai') || q.includes('tingkat') || q.includes('modern');
  const isInteriorRoom = q.includes('kamar') || q.includes('ruang') || q.includes('sofa') || q.includes('interior');
  const isBrick = q.includes('bata') || q.includes('industrial') || q.includes('kafe');

  const wallMat: MaterialPreset = isBrick ? 'brick' : 'plain';
  const wallColor = isBrick ? '#b45309' : '#f8fafc';

  if (isInteriorRoom) {
    return [
      {
        id: crypto.randomUUID(),
        name: 'Lantai Kayu',
        primitive: 'cube',
        position: [0, 0.05, 0],
        rotation: [0, 0, 0],
        scale: [5, 0.1, 4.2],
        color: '#b45309',
        roughness: 0.55,
        metalness: 0.05,
        materialPreset: 'wood',
        visible: true,
      },
      {
        id: crypto.randomUUID(),
        name: 'Dinding Belakang',
        primitive: 'cube',
        position: [0, 1.35, -2.0],
        rotation: [0, 0, 0],
        scale: [5, 2.5, 0.18],
        color: wallColor,
        roughness: 0.75,
        metalness: 0.05,
        materialPreset: wallMat,
        visible: true,
      },
      {
        id: crypto.randomUUID(),
        name: 'Dinding Kiri',
        primitive: 'cube',
        position: [-2.4, 1.35, 0],
        rotation: [0, 0, 0],
        scale: [0.18, 2.5, 4.2],
        color: '#e2e8f0',
        roughness: 0.75,
        metalness: 0.05,
        materialPreset: 'plain',
        visible: true,
      },
      {
        id: crypto.randomUUID(),
        name: 'Sofa Utama',
        primitive: 'cube',
        position: [0, 0.42, -1.2],
        rotation: [0, 0, 0],
        scale: [2.1, 0.65, 0.9],
        color: '#38bdf8',
        roughness: 0.85,
        metalness: 0.05,
        materialPreset: 'fabric',
        visible: true,
      },
      {
        id: crypto.randomUUID(),
        name: 'Meja Marmer',
        primitive: 'cube',
        position: [0, 0.3, 0.15],
        rotation: [0, 0, 0],
        scale: [1.3, 0.4, 0.75],
        color: '#f8fafc',
        roughness: 0.25,
        metalness: 0.1,
        materialPreset: 'marble',
        visible: true,
      },
      {
        id: crypto.randomUUID(),
        name: 'Lampu Berdiri',
        primitive: 'cylinder',
        position: [1.75, 0.95, -1.4],
        rotation: [0, 0, 0],
        scale: [0.18, 1.8, 0.18],
        color: '#eab308',
        roughness: 0.3,
        metalness: 0.7,
        materialPreset: 'metal',
        visible: true,
      },
    ];
  }

  const specs: SceneObjectSpec[] = [
    {
      id: crypto.randomUUID(),
      name: 'Tapak Tanah',
      primitive: 'cube',
      position: [0, 0.06, 0],
      rotation: [0, 0, 0],
      scale: [5.4, 0.12, 4.4],
      color: '#64748b',
      roughness: 0.85,
      metalness: 0.05,
      materialPreset: 'plain',
      visible: true,
    },
    {
      id: crypto.randomUUID(),
      name: 'Massa Lantai 1',
      primitive: 'cube',
      position: [0, 0.85, 0],
      rotation: [0, 0, 0],
      scale: [3.6, 1.5, 2.8],
      color: wallColor,
      roughness: 0.7,
      metalness: 0.05,
      materialPreset: wallMat,
      visible: true,
    },
    {
      id: crypto.randomUUID(),
      name: 'Pintu Utama',
      primitive: 'cube',
      position: [-0.6, 0.65, 1.42],
      rotation: [0, 0, 0],
      scale: [0.65, 1.1, 0.08],
      color: '#78350f',
      roughness: 0.55,
      metalness: 0.05,
      materialPreset: 'wood',
      visible: true,
    },
    {
      id: crypto.randomUUID(),
      name: 'Jendela Kaca',
      primitive: 'cube',
      position: [0.75, 0.85, 1.42],
      rotation: [0, 0, 0],
      scale: [1.1, 0.7, 0.08],
      color: '#38bdf8',
      roughness: 0.15,
      metalness: 0.4,
      materialPreset: 'metal',
      visible: true,
    },
  ];

  if (isTwoFloor) {
    specs.push({
      id: crypto.randomUUID(),
      name: 'Massa Lantai 2',
      primitive: 'cube',
      position: [0.3, 2.2, -0.15],
      rotation: [0, 0, 0],
      scale: [2.8, 1.2, 2.4],
      color: '#e2e8f0',
      roughness: 0.65,
      metalness: 0.05,
      materialPreset: 'plain',
      visible: true,
    });
    specs.push({
      id: crypto.randomUUID(),
      name: 'Atap Pelana',
      primitive: 'cone',
      position: [0.3, 3.3, -0.15],
      rotation: [0, 45, 0],
      scale: [2.5, 1.1, 2.5],
      color: '#1e293b',
      roughness: 0.7,
      metalness: 0.2,
      materialPreset: 'plain',
      visible: true,
    });
  } else {
    specs.push({
      id: crypto.randomUUID(),
      name: 'Atap Utama',
      primitive: 'cone',
      position: [0, 2.15, 0],
      rotation: [0, 45, 0],
      scale: [3.1, 1.15, 2.6],
      color: '#b91c1c',
      roughness: 0.75,
      metalness: 0.1,
      materialPreset: 'brick',
      visible: true,
    });
  }

  return specs;
}
