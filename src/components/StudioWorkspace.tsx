'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Box,
  Brush,
  Camera,
  ChevronLeft,
  Circle,
  Download,
  Eraser,
  Eye,
  EyeOff,
  Hand,
  Layers,
  Minus,
  MoreHorizontal,
  PaintBucket,
  Plus,
  Redo2,
  Save,
  ScanLine,
  Shapes,
  Sparkles,
  Square,
  Trash2,
  Triangle,
  Type,
  Undo2,
  Wand2,
  X,
} from 'lucide-react';
import { correctStroke } from '@/ai/lineCorrection';
import { paintPromptToCanvas } from '@/ai/promptPainter';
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
  ScenePayload,
  StrokePoint,
  StudioLayer,
  ToolType,
} from '@/types/studio';
import { HandTrackingPanel, type HandTrackingFrame } from './HandTrackingModal';
import { MiniBlenderStudio } from './MiniBlenderStudio';
import { PaperScanModal } from './PaperScanModal';

interface StudioWorkspaceProps {
  initialProjectId?: string;
  initialField?: CreativeField;
  initialTitle?: string;
  initialOpenScan?: boolean;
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
  ctx.strokeStyle = 'rgba(59, 130, 246, 0.25)';
  ctx.lineWidth = 1.4;

  if (mode === 'rule_thirds') {
    ctx.setLineDash([7, 7]);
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
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.5)';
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
    ctx.strokeStyle = 'rgba(249, 115, 22, 0.25)';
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
    ctx.strokeStyle = 'rgba(6, 182, 212, 0.25)';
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
  initialOpenScan = false,
}: StudioWorkspaceProps) {
  const [projectId] = useState<string>(
    () => initialProjectId || crypto.randomUUID()
  );
  const [title, setTitle] = useState(initialTitle);
  const [activeField, setActiveField] = useState<CreativeField>(initialField);
  const [activeTool, setActiveTool] = useState<ToolType>('brush');
  const [overlayMode, setOverlayMode] = useState<GridOverlayMode>(
    FIELD_MAP[initialField].defaultOverlay
  );

  const [brushColor, setBrushColor] = useState('#38BDF8');
  const [brushSize, setBrushSize] = useState(8);
  const [aiCorrectionEnabled, setAiCorrectionEnabled] = useState(true);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [harmonyScheme] = useState<HarmonyScheme>('triadic');

  const [layers, setLayers] = useState<StudioLayer[]>([
    { id: 'layer-1', name: 'Layer 1', visible: true, opacity: 1, locked: false },
  ]);
  const [activeLayerId, setActiveLayerId] = useState('layer-1');

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });

  const [activeSheet, setActiveSheet] = useState<
    'none' | 'shapes' | 'menu' | 'export' | 'layers' | 'fields' | 'color' | 'prompt'
  >('none');
  const [promptInput, setPromptInput] = useState('');
  const [show3DModal, setShow3DModal] = useState(false);
  const [showPaperScan, setShowPaperScan] = useState(initialOpenScan);
  const [handTrackingActive, setHandTrackingActive] = useState(false);

  const [textDraft, setTextDraft] = useState<{
    x: number;
    y: number;
    value: string;
    fontSize: number;
  } | null>(null);

  const [placedImage, setPlacedImage] = useState<{
    dataUrl: string;
    w: number;
    h: number;
    scale: number;
    offsetX: number;
    offsetY: number;
  } | null>(null);

  const imageGestureRef = useRef<{
    pointers: Map<number, { x: number; y: number }>;
    mode: 'drag' | 'corner' | 'pinch';
    startX: number;
    startY: number;
    startOffsetX: number;
    startOffsetY: number;
    startScale: number;
    startPinchDist: number;
  }>({
    pointers: new Map(),
    mode: 'drag',
    startX: 0,
    startY: 0,
    startOffsetX: 0,
    startOffsetY: 0,
    startScale: 1,
    startPinchDist: 0,
  });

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

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((curr) => (curr === msg ? null : curr)), 2200);
  }, []);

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
    showToast('Undo');
  }, [getOrCreateLayerCanvas, compositeLayers, showToast]);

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
    showToast('Redo');
  }, [getOrCreateLayerCanvas, compositeLayers, showToast]);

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
      showToast('Tersimpan di perangkat');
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
    showToast(saved ? 'Tersimpan ke Cloud!' : 'Tersimpan di perangkat');
    setTimeout(() => setSaveState('idle'), 2200);
  }, [buildScenePayload, projectId, title, activeField, userId, showToast]);

  const handleFieldSwitch = (nextField: CreativeField) => {
    setActiveField(nextField);
    const def = FIELD_MAP[nextField];
    setOverlayMode(def.defaultOverlay);
    setActiveSheet('none');
    showToast(`Bidang: ${def.shortLabel}`);
  };

  const getCanvasPoint = (
    clientX: number,
    clientY: number,
    pressure: number
  ): StrokePoint => {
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

  const handleGeneratePromptImage = (e?: React.FormEvent, customText?: string) => {
    if (e) e.preventDefault();
    const text = (customText ?? promptInput).trim();
    if (!text) return;
    const lc = getOrCreateLayerCanvas(activeLayerId);
    const lctx = lc.getContext('2d');
    if (!lctx) return;
    pushHistory(activeLayerId);
    const msg = paintPromptToCanvas(lctx, CANVAS_W, CANVAS_H, text);
    compositeLayers();
    setActiveSheet('none');
    showToast(msg);
  };

  const commitTextDraft = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!textDraft || !textDraft.value.trim()) {
      setTextDraft(null);
      return;
    }
    const lc = getOrCreateLayerCanvas(activeLayerId);
    const lctx = lc.getContext('2d');
    if (!lctx) return;

    pushHistory(activeLayerId);
    lctx.save();
    lctx.fillStyle = brushColor;
    lctx.font = `800 ${textDraft.fontSize}px sans-serif`;
    lctx.textBaseline = 'middle';
    lctx.fillText(textDraft.value.trim(), textDraft.x, textDraft.y);
    lctx.restore();
    compositeLayers();
    setTextDraft(null);
    showToast('Teks ditambahkan');
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activeSheet !== 'none') {
      setActiveSheet('none');
    }

    e.currentTarget.setPointerCapture(e.pointerId);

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

    if (activeTool === 'text') {
      setTextDraft({
        x: pt.x,
        y: pt.y,
        value: '',
        fontSize: Math.max(28, brushSize * 4),
      });
      return;
    }

    if (activeTool === 'fill') {
      pushHistory(activeLayerId);
      const img = lctx.getImageData(0, 0, CANVAS_W, CANVAS_H);
      smartFloodFill(img, pt.x, pt.y, brushColor, 36, 2);
      lctx.putImageData(img, 0, 0);
      compositeLayers();
      showToast('Smart Fill diterapkan');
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
          showToast(`AI: ${result.detectedShape.toUpperCase()}`);
        }
      }
    }

    activeStrokeRef.current = [];
    shapeStartRef.current = null;
    preStrokeSnapshotRef.current = null;
  };

  const handleHandFrame = useCallback(
    (frame: HandTrackingFrame) => {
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
          setZoom((z) => Math.max(0.5, Math.min(2.2, z + frame.pinchScaleDelta)));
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

  const handleApplyPaperScan = (lineArtCanvas: HTMLCanvasElement) => {
    const baseScale = Math.min(
      (CANVAS_W * 0.75) / lineArtCanvas.width,
      (CANVAS_H * 0.75) / lineArtCanvas.height
    );
    setPlacedImage({
      dataUrl: lineArtCanvas.toDataURL('image/png'),
      w: lineArtCanvas.width * baseScale,
      h: lineArtCanvas.height * baseScale,
      scale: 1,
      offsetX: 0,
      offsetY: 0,
    });
    showToast('Atur ukuran & posisi gambar, lalu klik Tempel');
  };

  const commitPlacedImage = () => {
    if (!placedImage) return;
    const lc = getOrCreateLayerCanvas(activeLayerId);
    const lctx = lc.getContext('2d');
    if (!lctx) return;

    const img = new Image();
    img.onload = () => {
      pushHistory(activeLayerId);
      const dw = placedImage.w * placedImage.scale;
      const dh = placedImage.h * placedImage.scale;
      const dx = (CANVAS_W - dw) / 2 + placedImage.offsetX;
      const dy = (CANVAS_H - dh) / 2 + placedImage.offsetY;
      lctx.drawImage(img, dx, dy, dw, dh);
      compositeLayers();
      setPlacedImage(null);
      showToast('Gambar ditempel ke kanvas');
    };
    img.src = placedImage.dataUrl;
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

  const isShapeTool =
    activeTool === 'line' ||
    activeTool === 'rect' ||
    activeTool === 'circle' ||
    activeTool === 'triangle';

  return (
    <div className="vektra-studio-root flex flex-col bg-[#1D4ED8] text-[#141619]">
      <header className="flex items-center justify-between gap-2 px-3 pt-3 pb-2 sm:px-5">
        <div className="flex items-center gap-2.5">
          <Link
            href="/"
            aria-label="Kembali ke Beranda"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#141619] shadow-md transition hover:scale-105 active:scale-95"
          >
            <ChevronLeft className="h-5 w-5" />
          </Link>
          <button
            type="button"
            onClick={() =>
              setActiveSheet((s) => (s === 'fields' ? 'none' : 'fields'))
            }
            className="rounded-full px-2 py-1 text-left text-base font-black tracking-tight text-white transition hover:bg-white/15 sm:text-lg"
          >
            {fieldDef.shortLabel}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setActiveSheet((s) => (s === 'prompt' ? 'none' : 'prompt'))
            }
            aria-label="Prompt Gambar AI"
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#FDE047] px-3 text-xs font-extrabold text-[#141619] shadow-md transition hover:scale-105 active:scale-95"
          >
            <Sparkles className="h-4 w-4" />
            <span className="hidden sm:inline">AI Gambar</span>
          </button>
          <button
            type="button"
            onClick={handleUndo}
            aria-label="Undo"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#141619] shadow-md transition hover:scale-105 active:scale-95"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            aria-label="Redo"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#141619] shadow-md transition hover:scale-105 active:scale-95"
          >
            <Redo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() =>
              setActiveSheet((s) => (s === 'menu' ? 'none' : 'menu'))
            }
            aria-label="Menu Studio"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#141619] shadow-md transition hover:scale-105 active:scale-95"
          >
            <MoreHorizontal className="h-5 w-5" />
          </button>
        </div>
      </header>

      <main className="relative flex min-h-0 flex-1 items-center justify-center px-3 pb-24 sm:px-5">
        <div
          className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-[28px] bg-white shadow-xl"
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
            className="vektra-draw-canvas h-full w-full object-contain"
          />
          <canvas
            ref={guideCanvasRef}
            width={CANVAS_W}
            height={CANVAS_H}
            className="pointer-events-none absolute inset-0 h-full w-full object-contain"
          />
        </div>

        {toastMsg && (
          <div className="animate-pop-in pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 rounded-full bg-[#141619] px-4 py-1.5 text-xs font-bold text-white shadow-lg">
            {toastMsg}
          </div>
        )}

        {placedImage && (
          <>
            <div
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                const g = imageGestureRef.current;
                g.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
                if (g.pointers.size === 2) {
                  const pts = Array.from(g.pointers.values());
                  g.mode = 'pinch';
                  g.startPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
                  g.startScale = placedImage.scale;
                } else {
                  g.mode = 'drag';
                  g.startX = e.clientX;
                  g.startY = e.clientY;
                  g.startOffsetX = placedImage.offsetX;
                  g.startOffsetY = placedImage.offsetY;
                }
              }}
              onPointerMove={(e) => {
                const g = imageGestureRef.current;
                if (!g.pointers.has(e.pointerId)) return;
                g.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
                const rect = displayCanvasRef.current?.getBoundingClientRect();
                const ratioX = rect && rect.width > 0 ? CANVAS_W / rect.width : 2;
                const ratioY = rect && rect.height > 0 ? CANVAS_H / rect.height : 2;

                if (g.mode === 'pinch' && g.pointers.size === 2) {
                  const pts = Array.from(g.pointers.values());
                  const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
                  if (g.startPinchDist > 10) {
                    const nextScale = Math.max(
                      0.2,
                      Math.min(3.0, g.startScale * (dist / g.startPinchDist))
                    );
                    setPlacedImage((p) => (p ? { ...p, scale: nextScale } : null));
                  }
                } else if (g.mode === 'corner') {
                  const dx = e.clientX - g.startX;
                  const nextScale = Math.max(
                    0.2,
                    Math.min(3.0, g.startScale + dx / 140)
                  );
                  setPlacedImage((p) => (p ? { ...p, scale: nextScale } : null));
                } else if (g.mode === 'drag') {
                  const dx = (e.clientX - g.startX) * ratioX;
                  const dy = (e.clientY - g.startY) * ratioY;
                  setPlacedImage((p) =>
                    p
                      ? {
                          ...p,
                          offsetX: g.startOffsetX + dx,
                          offsetY: g.startOffsetY + dy,
                        }
                      : null
                  );
                }
              }}
              onPointerUp={(e) => {
                const g = imageGestureRef.current;
                g.pointers.delete(e.pointerId);
              }}
              onPointerCancel={(e) => {
                imageGestureRef.current.pointers.delete(e.pointerId);
              }}
              className="vektra-draw-canvas absolute inset-0 z-30 flex items-center justify-center"
            >
              <div
                style={{
                  width: `${(placedImage.w * placedImage.scale * 100) / CANVAS_W}%`,
                  transform: `translate(${
                    (placedImage.offsetX *
                      (displayCanvasRef.current?.clientWidth || 360)) /
                    CANVAS_W
                  }px, ${
                    (placedImage.offsetY *
                      (displayCanvasRef.current?.clientHeight || 240)) /
                    CANVAS_H
                  }px)`,
                }}
                className="relative cursor-move border-2 border-dashed border-[#1D4ED8] bg-white/10"
              >
                <img
                  src={placedImage.dataUrl}
                  alt="Atur gambar dengan tangan"
                  draggable={false}
                  className="pointer-events-none h-auto w-full select-none"
                />
                {['-top-2 -left-2', '-top-2 -right-2', '-bottom-2 -left-2', '-bottom-2 -right-2'].map(
                  (pos, idx) => (
                    <div
                      key={idx}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        e.currentTarget.parentElement?.parentElement?.setPointerCapture(
                          e.pointerId
                        );
                        const g = imageGestureRef.current;
                        g.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
                        g.mode = 'corner';
                        g.startX = e.clientX;
                        g.startScale = placedImage.scale;
                      }}
                      className={`absolute ${pos} h-5 w-5 rounded-full border-2 border-white bg-[#1D4ED8] shadow-md`}
                    />
                  )
                )}
              </div>
            </div>

            <div className="animate-sheet-up absolute bottom-24 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-full bg-white px-3 py-2 shadow-2xl">
              <span className="px-1.5 text-[11px] font-bold text-slate-600">
                Cubit / tarik sudut ({Math.round(placedImage.scale * 100)}%)
              </span>
              <button
                type="button"
                onClick={() => setPlacedImage(null)}
                className="rounded-full border border-slate-300 px-3 py-1 text-xs font-bold text-slate-600"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={commitPlacedImage}
                className="rounded-full bg-[#1D4ED8] px-4 py-1 text-xs font-extrabold text-white"
              >
                Tempel
              </button>
            </div>
          </>
        )}

        {textDraft && (
          <form
            onSubmit={commitTextDraft}
            className="vektra-card-lg animate-sheet-up absolute top-1/2 left-1/2 z-40 w-[min(90vw,340px)] -translate-x-1/2 -translate-y-1/2 rounded-3xl bg-white p-4"
          >
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-sm font-black text-[#141619]">
                Tulis Teks di Kanvas
              </span>
              <button
                type="button"
                onClick={() => setTextDraft(null)}
                aria-label="Batal teks"
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-[#141619]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              type="text"
              autoFocus
              placeholder="Ketik teks di sini..."
              value={textDraft.value}
              onChange={(e) =>
                setTextDraft((d) => (d ? { ...d, value: e.target.value } : null))
              }
              className="w-full rounded-xl border-2 border-[#141619] bg-[#FAF7F0] px-3 py-2.5 text-sm font-bold text-[#141619] focus:outline-none"
            />
            <div className="mt-3 flex items-center justify-between gap-3">
              <label className="flex flex-1 items-center gap-2 text-xs font-bold text-slate-600">
                <span>Ukuran</span>
                <input
                  type="range"
                  min={20}
                  max={120}
                  value={textDraft.fontSize}
                  onChange={(e) =>
                    setTextDraft((d) =>
                      d ? { ...d, fontSize: parseInt(e.target.value, 10) } : null
                    )
                  }
                  className="w-full"
                />
              </label>
              <button
                type="submit"
                className="vektra-card rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-extrabold text-white"
              >
                Tempel
              </button>
            </div>
          </form>
        )}

        {activeSheet === 'shapes' && (
          <div className="animate-sheet-up absolute right-3 bottom-24 left-3 z-30 mx-auto max-w-md rounded-[28px] bg-white p-4 shadow-2xl">
            <h2 className="mb-3 text-sm font-black text-[#141619]">Bentuk</h2>
            <div className="grid grid-cols-4 gap-2.5">
              {[
                {
                  id: 'line' as const,
                  label: 'Garis',
                  bg: '#93C5FD',
                  icon: <Minus className="h-5 w-5 -rotate-45" />,
                },
                {
                  id: 'rect' as const,
                  label: 'Kotak',
                  bg: '#FDE047',
                  icon: <Square className="h-5 w-5" />,
                },
                {
                  id: 'circle' as const,
                  label: 'Bulat',
                  bg: '#F9A8D4',
                  icon: <Circle className="h-5 w-5" />,
                },
                {
                  id: 'triangle' as const,
                  label: 'Segitiga',
                  bg: '#86EFAC',
                  icon: <Triangle className="h-5 w-5" />,
                },
              ].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setActiveTool(s.id);
                    setActiveSheet('none');
                  }}
                  style={{ backgroundColor: s.bg }}
                  className={`vektra-card flex flex-col items-center justify-center gap-1.5 rounded-2xl py-3.5 text-xs font-extrabold text-[#141619] ${
                    activeTool === s.id ? 'ring-2 ring-[#1D4ED8] ring-offset-2' : ''
                  }`}
                >
                  {s.icon}
                  <span>{s.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {activeSheet === 'menu' && (
          <div className="animate-sheet-up absolute right-3 bottom-24 left-3 z-30 mx-auto max-w-md rounded-[28px] bg-white p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-black text-[#141619]">Menu</h2>
              <button
                type="button"
                onClick={() => setActiveSheet('none')}
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  handleCloudSave();
                  setActiveSheet('none');
                }}
                style={{ backgroundColor: '#93C5FD' }}
                className="vektra-card flex flex-col items-center gap-1.5 rounded-2xl py-3.5 text-xs font-extrabold text-[#141619]"
              >
                <Save className="h-5 w-5" />
                <span>{saveState === 'saving' ? 'Menyimpan' : 'Simpan'}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveSheet('export')}
                style={{ backgroundColor: '#FDE047' }}
                className="vektra-card flex flex-col items-center gap-1.5 rounded-2xl py-3.5 text-xs font-extrabold text-[#141619]"
              >
                <Download className="h-5 w-5" />
                <span>Ekspor</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveSheet('none');
                  setShow3DModal(true);
                }}
                style={{ backgroundColor: '#C4B5FD' }}
                className="vektra-card flex flex-col items-center gap-1.5 rounded-2xl py-3.5 text-xs font-extrabold text-[#141619]"
              >
                <Box className="h-5 w-5" />
                <span>Lihat 3D</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveSheet('none');
                  setShowPaperScan(true);
                }}
                style={{ backgroundColor: '#86EFAC' }}
                className="vektra-card flex flex-col items-center gap-1.5 rounded-2xl py-3.5 text-xs font-extrabold text-[#141619]"
              >
                <ScanLine className="h-5 w-5" />
                <span>Scan kertas</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveSheet('none');
                  setHandTrackingActive((v) => !v);
                }}
                style={{ backgroundColor: '#FDBA74' }}
                className="vektra-card flex flex-col items-center gap-1.5 rounded-2xl py-3.5 text-xs font-extrabold text-[#141619]"
              >
                <Camera className="h-5 w-5" />
                <span>Kamera</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveSheet('layers')}
                style={{ backgroundColor: '#F9A8D4' }}
                className="vektra-card flex flex-col items-center gap-1.5 rounded-2xl py-3.5 text-xs font-extrabold text-[#141619]"
              >
                <Layers className="h-5 w-5" />
                <span>Layer</span>
              </button>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => {
                  setActiveTool('fill');
                  setActiveSheet('none');
                  showToast('Mode Smart Fill');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-[#141619]"
              >
                <PaintBucket className="h-3.5 w-3.5 text-[#1D4ED8]" />
                <span>Smart Fill</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTool('pan');
                  setActiveSheet('none');
                  showToast('Mode Geser Kanvas');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-[#141619]"
              >
                <Hand className="h-3.5 w-3.5 text-[#1D4ED8]" />
                <span>Geser</span>
              </button>

              <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-[#141619]">
                <Wand2 className="h-3.5 w-3.5 text-violet-600" />
                <span>AI Garis</span>
                <input
                  type="checkbox"
                  checked={aiCorrectionEnabled}
                  onChange={(e) => setAiCorrectionEnabled(e.target.checked)}
                />
              </label>

              <button
                type="button"
                onClick={() => {
                  const lc = getOrCreateLayerCanvas(activeLayerId);
                  const lctx = lc.getContext('2d');
                  if (!lctx) return;
                  pushHistory(activeLayerId);
                  const img = lctx.getImageData(0, 0, CANVAS_W, CANVAS_H);
                  applyAutoShading(img, 45, 0.35);
                  lctx.putImageData(img, 0, 0);
                  compositeLayers();
                  setActiveSheet('none');
                  showToast('Auto-Shading AI diterapkan');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-[#141619]"
              >
                <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                <span>Auto-Shade</span>
              </button>

              <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-bold text-[#141619]">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.5, z - 0.15))}
                  className="px-1.5"
                >
                  -
                </button>
                <span>{Math.round(zoom * 100)}%</span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(2.4, z + 0.15))}
                  className="px-1.5"
                >
                  +
                </button>
              </div>
            </div>
          </div>
        )}

        {activeSheet === 'export' && (
          <div className="animate-sheet-up absolute right-3 bottom-24 left-3 z-30 mx-auto max-w-md rounded-[28px] bg-white p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-black text-[#141619]">Ekspor Karya</h2>
              <button
                type="button"
                onClick={() => setActiveSheet('menu')}
                className="text-xs font-bold text-[#1D4ED8]"
              >
                Kembali
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[
                {
                  label: 'PNG',
                  fn: () =>
                    displayCanvasRef.current &&
                    exportCanvasAsPNG(displayCanvasRef.current, title),
                },
                {
                  label: 'JPG',
                  fn: () =>
                    displayCanvasRef.current &&
                    exportCanvasAsJPG(displayCanvasRef.current, title),
                },
                {
                  label: 'SVG',
                  fn: () =>
                    displayCanvasRef.current &&
                    exportCanvasAsSVG(displayCanvasRef.current, title),
                },
                {
                  label: 'PDF',
                  fn: () =>
                    displayCanvasRef.current &&
                    exportCanvasAsPDF(displayCanvasRef.current, title),
                },
                {
                  label: '3D .GLB',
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
                  label: '3D .OBJ',
                  fn: () =>
                    displayCanvasRef.current &&
                    exportCanvasAs3D(
                      displayCanvasRef.current,
                      title,
                      'obj',
                      fieldDef.defaultMeshMode
                    ),
                },
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => {
                    item.fn();
                    setActiveSheet('none');
                  }}
                  className="vektra-card rounded-2xl bg-[#FAF7F0] py-3 text-xs font-extrabold text-[#141619]"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {activeSheet === 'layers' && (
          <div className="animate-sheet-up absolute right-3 bottom-24 left-3 z-30 mx-auto max-w-md rounded-[28px] bg-white p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-black text-[#141619]">
                Manajemen Layer
              </h2>
              <button
                type="button"
                onClick={handleAddLayer}
                className="inline-flex items-center gap-1 rounded-full bg-[#1D4ED8] px-3 py-1 text-xs font-bold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tambah</span>
              </button>
            </div>
            <div className="max-h-48 space-y-2 overflow-y-auto">
              {layers.map((layer) => (
                <div
                  key={layer.id}
                  onClick={() => setActiveLayerId(layer.id)}
                  className={`flex cursor-pointer items-center justify-between rounded-2xl border-2 px-3 py-2 text-xs font-bold ${
                    layer.id === activeLayerId
                      ? 'border-[#1D4ED8] bg-blue-50'
                      : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <span>{layer.name}</span>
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
                      className="rounded p-1 hover:bg-white"
                    >
                      {layer.visible ? (
                        <Eye className="h-4 w-4" />
                      ) : (
                        <EyeOff className="h-4 w-4 text-slate-400" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteLayer(layer.id);
                      }}
                      className="rounded p-1 text-rose-500 hover:bg-white"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeSheet === 'fields' && (
          <div className="animate-sheet-up absolute top-2 right-3 left-3 z-30 mx-auto max-w-md rounded-[28px] bg-white p-4 shadow-2xl">
            <div className="mb-2.5 flex items-center justify-between">
              <h2 className="text-sm font-black text-[#141619]">
                Ganti Bidang (Kanvas Tetap Aman)
              </h2>
              <button
                type="button"
                onClick={() => setActiveSheet('none')}
                className="rounded-full p-1 text-slate-400"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {FIELD_DEFINITIONS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => handleFieldSwitch(f.id)}
                  className={`rounded-full border-2 px-3 py-1.5 text-xs font-extrabold transition ${
                    f.id === activeField
                      ? 'border-[#141619] bg-[#FDE047] text-[#141619]'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-[#141619]'
                  }`}
                >
                  {f.shortLabel}
                </button>
              ))}
            </div>
            <div className="mt-3 border-t border-slate-100 pt-2.5">
              <label className="mb-1 block text-xs font-bold text-slate-600">
                Panduan Grid
              </label>
              <select
                value={overlayMode}
                onChange={(e) => setOverlayMode(e.target.value as GridOverlayMode)}
                className="w-full rounded-xl border-2 border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-[#141619]"
              >
                <option value="none">Tanpa Grid</option>
                <option value="rule_thirds">Rule of Thirds (Grafis)</option>
                <option value="comic_4panel">4 Panel Komik</option>
                <option value="comic_6panel">6 Panel Komik</option>
                <option value="perspective_1pt">Perspektif 1 Titik</option>
                <option value="perspective_2pt">Perspektif 2 Titik</option>
                <option value="perspective_3pt">Perspektif 3 Titik</option>
                <option value="interior_plan">Denah Interior</option>
                <option value="pixel_32">Pixel / Sprite Grid</option>
                <option value="fashion_croquis">Fashion Croquis</option>
              </select>
            </div>
          </div>
        )}

        {activeSheet === 'color' && (
          <div className="animate-sheet-up absolute right-3 bottom-24 left-3 z-30 mx-auto max-w-md rounded-[28px] bg-white p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-black text-[#141619]">
                Warna &amp; Ukuran Kuas
              </h2>
              <input
                type="color"
                value={brushColor}
                onChange={(e) => setBrushColor(e.target.value)}
                aria-label="Pilih warna"
                className="h-8 w-12 cursor-pointer rounded-lg border-2 border-[#141619]"
              />
            </div>
            <div className="mb-3 flex flex-wrap gap-2">
              {[...fieldDef.palette, ...harmonyColors].slice(0, 10).map((hex, i) => (
                <button
                  key={`${hex}-${i}`}
                  type="button"
                  onClick={() => setBrushColor(hex)}
                  style={{ backgroundColor: hex }}
                  className={`h-8 w-8 rounded-full border-2 ${
                    brushColor.toLowerCase() === hex.toLowerCase()
                      ? 'border-[#141619] ring-2 ring-[#1D4ED8]'
                      : 'border-slate-300'
                  }`}
                />
              ))}
            </div>
            <div className="flex items-center gap-3 text-xs font-bold text-[#141619]">
              <span>Ukuran</span>
              <input
                type="range"
                min={1}
                max={48}
                value={brushSize}
                onChange={(e) => setBrushSize(parseInt(e.target.value, 10))}
                className="flex-1"
              />
              <span>{brushSize}px</span>
            </div>
          </div>
        )}

        {activeSheet === 'prompt' && (
          <form
            onSubmit={handleGeneratePromptImage}
            className="animate-sheet-up absolute right-3 bottom-24 left-3 z-30 mx-auto max-w-md rounded-[28px] bg-white p-4 shadow-2xl"
          >
            <div className="mb-2.5 flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-sm font-black text-[#141619]">
                <Sparkles className="h-4 w-4 text-amber-500" />
                <span>Prompt Gambar AI</span>
              </div>
              <button
                type="button"
                onClick={() => setActiveSheet('none')}
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <input
              type="text"
              autoFocus
              placeholder="Misal: Pemandangan gunung senja dan rumah"
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              className="w-full rounded-xl border-2 border-[#141619] bg-[#FAF7F0] px-3 py-2.5 text-sm font-semibold text-[#141619] focus:outline-none"
            />

            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {[
                'Gunung senja dengan rumah',
                'Robot lucu biru',
                'Roket luar angkasa',
                'Bunga taman',
                'Gaun fashion pink',
              ].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setPromptInput(preset);
                    handleGeneratePromptImage(undefined, preset);
                  }}
                  className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-[#141619] hover:border-[#1D4ED8]"
                >
                  {preset}
                </button>
              ))}
            </div>

            <button
              type="submit"
              className="vektra-card mt-3 w-full rounded-2xl bg-[#1D4ED8] py-2.5 text-xs font-extrabold text-white"
            >
              Buat Gambar di Kanvas
            </button>
          </form>
        )}
      </main>

      <div className="fixed right-0 bottom-4 left-0 z-30 flex justify-center px-3">
        <div className="flex w-full max-w-md items-center justify-between gap-1 rounded-full bg-[#FDE047] p-1.5 shadow-xl">
          <button
            type="button"
            onClick={() => {
              setActiveTool('brush');
              setActiveSheet('none');
            }}
            className={`flex flex-1 flex-col items-center justify-center gap-0.5 rounded-full py-2 text-[11px] font-extrabold transition ${
              activeTool === 'brush'
                ? 'bg-[#1D4ED8] text-white shadow'
                : 'text-[#141619] hover:bg-black/5'
            }`}
          >
            <Brush className="h-4 w-4" />
            <span>Kuas</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setActiveSheet((s) => (s === 'shapes' ? 'none' : 'shapes'))
            }
            className={`flex flex-1 flex-col items-center justify-center gap-0.5 rounded-full py-2 text-[11px] font-extrabold transition ${
              isShapeTool || activeSheet === 'shapes'
                ? 'bg-[#1D4ED8] text-white shadow'
                : 'text-[#141619] hover:bg-black/5'
            }`}
          >
            <Shapes className="h-4 w-4" />
            <span>Bentuk</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTool('text');
              setActiveSheet('none');
              showToast('Ketuk kanvas untuk menulis teks');
            }}
            className={`flex flex-1 flex-col items-center justify-center gap-0.5 rounded-full py-2 text-[11px] font-extrabold transition ${
              activeTool === 'text'
                ? 'bg-[#1D4ED8] text-white shadow'
                : 'text-[#141619] hover:bg-black/5'
            }`}
          >
            <Type className="h-4 w-4" />
            <span>Teks</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTool('eraser');
              setActiveSheet('none');
            }}
            className={`flex flex-1 flex-col items-center justify-center gap-0.5 rounded-full py-2 text-[11px] font-extrabold transition ${
              activeTool === 'eraser'
                ? 'bg-[#1D4ED8] text-white shadow'
                : 'text-[#141619] hover:bg-black/5'
            }`}
          >
            <Eraser className="h-4 w-4" />
            <span>Hapus</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setActiveSheet((s) => (s === 'color' ? 'none' : 'color'))
            }
            aria-label="Pilih warna dan ukuran kuas"
            style={{ backgroundColor: brushColor }}
            className="mr-0.5 h-11 w-11 shrink-0 rounded-full border-[3px] border-white shadow-md transition hover:scale-105"
          />
        </div>
      </div>

      <MiniBlenderStudio
        open={show3DModal}
        onClose={() => setShow3DModal(false)}
        sourceCanvas={displayCanvasRef.current}
        defaultMeshMode={fieldDef.defaultMeshMode}
        projectId={projectId}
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
