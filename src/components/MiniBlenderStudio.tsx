'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import {
  Box,
  Camera,
  Cloud,
  Download,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Maximize2,
  MousePointer,
  Move,
  RotateCw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  createProceduralTexture,
  generateArchitecturalSceneSpecs,
  type MaterialPreset,
  type MeshPrimitiveType,
  type SceneObjectSpec,
} from '@/ai/houseGenerator3D';
import {
  buildProcedural3DFromImageData,
  exportGroupToGLB,
  exportGroupToOBJ,
  hasDrawableArtwork,
} from '@/ai/meshBuilder3D';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { uploadProjectAsset } from '@/lib/supabase/storage';
import type { MeshBuildMode } from '@/types/studio';

type TransformMode = 'select' | 'translate' | 'rotate' | 'scale';
type ShadingMode = 'wireframe' | 'solid' | 'material';

interface MiniBlenderStudioProps {
  open: boolean;
  onClose: () => void;
  sourceCanvas: HTMLCanvasElement | null;
  defaultMeshMode: MeshBuildMode;
  projectId: string;
  projectTitle: string;
}

function buildGeometry(primitive: MeshPrimitiveType): THREE.BufferGeometry {
  switch (primitive) {
    case 'sphere':
      return new THREE.SphereGeometry(0.65, 28, 20);
    case 'cylinder':
      return new THREE.CylinderGeometry(0.5, 0.5, 1.2, 24);
    case 'cone':
      return new THREE.ConeGeometry(0.65, 1.2, 4);
    case 'plane':
      return new THREE.PlaneGeometry(1.6, 1.6);
    case 'torus':
      return new THREE.TorusGeometry(0.55, 0.2, 16, 36);
    case 'cube':
    default:
      return new THREE.BoxGeometry(1, 1, 1);
  }
}

export function MiniBlenderStudio({
  open,
  onClose,
  sourceCanvas,
  defaultMeshMode,
  projectId,
  projectTitle,
}: MiniBlenderStudioProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const mountRef = useRef<HTMLDivElement>(null);

  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const orbitRef = useRef<OrbitControls | null>(null);
  const transformRef = useRef<TransformControls | null>(null);
  const exportRootRef = useRef<THREE.Group | null>(null);
  const objectMapRef = useRef<Map<string, THREE.Object3D>>(new Map());

  const [objects, setObjects] = useState<SceneObjectSpec[]>([
    {
      id: 'default-cube',
      name: 'Kubus Studio',
      primitive: 'cube',
      position: [0, 0.5, 0],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
      color: '#38bdf8',
      roughness: 0.45,
      metalness: 0.15,
      materialPreset: 'plain',
      visible: true,
    },
  ]);
  const [selectedId, setSelectedId] = useState<string | null>('default-cube');
  const [transformMode, setTransformMode] = useState<TransformMode>('translate');
  const [shadingMode, setShadingMode] = useState<ShadingMode>('material');
  const [aiPrompt, setAiPrompt] = useState('');
  const [cloudStatus, setCloudStatus] = useState<string | null>(null);

  const selectedSpec = objects.find((o) => o.id === selectedId) || null;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, sourceCanvas, defaultMeshMode]);

  const applyMaterialToObject = useCallback(
    (obj: THREE.Object3D, spec: SceneObjectSpec, mode: ShadingMode) => {
      obj.traverse((child) => {
        if (!(child instanceof THREE.Mesh)) return;
        const isWire = mode === 'wireframe';

        if (mode === 'solid') {
          child.material = new THREE.MeshStandardMaterial({
            color: 0x94a3b8,
            roughness: 0.65,
            metalness: 0.05,
            side: THREE.DoubleSide,
          });
          return;
        }

        let map: THREE.Texture | null = null;
        if (spec.materialPreset === 'custom' && spec.customTextureDataUrl) {
          const img = new Image();
          const tex = new THREE.Texture(img);
          img.onload = () => {
            tex.needsUpdate = true;
          };
          img.src = spec.customTextureDataUrl;
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.RepeatWrapping;
          tex.colorSpace = THREE.SRGBColorSpace;
          map = tex;
        } else {
          map = createProceduralTexture(spec.materialPreset);
        }

        child.material = new THREE.MeshStandardMaterial({
          color: map ? 0xffffff : new THREE.Color(spec.color),
          map,
          roughness: spec.roughness,
          metalness: spec.metalness,
          wireframe: isWire,
          side: THREE.DoubleSide,
        });
      });
    },
    []
  );

  useEffect(() => {
    if (!open || !mountRef.current) return;

    const container = mountRef.current;
    const width = container.clientWidth || 720;
    const height = container.clientHeight || 460;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0f19);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 150);
    camera.position.set(4.5, 3.6, 5.5);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const orbit = new OrbitControls(camera, renderer.domElement);
    orbit.enableDamping = true;
    orbit.dampingFactor = 0.08;
    orbit.minPolarAngle = 0;
    orbit.maxPolarAngle = Math.PI;
    orbitRef.current = orbit;

    const transform = new TransformControls(camera, renderer.domElement);
    transform.addEventListener('dragging-changed', (event) => {
      orbit.enabled = !event.value;
    });
    transform.addEventListener('objectChange', () => {
      const attached = transform.object;
      if (!attached) return;
      const objId = attached.userData.specId as string | undefined;
      if (!objId) return;
      setObjects((prev) =>
        prev.map((item) =>
          item.id === objId
            ? {
                ...item,
                position: [
                  Number(attached.position.x.toFixed(2)),
                  Number(attached.position.y.toFixed(2)),
                  Number(attached.position.z.toFixed(2)),
                ],
                rotation: [
                  Math.round(THREE.MathUtils.radToDeg(attached.rotation.x)),
                  Math.round(THREE.MathUtils.radToDeg(attached.rotation.y)),
                  Math.round(THREE.MathUtils.radToDeg(attached.rotation.z)),
                ],
                scale: [
                  Number(attached.scale.x.toFixed(2)),
                  Number(attached.scale.y.toFixed(2)),
                  Number(attached.scale.z.toFixed(2)),
                ],
              }
            : item
        )
      );
    });
    transformRef.current = transform;
    const helperObj =
      'getHelper' in transform && typeof transform.getHelper === 'function'
        ? transform.getHelper()
        : (transform as unknown as THREE.Object3D);
    scene.add(helperObj);

    scene.add(new THREE.AmbientLight(0xffffff, 0.75));
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.35);
    keyLight.position.set(5, 8, 6);
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight(0x38bdf8, 0.55);
    fillLight.position.set(-5, 3, -4);
    scene.add(fillLight);

    const grid = new THREE.GridHelper(16, 16, 0x334155, 0x1e293b);
    scene.add(grid);

    const axes = new THREE.AxesHelper(1.2);
    axes.position.set(-7.2, 0.02, -7.2);
    scene.add(axes);

    const root = new THREE.Group();
    scene.add(root);
    exportRootRef.current = root;

    if (sourceCanvas) {
      const sctx = sourceCanvas.getContext('2d');
      if (sctx) {
        const imgData = sctx.getImageData(
          0,
          0,
          sourceCanvas.width,
          sourceCanvas.height
        );
        if (hasDrawableArtwork(imgData)) {
          const group = buildProcedural3DFromImageData(imgData, {
            mode: defaultMeshMode,
            resolution: 64,
            depthScale: 1.0,
          });
          const id = 'canvas-auto-3d';
          group.userData.specId = id;
          group.userData.isCustom2D = true;
          group.position.set(0, 1.5, 0);
          root.add(group);
          objectMapRef.current.set(id, group);
          setObjects([
            {
              id,
              name: 'Desain Kanvas 2D → 3D',
              primitive: 'cube',
              position: [0, 1.5, 0],
              rotation: [0, 0, 0],
              scale: [1, 1, 1],
              color: '#ffffff',
              roughness: 0.45,
              metalness: 0.15,
              materialPreset: 'plain',
              visible: true,
            },
          ]);
          setSelectedId(id);
        }
      }
    }

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(root.children, true);
      if (hits.length > 0) {
        let cur: THREE.Object3D | null = hits[0].object;
        while (cur && !cur.userData.specId && cur.parent) {
          cur = cur.parent;
        }
        if (cur?.userData.specId) {
          setSelectedId(cur.userData.specId as string);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      orbit.update();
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

    const handleKey = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA'
      ) {
        return;
      }
      const k = e.key.toLowerCase();
      if (k === 'g') setTransformMode('translate');
      else if (k === 'r') setTransformMode('rotate');
      else if (k === 's') setTransformMode('scale');
      else if (k === 'escape') setTransformMode('select');
    };
    window.addEventListener('keydown', handleKey);

    const mapRef = objectMapRef.current;

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', handleKey);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      mapRef.clear();
      transform.dispose();
      orbit.dispose();
      renderer.dispose();
    };
  }, [open, sourceCanvas, defaultMeshMode]);

  useEffect(() => {
    const root = exportRootRef.current;
    const transform = transformRef.current;
    if (!root || !open) return;

    const currentIds = new Set(objects.map((o) => o.id));
    for (const [id, mesh] of objectMapRef.current.entries()) {
      if (!currentIds.has(id)) {
        if (transform?.object === mesh) transform.detach();
        root.remove(mesh);
        objectMapRef.current.delete(id);
      }
    }

    for (const spec of objects) {
      let mesh = objectMapRef.current.get(spec.id);
      if (!mesh) {
        const geo = buildGeometry(spec.primitive);
        const mat = new THREE.MeshStandardMaterial({ color: spec.color });
        mesh = new THREE.Mesh(geo, mat);
        mesh.userData.specId = spec.id;
        root.add(mesh);
        objectMapRef.current.set(spec.id, mesh);
      }
      mesh.visible = spec.visible;
      mesh.position.set(...spec.position);
      mesh.rotation.set(
        THREE.MathUtils.degToRad(spec.rotation[0]),
        THREE.MathUtils.degToRad(spec.rotation[1]),
        THREE.MathUtils.degToRad(spec.rotation[2])
      );
      mesh.scale.set(...spec.scale);
      if (!mesh.userData.isCustom2D) {
        applyMaterialToObject(mesh, spec, shadingMode);
      }
    }

    if (transform) {
      const target = selectedId ? objectMapRef.current.get(selectedId) : null;
      if (target && transformMode !== 'select') {
        transform.attach(target);
        transform.setMode(transformMode);
      } else {
        transform.detach();
      }
    }
  }, [objects, selectedId, transformMode, shadingMode, open, applyMaterialToObject]);

  const addPrimitive = (primitive: MeshPrimitiveType, label: string) => {
    const id = crypto.randomUUID();
    const spec: SceneObjectSpec = {
      id,
      name: `${label} ${objects.length + 1}`,
      primitive,
      position: [0, 0.6, 0],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
      color: '#38bdf8',
      roughness: 0.45,
      metalness: 0.15,
      materialPreset: 'plain',
      visible: true,
    };
    setObjects((prev) => [...prev, spec]);
    setSelectedId(id);
  };

  const handleConvert2DTo3D = () => {
    const root = exportRootRef.current;
    if (!root || !sourceCanvas) return;
    const ctx = sourceCanvas.getContext('2d');
    if (!ctx) return;

    const imgData = ctx.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height);
    const group = buildProcedural3DFromImageData(imgData, {
      mode: defaultMeshMode,
      resolution: 64,
      depthScale: 1.0,
    });
    const id = crypto.randomUUID();
    group.userData.specId = id;
    group.userData.isCustom2D = true;
    group.position.set(0, 1.2, 0);
    root.add(group);
    objectMapRef.current.set(id, group);

    setObjects((prev) => [
      ...prev,
      {
        id,
        name: 'Ekstrusi Kanvas 2D',
        primitive: 'cube',
        position: [0, 1.2, 0],
        rotation: [0, 0, 0],
        scale: [1, 1, 1],
        color: '#ffffff',
        roughness: 0.45,
        metalness: 0.15,
        materialPreset: 'plain',
        visible: true,
      },
    ]);
    setSelectedId(id);
  };

  const handleGenerateHouseAI = (promptOverride?: string) => {
    const text = (promptOverride ?? aiPrompt).trim() || 'Rumah minimalis 2 lantai';
    const generated = generateArchitecturalSceneSpecs(text);
    setObjects(generated);
    if (generated[0]) setSelectedId(generated[0].id);
  };

  const updateSelected = (patch: Partial<SceneObjectSpec>) => {
    if (!selectedId) return;
    setObjects((prev) =>
      prev.map((item) => (item.id === selectedId ? { ...item, ...patch } : item))
    );
  };

  const handleCustomTextureUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedId) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateSelected({
          materialPreset: 'custom',
          customTextureDataUrl: reader.result,
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleExport = async (format: 'glb' | 'obj') => {
    if (!exportRootRef.current) return;
    const blob =
      format === 'glb'
        ? await exportGroupToGLB(exportRootRef.current)
        : exportGroupToOBJ(exportRootRef.current);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${projectTitle || 'vektra-3d'}.${format}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleSave3DToCloud = async () => {
    setCloudStatus('Menyimpan...');
    const payload = JSON.stringify({ version: 1, objects });
    try {
      window.localStorage.setItem(`vektra_3d_${projectId}`, payload);
    } catch {
    }

    if (!isSupabaseConfigured()) {
      setCloudStatus('Tersimpan Lokal');
      setTimeout(() => setCloudStatus(null), 2000);
      return;
    }

    const supabase = createClient();
    const { data } = await supabase.auth.getUser();
    if (!data.user) {
      setCloudStatus('Tersimpan Lokal');
      setTimeout(() => setCloudStatus(null), 2000);
      return;
    }

    const blob = new Blob([payload], { type: 'application/json' });
    const url = await uploadProjectAsset(
      data.user.id,
      projectId,
      'scene3d.json',
      blob,
      'application/json'
    );
    if (url) {
      await supabase
        .from('projects')
        .update({ model_url: url, updated_at: new Date().toISOString() })
        .eq('id', projectId);
      setCloudStatus('Tersimpan Cloud!');
    } else {
      setCloudStatus('Tersimpan Lokal');
    }
    setTimeout(() => setCloudStatus(null), 2200);
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="mini-blender-title"
      onClose={onClose}
      className="m-auto h-[94dvh] w-[96vw] max-w-7xl overflow-hidden rounded-2xl border border-slate-700 bg-slate-950 p-0 text-slate-100 shadow-2xl backdrop:bg-black/80"
    >
      <div className="flex h-full flex-col">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900 px-3 py-2">
          <div className="flex items-center gap-2">
            <Box className="h-4 w-4 text-sky-400" />
            <h1 id="mini-blender-title" className="text-xs font-bold sm:text-sm">
              Vektra 3D Studio (Mini-Blender)
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {[
              { id: 'select' as const, label: 'Pilih', icon: <MousePointer className="h-3.5 w-3.5" /> },
              { id: 'translate' as const, label: 'Move (G)', icon: <Move className="h-3.5 w-3.5" /> },
              { id: 'rotate' as const, label: 'Rotate (R)', icon: <RotateCw className="h-3.5 w-3.5" /> },
              { id: 'scale' as const, label: 'Scale (S)', icon: <Maximize2 className="h-3.5 w-3.5" /> },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setTransformMode(m.id)}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold ${
                  transformMode === m.id
                    ? 'bg-sky-500 text-slate-950'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {m.icon}
                <span className="hidden md:inline">{m.label}</span>
              </button>
            ))}

            <div className="mx-1 h-4 w-px bg-slate-700" />

            {(['wireframe', 'solid', 'material'] as ShadingMode[]).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setShadingMode(s)}
                className={`rounded-md px-2 py-1 text-[11px] font-semibold capitalize ${
                  shadingMode === s
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {s === 'material' ? 'Material' : s}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleSave3DToCloud}
              className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-sky-300 hover:bg-slate-700"
            >
              <Cloud className="h-3.5 w-3.5" />
              <span>{cloudStatus || 'Simpan 3D'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleExport('glb')}
              className="inline-flex items-center gap-1 rounded-md bg-sky-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-sky-400"
            >
              <Download className="h-3.5 w-3.5" />
              <span>.GLB</span>
            </button>
            <button
              type="button"
              onClick={() => handleExport('obj')}
              className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-semibold hover:bg-slate-700"
            >
              <span>.OBJ</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup 3D Studio"
              className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-[230px_1fr_270px] lg:overflow-hidden">
          <aside className="space-y-3 border-b border-slate-800 bg-slate-900/70 p-3 lg:overflow-y-auto lg:border-r lg:border-b-0">
            <div>
              <div className="mb-1.5 text-[11px] font-bold uppercase text-slate-400">
                Tambah Mesh
              </div>
              <div className="grid grid-cols-3 gap-1.5 lg:grid-cols-2">
                {(
                  [
                    ['cube', 'Cube'],
                    ['sphere', 'Sphere'],
                    ['cylinder', 'Cylinder'],
                    ['cone', 'Cone'],
                    ['plane', 'Plane'],
                    ['torus', 'Torus'],
                  ] as [MeshPrimitiveType, string][]
                ).map(([type, label]) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => addPrimitive(type, label)}
                    className="rounded-lg border border-slate-700 bg-slate-800 px-2 py-1.5 text-[11px] font-semibold hover:border-sky-500"
                  >
                    + {label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleConvert2DTo3D}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-violet-500/20 px-3 py-2 text-xs font-bold text-violet-200 ring-1 ring-violet-400/50 hover:bg-violet-500/30"
            >
              <Box className="h-3.5 w-3.5" />
              <span>Extrude Kanvas 2D → 3D</span>
            </button>

            <div className="space-y-2 border-t border-slate-800 pt-3">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-amber-300">
                <Sparkles className="h-3.5 w-3.5" />
                <span>AI Desain Rumah / Ruang</span>
              </div>
              <input
                type="text"
                placeholder="Misal: Rumah 2 lantai bata"
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white focus:border-sky-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => handleGenerateHouseAI()}
                className="w-full rounded-lg bg-amber-400 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-300"
              >
                Buat Desain 3D AI
              </button>
              <div className="flex flex-wrap gap-1">
                {['Rumah 2 lantai', 'Kamar interior', 'Kafe bata'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setAiPrompt(preset);
                      handleGenerateHouseAI(preset);
                    }}
                    className="rounded bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300 hover:bg-slate-700"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
          </aside>

          <main className="relative min-h-[300px] bg-[#0b0f19]">
            <div ref={mountRef} className="h-full w-full" />
            <div className="pointer-events-none absolute bottom-2 left-2 rounded bg-slate-950/80 px-2.5 py-1 text-[10px] text-slate-300">
              Seret 360° • Scroll Zoom • Klik objek lalu tarik Gizmo X/Y/Z
            </div>
          </main>

          <aside className="flex flex-col border-t border-slate-800 bg-slate-900/70 lg:overflow-y-auto lg:border-t-0 lg:border-l">
            <div className="border-b border-slate-800 p-3">
              <div className="mb-2 text-[11px] font-bold uppercase text-slate-400">
                Scene Outliner ({objects.length})
              </div>
              <div className="max-h-36 space-y-1 overflow-y-auto">
                {objects.map((obj) => (
                  <div
                    key={obj.id}
                    onClick={() => setSelectedId(obj.id)}
                    className={`flex cursor-pointer items-center justify-between rounded-md px-2 py-1 text-xs ${
                      obj.id === selectedId
                        ? 'bg-sky-500/20 text-sky-200 ring-1 ring-sky-400/50'
                        : 'bg-slate-950/50 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <span className="truncate font-medium">{obj.name}</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setObjects((prev) =>
                            prev.map((o) =>
                              o.id === obj.id ? { ...o, visible: !o.visible } : o
                            )
                          );
                        }}
                        className="p-0.5 text-slate-400 hover:text-white"
                      >
                        {obj.visible ? (
                          <Eye className="h-3.5 w-3.5" />
                        ) : (
                          <EyeOff className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setObjects((prev) => prev.filter((o) => o.id !== obj.id));
                          if (selectedId === obj.id) setSelectedId(null);
                        }}
                        className="p-0.5 text-slate-400 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {selectedSpec ? (
              <div className="space-y-3 p-3 text-xs">
                <div className="text-[11px] font-bold uppercase text-slate-400">
                  Properti Objek &amp; Material
                </div>

                <input
                  type="text"
                  value={selectedSpec.name}
                  onChange={(e) => updateSelected({ name: e.target.value })}
                  className="w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-xs font-semibold"
                />

                <div className="space-y-1.5">
                  <div className="text-[10px] text-slate-400">Posisi (X, Y, Z)</div>
                  <div className="grid grid-cols-3 gap-1">
                    {[0, 1, 2].map((axis) => (
                      <input
                        key={`pos-${axis}`}
                        type="number"
                        step={0.1}
                        value={selectedSpec.position[axis]}
                        onChange={(e) => {
                          const next: [number, number, number] = [...selectedSpec.position];
                          next[axis] = parseFloat(e.target.value) || 0;
                          updateSelected({ position: next });
                        }}
                        className="w-full rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-[11px]"
                      />
                    ))}
                  </div>

                  <div className="text-[10px] text-slate-400">Rotasi (°)</div>
                  <div className="grid grid-cols-3 gap-1">
                    {[0, 1, 2].map((axis) => (
                      <input
                        key={`rot-${axis}`}
                        type="number"
                        step={5}
                        value={selectedSpec.rotation[axis]}
                        onChange={(e) => {
                          const next: [number, number, number] = [...selectedSpec.rotation];
                          next[axis] = parseFloat(e.target.value) || 0;
                          updateSelected({ rotation: next });
                        }}
                        className="w-full rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-[11px]"
                      />
                    ))}
                  </div>

                  <div className="text-[10px] text-slate-400">Skala (X, Y, Z)</div>
                  <div className="grid grid-cols-3 gap-1">
                    {[0, 1, 2].map((axis) => (
                      <input
                        key={`scl-${axis}`}
                        type="number"
                        step={0.1}
                        min={0.05}
                        value={selectedSpec.scale[axis]}
                        onChange={(e) => {
                          const next: [number, number, number] = [...selectedSpec.scale];
                          next[axis] = Math.max(0.05, parseFloat(e.target.value) || 0.1);
                          updateSelected({ scale: next });
                        }}
                        className="w-full rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-[11px]"
                      />
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-300">Warna Dasar</span>
                  <input
                    type="color"
                    value={selectedSpec.color}
                    onChange={(e) => updateSelected({ color: e.target.value })}
                    className="h-6 w-10 cursor-pointer rounded border border-slate-700 bg-transparent"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] text-slate-300">
                    <span>Roughness</span>
                    <span>{selectedSpec.roughness.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={selectedSpec.roughness}
                    onChange={(e) =>
                      updateSelected({ roughness: parseFloat(e.target.value) })
                    }
                    className="w-full"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] text-slate-300">
                    <span>Metalness</span>
                    <span>{selectedSpec.metalness.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={selectedSpec.metalness}
                    onChange={(e) =>
                      updateSelected({ metalness: parseFloat(e.target.value) })
                    }
                    className="w-full"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] text-slate-300">
                    Tekstur / Material
                  </label>
                  <select
                    value={selectedSpec.materialPreset}
                    onChange={(e) =>
                      updateSelected({
                        materialPreset: e.target.value as MaterialPreset,
                      })
                    }
                    className="w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs"
                  >
                    <option value="plain">Polos</option>
                    <option value="brick">Batu Bata</option>
                    <option value="wood">Kayu</option>
                    <option value="marble">Marmer</option>
                    <option value="fabric">Kain</option>
                    <option value="metal">Logam</option>
                    <option value="custom">Tekstur Foto Sendiri</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  <label className="flex cursor-pointer items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-800 py-1.5 text-[11px] font-semibold hover:bg-slate-700">
                    <ImageIcon className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Galeri HP</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleCustomTextureUpload}
                      className="hidden"
                    />
                  </label>
                  <label className="flex cursor-pointer items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-800 py-1.5 text-[11px] font-semibold hover:bg-slate-700">
                    <Camera className="h-3.5 w-3.5 text-sky-400" />
                    <span>Kamera</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handleCustomTextureUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            ) : (
              <div className="p-4 text-center text-xs text-slate-500">
                Pilih objek di viewport atau outliner untuk mengatur properti.
              </div>
            )}
          </aside>
        </div>
      </div>
    </dialog>
  );
}
