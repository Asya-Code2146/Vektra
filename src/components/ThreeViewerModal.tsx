'use client';

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Box, Download, Maximize2, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';
import {
  buildProcedural3DFromImageData,
  exportGroupToGLB,
  exportGroupToOBJ,
} from '@/ai/meshBuilder3D';
import type { MeshBuildMode } from '@/types/studio';

interface ThreeViewerModalProps {
  open: boolean;
  onClose: () => void;
  sourceCanvas: HTMLCanvasElement | null;
  defaultMode: MeshBuildMode;
  projectTitle: string;
}

export function ThreeViewerModal({
  open,
  onClose,
  sourceCanvas,
  defaultMode,
  projectTitle,
}: ThreeViewerModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const mountRef = useRef<HTMLDivElement>(null);
  const groupRef = useRef<THREE.Group | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);

  const [mode, setMode] = useState<MeshBuildMode>(defaultMode);
  const [depthScale, setDepthScale] = useState(1.2);
  const [wireframe, setWireframe] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);

  useEffect(() => {
    setMode(defaultMode);
  }, [defaultMode]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    if (!open || !mountRef.current || !sourceCanvas) return;

    const container = mountRef.current;
    const width = container.clientWidth || 640;
    const height = container.clientHeight || 420;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x090d16);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(0, 0, 5.6);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enableRotate = true;
    controls.enableZoom = true;
    controls.enablePan = true;
    controls.minDistance = 1.6;
    controls.maxDistance = 16;
    controls.minPolarAngle = 0;
    controls.maxPolarAngle = Math.PI;
    controls.autoRotate = autoRotate;
    controls.autoRotateSpeed = 1.4;
    controlsRef.current = controls;

    const ambient = new THREE.AmbientLight(0xffffff, 0.75);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.4);
    keyLight.position.set(4, 6, 6);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.7);
    rimLight.position.set(-5, -4, -3);
    scene.add(rimLight);

    const grid = new THREE.GridHelper(8, 16, 0x334155, 0x1e293b);
    grid.rotation.x = Math.PI / 2;
    grid.position.z = -0.3;
    scene.add(grid);

    const ctx = sourceCanvas.getContext('2d');
    if (ctx) {
      const imageData = ctx.getImageData(
        0,
        0,
        sourceCanvas.width,
        sourceCanvas.height
      );
      const meshGroup = buildProcedural3DFromImageData(imageData, {
        mode,
        resolution: 44,
        depthScale,
        wireframe,
      });
      groupRef.current = meshGroup;
      scene.add(meshGroup);
    }

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      controls.autoRotate = autoRotate;
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      if (!mountRef.current) return;
      const w = mountRef.current.clientWidth;
      const h = mountRef.current.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      controls.dispose();
      renderer.dispose();
    };
  }, [open, sourceCanvas, mode, depthScale, wireframe, autoRotate]);

  const setCameraPreset = (preset: '2d' | '3d') => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    ctrl.target.set(0, 0, 0);
    if (preset === '2d') {
      cam.position.set(0, 0, 5.6);
    } else {
      cam.position.set(3.2, -2.4, 4.6);
    }
    ctrl.update();
  };

  const adjustZoom = (factor: number) => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    const dir = new THREE.Vector3().subVectors(cam.position, ctrl.target);
    const nextLen = Math.max(1.6, Math.min(16, dir.length() * factor));
    dir.setLength(nextLen);
    cam.position.copy(ctrl.target).add(dir);
    ctrl.update();
  };

  const handleExport = async (format: 'glb' | 'obj') => {
    if (!groupRef.current) return;
    const blob =
      format === 'glb'
        ? await exportGroupToGLB(groupRef.current)
        : exportGroupToOBJ(groupRef.current);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${projectTitle || 'vektra-model'}.${format}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="three-viewer-title"
      onClose={onClose}
      className="m-auto w-[min(94vw,920px)] rounded-2xl border border-slate-700/80 bg-slate-950 p-0 text-slate-100 shadow-2xl backdrop:bg-black/75"
    >
      <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <Box className="h-5 w-5 text-sky-400" />
          <h1 id="three-viewer-title" className="text-sm font-semibold">
            Vektra 3D Studio — Putar 360° &amp; Ekspor Model
          </h1>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup 3D Viewer"
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="grid gap-4 p-4 lg:grid-cols-[1fr_250px]">
        <div className="relative h-[380px] w-full overflow-hidden rounded-xl border border-slate-800 bg-[#090d16] sm:h-[440px]">
          <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />
          <div className="absolute bottom-3 left-3 flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-950/85 p-1 backdrop-blur">
            <button
              type="button"
              onClick={() => setCameraPreset('2d')}
              className="rounded-md px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-800"
            >
              Tampak 2D
            </button>
            <button
              type="button"
              onClick={() => setCameraPreset('3d')}
              className="rounded-md px-2.5 py-1 text-[11px] font-medium text-sky-300 hover:bg-slate-800"
            >
              Tampak 3D
            </button>
            <button
              type="button"
              onClick={() => adjustZoom(0.8)}
              aria-label="Zoom In"
              className="rounded-md p-1 text-slate-200 hover:bg-slate-800"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => adjustZoom(1.25)}
              aria-label="Zoom Out"
              className="rounded-md p-1 text-slate-200 hover:bg-slate-800"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setCameraPreset('2d')}
              aria-label="Reset Posisi Kamera"
              className="rounded-md p-1 text-slate-200 hover:bg-slate-800"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Mode Geometri AI
              </label>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as MeshBuildMode)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-100"
              >
                <option value="extrude">Extrude 2D → 3D</option>
                <option value="relief">Relief Heightmap</option>
                <option value="architecture">Massa Arsitektur</option>
                <option value="voxel">Voxel / Game Sprite</option>
              </select>
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs text-slate-300">
                <span>Kedalaman</span>
                <span>{depthScale.toFixed(1)}</span>
              </div>
              <input
                type="range"
                min={0.3}
                max={2.6}
                step={0.1}
                value={depthScale}
                onChange={(e) => setDepthScale(parseFloat(e.target.value))}
                className="w-full"
              />
            </div>

            <label className="flex items-center justify-between text-xs text-slate-300">
              <span>Wireframe Mesh</span>
              <input
                type="checkbox"
                checked={wireframe}
                onChange={(e) => setWireframe(e.target.checked)}
              />
            </label>

            <label className="flex items-center justify-between text-xs text-slate-300">
              <span>Putar Otomatis</span>
              <input
                type="checkbox"
                checked={autoRotate}
                onChange={(e) => setAutoRotate(e.target.checked)}
              />
            </label>

            <p className="text-[11px] leading-relaxed text-slate-400">
              Seret bebas ke segala arah untuk memutar 360° (atas, bawah, kiri, kanan), scroll atau cubit layar untuk zoom in/out, dan klik kanan untuk menggeser.
            </p>
          </div>

          <div className="space-y-2 border-t border-slate-800 pt-3">
            <button
              type="button"
              onClick={() => handleExport('glb')}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-sky-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Ekspor .GLB</span>
            </button>
            <button
              type="button"
              onClick={() => handleExport('obj')}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Ekspor .OBJ</span>
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
