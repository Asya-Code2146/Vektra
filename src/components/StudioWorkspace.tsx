'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Box,
  Brush,
  Camera,
  Check,
  Circle,
  Cloud,
  Download,
  Eraser,
  Eye,
  EyeOff,
  Hand,
  Layers,
  Minus,
  PaintBucket,
  PenTool,
  Pipette,
  Plus,
  Redo2,
  ScanLine,
  Sparkles,
  Square,
  Trash2,
  Triangle,
  Type,
  Undo2,
  Wand2,
} from 'lucide-react';
import { correctStroke } from '@/ai/lineCorrection';
import {
  applyAutoShading,
  generateHarmonyPalette,
  smartFloodFill,
  type HarmonyScheme,
} from '@/ai/smartColoring';
import {
  exportCanvasAs3D,
  exportCanvasAsJPG,
  exportCanvasAsPDF,
  exportCanvasAsPNG,
  exportCanvasAsSVG,
} from '@/lib/exportUtils';
import { FIELD_DEFINITIONS, FIELD_MAP } from '@/lib/fieldPresets';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { loadSceneFromUrl, saveProjectToCloud } from '@/lib/supabase/storage';
import type {
  CreativeField,
  GridOverlayMode,
  InputMethod,
  ScenePayload,
  StrokePoint,
  StudioLayer,
  ToolType,
} from '@/types/studio';
import { HandTrackingPanel, type HandTrackingFrame } from './HandTrackingModal';
import { PaperScanModal } from './PaperScanModal';
import { PwaInstallButton } from './PwaInstallButton';
import { ThreeViewerModal } from './ThreeViewerModal';

interface StudioWorkspaceProps {
  initialProjectId?: string;
  initialField?: CreativeField;
  initialTitle?: string;
}

const CANVAS_W = 1280;
const CANVAS_H = 800;

function drawOverlayGuides(
  ctx: CanvasRenderingContext2D,
  mode: GridOverlayMode,
  w: number,
  h: number
) {
  ctx.clearRect(0, 0, w, h);
  if (mode === 'none') return;

  ctx.save();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.lineWidth = 1.2;

  if (mode === 'rule_thirds') {
    ctx.setLineDash([6, 6]);
    for (const f of [1 / 3, 2 / 3]) {
      ctx.beginPath();
      ctx.moveTo(w * f, 0);
      ctx.lineTo(w * f, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, h * f);
      ctx.lineTo(w, h * f);
      ctx.stroke();
    }
  } else if (mode === 'comic_4panel' || mode === 'comic_6panel') {
    const cols = 2;
    const rows = mode === 'comic_4panel' ? 2 : 3;
    const pad = 36;
    const gap = 18;
    const cellW = (w - pad * 2 - gap * (cols - 1)) / cols;
    const cellH = (h - pad * 2 - gap * (rows - 1)) / rows;
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
    ctx.lineWidth = 2;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.strokeRect(
          pad + c * (cellW + gap),
          pad + r * (cellH + gap),
          cellW,
          cellH
        );
      }
    }
  } else if (
    mode === 'perspective_1pt' ||
    mode === 'perspective_2pt' ||
    mode === 'perspective_3pt'
  ) {
    const horizonY = h * 0.48;
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.45)';
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    ctx.lineTo(w, horizonY);
    ctx.stroke();

    const vps: [number, number][] =
      mode === 'perspective_1pt'
        ? [[w * 0.5, horizonY]]
        : mode === 'perspective_2pt'
        ? [
            [w * 0.1, horizonY],
            [w * 0.9, horizonY],
          ]
        : [
            [w * 0.1, horizonY],
            [w * 0.9, horizonY],
            [w * 0.5, h * 0.95],
          ];

    ctx.strokeStyle = 'rgba(16, 185, 129, 0.22)';
    for (const [vx, vy] of vps) {
      for (let i = 0; i < 16; i++) {
        const angle = (i / 16) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(vx, vy);
        ctx.lineTo(vx + Math.cos(angle) * 1600, vy + Math.sin(angle) * 1600);
        ctx.stroke();
      }
    }
  } else if (mode === 'interior_plan') {
    ctx.strokeStyle = 'rgba(249, 115, 22, 0.22)';
    const step = 40;
    for (let x = 0; x <= w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(249, 115, 22, 0.55)';
    ctx.lineWidth = 3;
    ctx.strokeRect(120, 80, w - 240, h - 160);
  } else if (mode === 'pixel_32') {
    ctx.strokeStyle = 'rgba(6, 182, 212, 0.22)';
    const step = 25;
    for (let x = 0; x <= w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  } else if (mode === 'fashion_croquis') {
    const cx = w / 2;
    ctx.strokeStyle = 'rgba(236, 72, 153, 0.45)';
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(cx, 50);
    ctx.lineTo(cx, h - 50);
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(cx, 115, 34, 46, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx - 88, 195);
    ctx.lineTo(cx + 88, 195);
    ctx.lineTo(cx + 48, 345);
    ctx.lineTo(cx + 76, 445);
    ctx.lineTo(cx - 76, 445);
    ctx.lineTo(cx - 48, 345);
    ctx.closePath();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx - 44, 445);
    ctx.lineTo(cx - 26, 735);
    ctx.moveTo(cx + 44, 445);
    ctx.lineTo(cx + 26, 735);
    ctx.stroke();
  }

  ctx.restore();
}

export function StudioWorkspace({
  initialProjectId,
  initialField = 'graphic',
  initialTitle = 'Karya Vektra Baru',
}: StudioWorkspaceProps) {
  const [projectId] = useState<string>(
    () => initialProjectId || crypto.randomUUID()
  );
  const [title, setTitle] = useState(initialTitle);
  const [activeField, setActiveField] = useState<CreativeField>(initialField);
  const [activeTool, setActiveTool] = useState<ToolType>(
    FIELD_MAP[initialField].defaultTool
  );
  const [overlayMode, setOverlayMode] = useState<GridOverlayMode>(
    FIELD_MAP[initialField].defaultOverlay
  );
  const [inputMethod, setInputMethod] = useState<InputMethod>('mouse');

  const [brushColor, setBrushColor] = useState('#38bdf8');
  const [brushSize, setBrushSize] = useState(8);
  const [aiCorrectionEnabled, setAiCorrectionEnabled] = useState(true);
  const [aiFeedback, setAiFeedback] = useState<string>('AI Studio Siap');
  const [harmonyScheme, setHarmonyScheme] = useState<HarmonyScheme>('triadic');

  const [layers, setLayers] = useState<StudioLayer[]>([
    { id: 'layer-1', name: 'Layer 1', visible: true, opacity: 1, locked: false },
  ]);
  const [activeLayerId, setActiveLayerId] = useState('layer-1');

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [show3DModal, setShow3DModal] = useState(false);
  const [showPaperScan, setShowPaperScan] = useState(false);
  const [handTrackingActive, setHandTrackingActive] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);

  const [userId, setUserId] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'local'>('idle');

  const displayCanvasRef = useRef<HTMLCanvasElement>(null);
  const guideCanvasRef = useRef<HTMLCanvasElement>(null);
  const layerCanvasesRef = useRef<Map<string, HTMLCanvasElement>>(new Map());
  const historyRef = useRef<{ layerId: string; imageData: ImageData }[]>([]);
  const redoRef = useRef<{ layerId: string; imageData: ImageData }[]>([]);

  const isDrawingRef = useRef(false);
  const activeStrokeRef = useRef<StrokePoint[]>([]);
  const shapeStartRef = useRef<{ x: number; y: number } | null>(null);
  const preStrokeSnapshotRef = useRef<ImageData | null>(null);
  const panStartRef = useRef<{ x: number; y: number; px: number; py: number } | null>(
    null
  );
  const handDrawingRef = useRef(false);

  const fieldDef = FIELD_MAP[activeField];

  const harmonyColors = useMemo(
    () => generateHarmonyPalette(brushColor, harmonyScheme),
    [brushColor, harmonyScheme]
  );

  const getOrCreateLayerCanvas = useCallback((id: string) => {
    let c = layerCanvasesRef.current.get(id);
    if (!c) {
      c = document.createElement('canvas');
      c.width = CANVAS_W;
      c.height = CANVAS_H;
      layerCanvasesRef.current.set(id, c);
    }
    return c;
  }, []);

  const compositeLayers = useCallback(() => {
    const display = displayCanvasRef.current;
    if (!display) return;
    const ctx = display.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    for (const layer of layers) {
      if (!layer.visible) continue;
      const lc = getOrCreateLayerCanvas(layer.id);
      ctx.save();
      ctx.globalAlpha = layer.opacity;
      ctx.drawImage(lc, 0, 0);
      ctx.restore();
    }
  }, [layers, getOrCreateLayerCanvas]);

  useEffect(() => {
    compositeLayers();
  }, [compositeLayers]);

  useEffect(() => {
    const guide = guideCanvasRef.current;
    if (!guide) return;
    const ctx = guide.getContext('2d');
    if (!ctx) return;
    drawOverlayGuides(ctx, overlayMode, CANVAS_W, CANVAS_H);
  }, [overlayMode]);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      setUserId(data.user.id);

      if (initialProjectId) {
        const { data: project } = await supabase
          .from('projects')
          .select('*')
          .eq('id', initialProjectId)
          .single();

        if (project) {
          setTitle(project.title);
          const f = project.active_field as CreativeField;
          setActiveField(f);
          setOverlayMode(FIELD_MAP[f].defaultOverlay);

          if (project.scene_url) {
            const scene = await loadSceneFromUrl(project.scene_url);
            if (scene && scene.layers.length > 0) {
              const loadedLayers: StudioLayer[] = [];
              for (const item of scene.layers) {
                loadedLayers.push({
                  id: item.id,
                  name: item.name,
                  visible: item.visible,
                  opacity: item.opacity,
                  locked: item.locked,
                });
                const lc = getOrCreateLayerCanvas(item.id);
                const lctx = lc.getContext('2d');
                if (lctx && item.dataUrl) {
                  await new Promise<void>((resolve) => {
                    const img = new Image();
                    img.onload = () => {
                      lctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
                      lctx.drawImage(img, 0, 0);
                      resolve();
                    };
                    img.onerror = () => resolve();
                    img.src = item.dataUrl;
                  });
                }
              }
              setLayers(loadedLayers);
              setActiveLayerId(loadedLayers[0].id);
            }
          }
        }
      }
    });
  }, [initialProjectId, getOrCreateLayerCanvas]);

  const pushHistory = useCallback(
    (layerId: string) => {
      const lc = getOrCreateLayerCanvas(layerId);
      const ctx = lc.getContext('2d');
      if (!ctx) return;
      const snap = ctx.getImageData(0, 0, CANVAS_W, CANVAS_H);
      historyRef.current.push({ layerId, imageData: snap });
      if (historyRef.current.length > 35) {
        historyRef.current.shift();
      }
      redoRef.current = [];
    },
    [getOrCreateLayerCanvas]
  );

  const handleUndo = useCallback(() => {
    const item = historyRef.current.pop();
    if (!item) return;
    const lc = getOrCreateLayerCanvas(item.layerId);
    const ctx = lc.getContext('2d');
    if (!ctx) return;
    const current = ctx.getImageData(0, 0, CANVAS_W, CANVAS_H);
    redoRef.current.push({ layerId: item.layerId, imageData: current });
    ctx.putImageData(item.imageData, 0, 0);
    compositeLayers();
    setAiFeedback('Undo diterapkan');
  }, [getOrCreateLayerCanvas, compositeLayers]);

  const handleRedo = useCallback(() => {
    const item = redoRef.current.pop();
    if (!item) return;
    const lc = getOrCreateLayerCanvas(item.layerId);
    const ctx = lc.getContext('2d');
    if (!ctx) return;
    const current = ctx.getImageData(0, 0, CANVAS_W, CANVAS_H);
    historyRef.current.push({ layerId: item.layerId, imageData: current });
    ctx.putImageData(item.imageData, 0, 0);
    compositeLayers();
    setAiFeedback('Redo diterapkan');
  }, [getOrCreateLayerCanvas, compositeLayers]);

  const buildScenePayload = useCallback((): ScenePayload => {
    return {
      version: 1,
      activeField,
      width: CANVAS_W,
      height: CANVAS_H,
      backgroundColor: '#ffffff',
      layers: layers.map((l) => ({
        ...l,
        dataUrl: getOrCreateLayerCanvas(l.id).toDataURL('image/png'),
      })),
    };
  }, [activeField, layers, getOrCreateLayerCanvas]);

  const handleCloudSave = useCallback(async () => {
    const display = displayCanvasRef.current;
    if (!display) return;
    setSaveState('saving');

    const scene = buildScenePayload();
    try {
      window.localStorage.setItem(
        `vektra_local_${projectId}`,
        JSON.stringify({ id: projectId, title, activeField, updatedAt: Date.now() })
      );
    } catch {
    }

    if (!userId || !isSupabaseConfigured()) {
      setSaveState('local');
      setTimeout(() => setSaveState('idle'), 2000);
      return;
    }

    const thumbBlob = await new Promise<Blob | null>((resolve) =>
      display.toBlob((b) => resolve(b), 'image/png')
    );

    if (!thumbBlob) {
      setSaveState('local');
      return;
    }

    const saved = await saveProjectToCloud({
      userId,
      projectId,
      title,
      activeField,
      canvasWidth: CANVAS_W,
      canvasHeight: CANVAS_H,
      scene,
      thumbnailBlob: thumbBlob,
    });

    setSaveState(saved ? 'saved' : 'local');
    setTimeout(() => setSaveState('idle'), 2200);
  }, [buildScenePayload, projectId, title, activeField, userId]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (userId && isSupabaseConfigured()) {
        handleCloudSave();
      }
    }, 30000);
    return () => clearInterval(timer);
  }, [userId, handleCloudSave]);

  const handleFieldSwitch = (nextField: CreativeField) => {
    setActiveField(nextField);
    const def = FIELD_MAP[nextField];
    setActiveTool(def.defaultTool);
    setOverlayMode(def.defaultOverlay);
    setAiFeedback(`Bidang beralih ke ${def.label} — kanvas tetap aman`);
  };

  const getCanvasPoint = (clientX: number, clientY: number, pressure: number): StrokePoint => {
    const canvas = displayCanvasRef.current;
    if (!canvas) return { x: 0, y: 0, pressure };
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * CANVAS_W;
    const y = ((clientY - rect.top) / rect.height) * CANVAS_H;
    return { x, y, pressure: pressure > 0 ? pressure : 0.5 };
  };

  const drawStrokeSegment = (
    ctx: CanvasRenderingContext2D,
    p1: StrokePoint,
    p2: StrokePoint,
    isEraser: boolean
  ) => {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalCompositeOperation = isEraser ? 'destination-out' : 'source-over';
    ctx.strokeStyle = isEraser ? 'rgba(0,0,0,1)' : brushColor;
    const pressureFactor =
      activeTool === 'pen'
        ? 0.85
        : Math.max(0.25, Math.min(1.8, p2.pressure * 1.6));
    ctx.lineWidth = Math.max(1, brushSize * pressureFactor);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
    ctx.restore();
  };

  const drawPolyline = (
    ctx: CanvasRenderingContext2D,
    points: StrokePoint[],
    isEraser: boolean
  ) => {
    if (points.length < 2) return;
    for (let i = 1; i < points.length; i++) {
      drawStrokeSegment(ctx, points[i - 1], points[i], isEraser);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);

    if (e.pointerType === 'pen') setInputMethod('stylus');
    else if (e.pointerType === 'touch') setInputMethod('touch');
    else setInputMethod('mouse');

    if (activeTool === 'pan') {
      panStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        px: pan.x,
        py: pan.y,
      };
      return;
    }

    const activeLayer = layers.find((l) => l.id === activeLayerId);
    if (!activeLayer || activeLayer.locked) return;

    const pt = getCanvasPoint(e.clientX, e.clientY, e.pressure);
    const lc = getOrCreateLayerCanvas(activeLayerId);
    const lctx = lc.getContext('2d');
    if (!lctx) return;

    if (activeTool === 'eyedropper') {
      const display = displayCanvasRef.current;
      const dctx = display?.getContext('2d');
      if (dctx) {
        const px = Math.max(0, Math.min(CANVAS_W - 1, Math.floor(pt.x)));
        const py = Math.max(0, Math.min(CANVAS_H - 1, Math.floor(pt.y)));
        const pixel = dctx.getImageData(px, py, 1, 1).data;
        const hex = `#${[pixel[0], pixel[1], pixel[2]]
          .map((v) => v.toString(16).padStart(2, '0'))
          .join('')}`;
        setBrushColor(hex);
        setAiFeedback(`Warna diambil: ${hex}`);
      }
      return;
    }

    if (activeTool === 'fill') {
      pushHistory(activeLayerId);
      const img = lctx.getImageData(0, 0, CANVAS_W, CANVAS_H);
      smartFloodFill(img, pt.x, pt.y, brushColor, 36, 2);
      lctx.putImageData(img, 0, 0);
      compositeLayers();
      setAiFeedback('Smart Flood Fill diterapkan');
      return;
    }

    if (activeTool === 'text') {
      const textVal = window.prompt('Masukkan teks tipografi:');
      if (textVal) {
        pushHistory(activeLayerId);
        lctx.save();
        lctx.fillStyle = brushColor;
        lctx.font = `700 ${Math.max(20, brushSize * 4)}px sans-serif`;
        lctx.fillText(textVal, pt.x, pt.y);
        lctx.restore();
        compositeLayers();
      }
      return;
    }

    pushHistory(activeLayerId);
    isDrawingRef.current = true;
    activeStrokeRef.current = [pt];
    shapeStartRef.current = { x: pt.x, y: pt.y };
    preStrokeSnapshotRef.current = lctx.getImageData(0, 0, CANVAS_W, CANVAS_H);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activeTool === 'pan' && panStartRef.current) {
      const dx = e.clientX - panStartRef.current.x;
      const dy = e.clientY - panStartRef.current.y;
      setPan({ x: panStartRef.current.px + dx, y: panStartRef.current.py + dy });
      return;
    }

    if (!isDrawingRef.current) return;
    const lc = getOrCreateLayerCanvas(activeLayerId);
    const lctx = lc.getContext('2d');
    if (!lctx) return;

    const pt = getCanvasPoint(e.clientX, e.clientY, e.pressure);

    if (
      activeTool === 'line' ||
      activeTool === 'rect' ||
      activeTool === 'circle' ||
      activeTool === 'triangle'
    ) {
      if (preStrokeSnapshotRef.current && shapeStartRef.current) {
        lctx.putImageData(preStrokeSnapshotRef.current, 0, 0);
        const sx = shapeStartRef.current.x;
        const sy = shapeStartRef.current.y;
        lctx.save();
        lctx.strokeStyle = brushColor;
        lctx.lineWidth = brushSize;
        lctx.lineCap = 'round';
        lctx.lineJoin = 'round';
        lctx.beginPath();

        if (activeTool === 'line') {
          lctx.moveTo(sx, sy);
          lctx.lineTo(pt.x, pt.y);
        } else if (activeTool === 'rect') {
          lctx.strokeRect(sx, sy, pt.x - sx, pt.y - sy);
        } else if (activeTool === 'circle') {
          const r = Math.hypot(pt.x - sx, pt.y - sy);
          lctx.arc(sx, sy, r, 0, Math.PI * 2);
        } else if (activeTool === 'triangle') {
          lctx.moveTo((sx + pt.x) / 2, sy);
          lctx.lineTo(pt.x, pt.y);
          lctx.lineTo(sx, pt.y);
          lctx.closePath();
        }
        lctx.stroke();
        lctx.restore();
        compositeLayers();
      }
      return;
    }

    const prev = activeStrokeRef.current[activeStrokeRef.current.length - 1];
    activeStrokeRef.current.push(pt);
    if (prev) {
      drawStrokeSegment(lctx, prev, pt, activeTool === 'eraser');
      compositeLayers();
    }
  };

  const handlePointerUp = () => {
    if (panStartRef.current) {
      panStartRef.current = null;
      return;
    }

    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;

    if (
      aiCorrectionEnabled &&
      (activeTool === 'brush' || activeTool === 'pen') &&
      activeStrokeRef.current.length >= 4 &&
      preStrokeSnapshotRef.current
    ) {
      const lc = getOrCreateLayerCanvas(activeLayerId);
      const lctx = lc.getContext('2d');
      if (lctx) {
        const result = correctStroke(activeStrokeRef.current, {
          smoothStrength: 2,
          angleSnapDegrees: 15,
          recognizeShape: true,
        });
        lctx.putImageData(preStrokeSnapshotRef.current, 0, 0);
        drawPolyline(lctx, result.points, false);
        compositeLayers();

        if (result.detectedShape !== 'freehand') {
          setAiFeedback(
            `AI merapikan bentuk: ${result.detectedShape.toUpperCase()} (${Math.round(
              result.confidence * 100
            )}%)`
          );
        } else {
          setAiFeedback('AI menghaluskan garis otomatis');
        }
      }
    }

    activeStrokeRef.current = [];
    shapeStartRef.current = null;
    preStrokeSnapshotRef.current = null;
  };

  const handleHandFrame = useCallback(
    (frame: HandTrackingFrame) => {
      setInputMethod('hand_cam');
      if (frame.gesture === 'palm_undo') {
        if (handDrawingRef.current) {
          handDrawingRef.current = false;
          activeStrokeRef.current = [];
        }
        handleUndo();
        return;
      }

      if (frame.gesture === 'pinch_zoom') {
        handDrawingRef.current = false;
        if (Math.abs(frame.pinchScaleDelta) > 0.01) {
          setZoom((z) => Math.max(0.4, Math.min(2.5, z + frame.pinchScaleDelta)));
        }
        return;
      }

      if (frame.gesture === 'draw') {
        const lc = getOrCreateLayerCanvas(activeLayerId);
        const lctx = lc.getContext('2d');
        if (!lctx) return;

        const pt: StrokePoint = {
          x: Math.max(0, Math.min(CANVAS_W, frame.nx * CANVAS_W)),
          y: Math.max(0, Math.min(CANVAS_H, frame.ny * CANVAS_H)),
          pressure: 0.65,
        };

        if (!handDrawingRef.current) {
          pushHistory(activeLayerId);
          handDrawingRef.current = true;
          activeStrokeRef.current = [pt];
        } else {
          const prev = activeStrokeRef.current[activeStrokeRef.current.length - 1];
          activeStrokeRef.current.push(pt);
          if (prev) {
            drawStrokeSegment(lctx, prev, pt, false);
            compositeLayers();
          }
        }
      } else {
        handDrawingRef.current = false;
        activeStrokeRef.current = [];
      }
    },
    [activeLayerId, getOrCreateLayerCanvas, pushHistory, compositeLayers, handleUndo]
  );

  const handleQuickAction = (action: string) => {
    if (action.startsWith('overlay:')) {
      setOverlayMode(action.replace('overlay:', '') as GridOverlayMode);
      return;
    }
    if (action.startsWith('harmony:')) {
      setHarmonyScheme(action.replace('harmony:', '') as HarmonyScheme);
      setAiFeedback('Palet harmoni warna AI diperbarui');
      return;
    }
    if (action === 'modal:paperscan') {
      setShowPaperScan(true);
      return;
    }
    if (action === 'modal:3d_voxel') {
      setShow3DModal(true);
      return;
    }

    const lc = getOrCreateLayerCanvas(activeLayerId);
    const lctx = lc.getContext('2d');
    if (!lctx) return;
    pushHistory(activeLayerId);

    if (action === 'ai:autoshade') {
      const img = lctx.getImageData(0, 0, CANVAS_W, CANVAS_H);
      applyAutoShading(img, 45, 0.35);
      lctx.putImageData(img, 0, 0);
      compositeLayers();
      setAiFeedback('Auto-Shading AI arah cahaya 45° diterapkan');
      return;
    }

    if (action === 'ai:seamless') {
      const snap = document.createElement('canvas');
      snap.width = CANVAS_W;
      snap.height = CANVAS_H;
      snap.getContext('2d')?.drawImage(lc, 0, 0);
      lctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
      const hw = CANVAS_W / 2;
      const hh = CANVAS_H / 2;
      lctx.drawImage(snap, 0, 0, hw, hh);
      lctx.drawImage(snap, hw, 0, hw, hh);
      lctx.drawImage(snap, 0, hh, hw, hh);
      lctx.drawImage(snap, hw, hh, hw, hh);
      compositeLayers();
      setAiFeedback('Seamless Texture 2x2 dibuat');
      return;
    }

    if (action === 'stamp:comic_4' || action === 'stamp:comic_6') {
      const rows = action === 'stamp:comic_4' ? 2 : 3;
      const cols = 2;
      const pad = 36;
      const gap = 18;
      const cw = (CANVAS_W - pad * 2 - gap * (cols - 1)) / cols;
      const ch = (CANVAS_H - pad * 2 - gap * (rows - 1)) / rows;
      lctx.save();
      lctx.strokeStyle = '#111827';
      lctx.lineWidth = 4;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          lctx.strokeRect(pad + c * (cw + gap), pad + r * (ch + gap), cw, ch);
        }
      }
      lctx.restore();
      compositeLayers();
      return;
    }

    if (action === 'stamp:bubble') {
      lctx.save();
      lctx.fillStyle = '#ffffff';
      lctx.strokeStyle = '#111827';
      lctx.lineWidth = 3.5;
      lctx.beginPath();
      lctx.ellipse(640, 260, 150, 82, 0, 0, Math.PI * 2);
      lctx.fill();
      lctx.stroke();
      lctx.beginPath();
      lctx.moveTo(590, 332);
      lctx.lineTo(545, 395);
      lctx.lineTo(635, 340);
      lctx.closePath();
      lctx.fill();
      lctx.stroke();
      lctx.restore();
      compositeLayers();
      return;
    }

    if (action === 'stamp:badge') {
      lctx.save();
      lctx.strokeStyle = brushColor;
      lctx.lineWidth = 6;
      lctx.beginPath();
      lctx.roundRect(440, 220, 400, 360, 36);
      lctx.stroke();
      lctx.restore();
      compositeLayers();
      return;
    }

    if (action === 'stamp:wood' || action === 'stamp:marble' || action === 'stamp:plaid') {
      lctx.save();
      if (action === 'stamp:wood') {
        lctx.fillStyle = '#92400e';
        lctx.fillRect(340, 200, 600, 400);
        lctx.strokeStyle = 'rgba(69, 26, 3, 0.45)';
        lctx.lineWidth = 4;
        for (let y = 215; y < 600; y += 22) {
          lctx.beginPath();
          lctx.moveTo(340, y);
          lctx.bezierCurveTo(520, y - 12, 740, y + 12, 940, y);
          lctx.stroke();
        }
      } else if (action === 'stamp:marble') {
        lctx.fillStyle = '#f1f5f9';
        lctx.fillRect(340, 200, 600, 400);
        lctx.strokeStyle = 'rgba(100, 116, 139, 0.4)';
        lctx.lineWidth = 2.5;
        for (let i = 0; i < 8; i++) {
          lctx.beginPath();
          lctx.moveTo(340, 220 + i * 45);
          lctx.quadraticCurveTo(640, 260 + i * 35, 940, 210 + i * 45);
          lctx.stroke();
        }
      } else {
        lctx.fillStyle = 'rgba(236, 72, 153, 0.22)';
        lctx.fillRect(380, 200, 520, 400);
        lctx.strokeStyle = 'rgba(190, 24, 93, 0.45)';
        lctx.lineWidth = 3;
        for (let x = 400; x < 900; x += 40) {
          lctx.beginPath();
          lctx.moveTo(x, 200);
          lctx.lineTo(x, 600);
          lctx.stroke();
        }
        for (let y = 220; y < 600; y += 40) {
          lctx.beginPath();
          lctx.moveTo(380, y);
          lctx.lineTo(900, y);
          lctx.stroke();
        }
      }
      lctx.restore();
      compositeLayers();
    }
  };

  const handleAddLayer = () => {
    const id = `layer-${Date.now()}`;
    const next: StudioLayer = {
      id,
      name: `Layer ${layers.length + 1}`,
      visible: true,
      opacity: 1,
      locked: false,
    };
    getOrCreateLayerCanvas(id);
    setLayers((prev) => [next, ...prev]);
    setActiveLayerId(id);
  };

  const handleDeleteLayer = (id: string) => {
    if (layers.length <= 1) return;
    const next = layers.filter((l) => l.id !== id);
    layerCanvasesRef.current.delete(id);
    setLayers(next);
    if (activeLayerId === id && next[0]) {
      setActiveLayerId(next[0].id);
    }
  };

  const handleApplyPaperScan = (lineArtCanvas: HTMLCanvasElement) => {
    const lc = getOrCreateLayerCanvas(activeLayerId);
    const lctx = lc.getContext('2d');
    if (!lctx) return;
    pushHistory(activeLayerId);
    const scale = Math.min(
      (CANVAS_W * 0.85) / lineArtCanvas.width,
      (CANVAS_H * 0.85) / lineArtCanvas.height
    );
    const dw = lineArtCanvas.width * scale;
    const dh = lineArtCanvas.height * scale;
    lctx.drawImage(lineArtCanvas, (CANVAS_W - dw) / 2, (CANVAS_H - dh) / 2, dw, dh);
    compositeLayers();
    setInputMethod('paper_scan');
    setAiFeedback('Sketsa kertas bersih dimasukkan ke layer');
  };

  const toolItems: { id: ToolType; label: string; icon: React.ReactNode }[] = [
    { id: 'brush', label: 'Kuas', icon: <Brush className="h-4 w-4" /> },
    { id: 'pen', label: 'Inking Pen', icon: <PenTool className="h-4 w-4" /> },
    { id: 'eraser', label: 'Penghapus', icon: <Eraser className="h-4 w-4" /> },
    { id: 'line', label: 'Garis', icon: <Minus className="h-4 w-4" /> },
    { id: 'rect', label: 'Kotak', icon: <Square className="h-4 w-4" /> },
    { id: 'circle', label: 'Lingkaran', icon: <Circle className="h-4 w-4" /> },
    { id: 'triangle', label: 'Segitiga', icon: <Triangle className="h-4 w-4" /> },
    { id: 'fill', label: 'Smart Fill', icon: <PaintBucket className="h-4 w-4" /> },
    { id: 'text', label: 'Teks', icon: <Type className="h-4 w-4" /> },
    { id: 'eyedropper', label: 'Pipet', icon: <Pipette className="h-4 w-4" /> },
    { id: 'pan', label: 'Geser', icon: <Hand className="h-4 w-4" /> },
  ];

  return (
    <div className="vektra-studio-root flex flex-col bg-slate-950 text-slate-100">
      <header className="flex items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/90 px-2.5 py-2 sm:px-3">
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
          <Link
            href="/"
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 sm:px-2.5"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Galeri</span>
          </Link>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            aria-label="Judul proyek"
            className="w-28 truncate rounded-lg border border-transparent bg-transparent px-1.5 py-1 text-xs font-semibold text-white hover:border-slate-700 focus:border-sky-500 focus:bg-slate-950 focus:outline-none sm:w-52 sm:px-2 sm:text-sm"
          />
          <span className="hidden rounded-md bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300 lg:inline-block">
            Input: {inputMethod}
          </span>
        </div>

        <div className="flex items-center gap-1 overflow-x-auto sm:gap-1.5">
          <button
            type="button"
            onClick={handleUndo}
            title="Undo"
            className="shrink-0 rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-200 hover:bg-slate-700"
          >
            <Undo2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            title="Redo"
            className="shrink-0 rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-200 hover:bg-slate-700"
          >
            <Redo2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </button>

          <button
            type="button"
            onClick={() => setHandTrackingActive((v) => !v)}
            title="On-Cam Hand Tracking"
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs font-medium transition sm:px-2.5 ${
              handTrackingActive
                ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                : 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
            }`}
          >
            <Camera className="h-3.5 w-3.5" />
            <span className="hidden md:inline">On-Cam</span>
          </button>

          <button
            type="button"
            onClick={() => setShowPaperScan(true)}
            title="Scan Sketsa Kertas"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 sm:px-2.5"
          >
            <ScanLine className="h-3.5 w-3.5 text-emerald-400" />
            <span className="hidden md:inline">Scan Kertas</span>
          </button>

          <button
            type="button"
            onClick={() => setShow3DModal(true)}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-violet-500/40 bg-violet-500/20 px-2 py-1.5 text-xs font-semibold text-violet-200 hover:bg-violet-500/30 sm:gap-1.5 sm:px-2.5"
          >
            <Box className="h-3.5 w-3.5" />
            <span>3D</span>
          </button>

          <button
            type="button"
            onClick={handleCloudSave}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 sm:gap-1.5 sm:px-2.5"
          >
            {saveState === 'saved' ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Cloud className="h-3.5 w-3.5 text-sky-400" />
            )}
            <span className="hidden sm:inline">
              {saveState === 'saving'
                ? 'Menyimpan...'
                : saveState === 'saved'
                ? 'Tersimpan'
                : saveState === 'local'
                ? 'Lokal'
                : 'Simpan'}
            </span>
          </button>

          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setShowExportMenu((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg bg-sky-500 px-2.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400 sm:gap-1.5 sm:px-3"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Ekspor</span>
            </button>

            {showExportMenu && (
              <div className="absolute right-0 z-50 mt-1.5 w-44 rounded-xl border border-slate-700 bg-slate-900 p-1.5 shadow-xl">
                {[
                  {
                    label: 'PNG (Transparan/HD)',
                    fn: () =>
                      displayCanvasRef.current &&
                      exportCanvasAsPNG(displayCanvasRef.current, title),
                  },
                  {
                    label: 'JPG (Kompresi)',
                    fn: () =>
                      displayCanvasRef.current &&
                      exportCanvasAsJPG(displayCanvasRef.current, title),
                  },
                  {
                    label: 'SVG (Vektor)',
                    fn: () =>
                      displayCanvasRef.current &&
                      exportCanvasAsSVG(displayCanvasRef.current, title),
                  },
                  {
                    label: 'PDF (Dokumen)',
                    fn: () =>
                      displayCanvasRef.current &&
                      exportCanvasAsPDF(displayCanvasRef.current, title),
                  },
                  {
                    label: '3D Model (.GLB)',
                    fn: () =>
                      displayCanvasRef.current &&
                      exportCanvasAs3D(
                        displayCanvasRef.current,
                        title,
                        'glb',
                        fieldDef.defaultMeshMode
                      ),
                  },
                  {
                    label: '3D Model (.OBJ)',
                    fn: () =>
                      displayCanvasRef.current &&
                      exportCanvasAs3D(
                        displayCanvasRef.current,
                        title,
                        'obj',
                        fieldDef.defaultMeshMode
                      ),
                  },
                ].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => {
                      opt.fn();
                      setShowExportMenu(false);
                    }}
                    className="block w-full rounded-lg px-3 py-1.5 text-left text-xs text-slate-200 hover:bg-slate-800"
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="hidden sm:block">
            <PwaInstallButton />
          </div>
        </div>
      </header>

      <nav
        aria-label="Pilih Bidang Kreatif"
        className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-800 bg-slate-900/60 px-3 py-1.5"
      >
        {FIELD_DEFINITIONS.map((field) => {
          const active = field.id === activeField;
          return (
            <button
              key={field.id}
              type="button"
              onClick={() => handleFieldSwitch(field.id)}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                active
                  ? 'bg-slate-800 text-white ring-1 ring-sky-400/60'
                  : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
              }`}
            >
              {field.label}
            </button>
          );
        })}
      </nav>

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <aside className="flex w-12 shrink-0 flex-col items-center gap-1 overflow-y-auto border-r border-slate-800 bg-slate-900/80 py-2 sm:w-52 sm:items-stretch sm:gap-1.5 sm:px-3 sm:py-3">
          <div className="hidden text-[11px] font-semibold uppercase tracking-wider text-slate-400 sm:block">
            Alat {fieldDef.shortLabel}
          </div>
          <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
            {toolItems.map((tool) => {
              const isRec = fieldDef.recommendedTools.includes(tool.id);
              const isSelected = activeTool === tool.id;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => setActiveTool(tool.id)}
                  title={tool.label}
                  className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs transition sm:justify-start ${
                    isSelected
                      ? 'bg-sky-500 text-slate-950 font-semibold'
                      : isRec
                      ? 'bg-slate-800/90 text-slate-100 hover:bg-slate-700'
                      : 'text-slate-400 hover:bg-slate-800/50'
                  }`}
                >
                  {tool.icon}
                  <span className="hidden truncate sm:inline">{tool.label}</span>
                </button>
              );
            })}
          </div>

          <div className="hidden space-y-2 border-t border-slate-800 pt-3 sm:block">
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span>Ukuran Kuas</span>
              <span>{brushSize}px</span>
            </div>
            <input
              type="range"
              min={1}
              max={48}
              value={brushSize}
              onChange={(e) => setBrushSize(parseInt(e.target.value, 10))}
              className="w-full"
            />

            <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/60 px-2.5 py-2 text-xs">
              <span className="flex items-center gap-1.5 text-sky-300">
                <Wand2 className="h-3.5 w-3.5" />
                <span>AI Perapi Garis</span>
              </span>
              <input
                type="checkbox"
                checked={aiCorrectionEnabled}
                onChange={(e) => setAiCorrectionEnabled(e.target.checked)}
              />
            </label>
          </div>

          <div className="hidden space-y-1.5 border-t border-slate-800 pt-3 sm:block">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Preset {fieldDef.shortLabel}
            </div>
            {fieldDef.quickPresets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleQuickAction(preset.action)}
                className="flex w-full items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950/60 px-2.5 py-1.5 text-left text-xs text-slate-200 hover:border-sky-500/50 hover:bg-slate-800"
              >
                <Sparkles className="h-3 w-3 shrink-0 text-amber-400" />
                <span className="truncate">{preset.label}</span>
              </button>
            ))}
          </div>
        </aside>

        <main className="relative flex flex-1 items-center justify-center overflow-hidden bg-[#070a12]">
          <div
            className="relative shadow-2xl"
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: 'center center',
            }}
          >
            <canvas
              ref={displayCanvasRef}
              width={CANVAS_W}
              height={CANVAS_H}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="vektra-draw-canvas max-h-[76dvh] max-w-[82vw] rounded-lg border border-slate-700/80 bg-white shadow-2xl"
            />
            <canvas
              ref={guideCanvasRef}
              width={CANVAS_W}
              height={CANVAS_H}
              className="pointer-events-none absolute inset-0 h-full w-full rounded-lg"
            />
          </div>

          <div className="absolute bottom-3 left-3 hidden items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/90 px-3 py-1.5 text-[11px] text-slate-300 backdrop-blur sm:flex">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            <span>{aiFeedback}</span>
          </div>

          <div className="absolute bottom-3 right-3 flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900/90 p-1 text-xs">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.4, z - 0.15))}
              className="rounded px-2 py-1 hover:bg-slate-800"
            >
              -
            </button>
            <span className="min-w-12 text-center text-[11px]">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.5, z + 0.15))}
              className="rounded px-2 py-1 hover:bg-slate-800"
            >
              +
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              className="rounded px-2 py-1 text-[11px] text-sky-300 hover:bg-slate-800"
            >
              Reset
            </button>
          </div>
        </main>

        <aside className="hidden w-64 shrink-0 flex-col gap-4 overflow-y-auto border-l border-slate-800 bg-slate-900/80 p-3 lg:flex">
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-200">
                Warna &amp; Palet AI
              </span>
              <input
                type="color"
                value={brushColor}
                onChange={(e) => setBrushColor(e.target.value)}
                aria-label="Pilih warna utama"
                className="h-6 w-8 cursor-pointer rounded border border-slate-700 bg-transparent"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {fieldDef.palette.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setBrushColor(hex)}
                  style={{ backgroundColor: hex }}
                  aria-label={`Pilih warna ${hex}`}
                  className={`h-6 w-6 rounded-md border ${
                    brushColor === hex
                      ? 'border-white ring-2 ring-sky-400'
                      : 'border-slate-700'
                  }`}
                />
              ))}
            </div>

            <div className="space-y-1.5 rounded-lg border border-slate-800 bg-slate-950/60 p-2">
              <div className="flex items-center justify-between text-[11px] text-slate-300">
                <span>Harmoni AI</span>
                <select
                  value={harmonyScheme}
                  onChange={(e) => setHarmonyScheme(e.target.value as HarmonyScheme)}
                  className="rounded bg-slate-900 px-1.5 py-0.5 text-[11px]"
                >
                  <option value="triadic">Triadic</option>
                  <option value="complementary">Complementary</option>
                  <option value="analogous">Analogous</option>
                  <option value="split_complementary">Split</option>
                  <option value="monochromatic">Mono</option>
                </select>
              </div>
              <div className="grid grid-cols-5 gap-1">
                {harmonyColors.map((hex, i) => (
                  <button
                    key={`${hex}-${i}`}
                    type="button"
                    onClick={() => setBrushColor(hex)}
                    style={{ backgroundColor: hex }}
                    title={hex}
                    className="h-6 rounded border border-slate-700"
                  />
                ))}
              </div>
            </div>
          </section>

          <section className="space-y-2 border-t border-slate-800 pt-3">
            <label className="block text-xs font-semibold text-slate-200">
              Panduan Grid Kanvas
            </label>
            <select
              value={overlayMode}
              onChange={(e) => setOverlayMode(e.target.value as GridOverlayMode)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200"
            >
              <option value="none">Tanpa Grid</option>
              <option value="rule_thirds">Rule of Thirds (Grafis)</option>
              <option value="comic_4panel">4 Panel Komik</option>
              <option value="comic_6panel">6 Panel Komik</option>
              <option value="perspective_1pt">Perspektif 1 Titik Hilang</option>
              <option value="perspective_2pt">Perspektif 2 Titik Hilang</option>
              <option value="perspective_3pt">Perspektif 3 Titik Hilang</option>
              <option value="interior_plan">Denah Interior</option>
              <option value="pixel_32">Pixel / Sprite Grid</option>
              <option value="fashion_croquis">Fashion Croquis</option>
            </select>
          </section>

          <section className="flex flex-1 flex-col space-y-2 border-t border-slate-800 pt-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                <Layers className="h-3.5 w-3.5 text-sky-400" />
                <span>Manajemen Layer</span>
              </span>
              <button
                type="button"
                onClick={handleAddLayer}
                aria-label="Tambah Layer"
                className="rounded-md bg-slate-800 p-1 text-slate-200 hover:bg-slate-700"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="space-y-1.5">
              {layers.map((layer) => {
                const isCurrent = layer.id === activeLayerId;
                return (
                  <div
                    key={layer.id}
                    onClick={() => setActiveLayerId(layer.id)}
                    className={`cursor-pointer rounded-lg border p-2 text-xs transition ${
                      isCurrent
                        ? 'border-sky-500/70 bg-sky-500/10'
                        : 'border-slate-800 bg-slate-950/50 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-medium text-slate-100">
                        {layer.name}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setLayers((prev) =>
                              prev.map((l) =>
                                l.id === layer.id ? { ...l, visible: !l.visible } : l
                              )
                            );
                          }}
                          className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                        >
                          {layer.visible ? (
                            <Eye className="h-3.5 w-3.5" />
                          ) : (
                            <EyeOff className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteLayer(layer.id);
                          }}
                          className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </aside>
      </div>

      <ThreeViewerModal
        open={show3DModal}
        onClose={() => setShow3DModal(false)}
        sourceCanvas={displayCanvasRef.current}
        defaultMode={fieldDef.defaultMeshMode}
        projectTitle={title}
      />

      <PaperScanModal
        open={showPaperScan}
        onClose={() => setShowPaperScan(false)}
        onApplyToCanvas={handleApplyPaperScan}
      />

      <HandTrackingPanel
        active={handTrackingActive}
        onClose={() => setHandTrackingActive(false)}
        onFrame={handleHandFrame}
      />
    </div>
  );
}
