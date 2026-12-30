'use client';

import { useEffect, useRef, useState } from 'react';
import { Camera, Image as ImageIcon, ScanLine, X } from 'lucide-react';
import { scanPaperSketchToLineArt } from '@/ai/paperScanner';

interface PaperScanModalProps {
  open: boolean;
  onClose: () => void;
  onApplyToCanvas: (lineArtCanvas: HTMLCanvasElement) => void;
}

export function PaperScanModal({
  open,
  onClose,
  onApplyToCanvas,
}: PaperScanModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const [sourceImage, setSourceImage] = useState<HTMLImageElement | null>(null);
  const [contrast, setContrast] = useState(1.45);
  const [thresholdBias, setThresholdBias] = useState(0.12);
  const [inkColorHex, setInkColorHex] = useState('#111827');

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
    if (!sourceImage || !previewCanvasRef.current) return;
    const canvas = previewCanvasRef.current;
    const maxW = 760;
    const scale = Math.min(1, maxW / sourceImage.width);
    canvas.width = Math.max(1, Math.round(sourceImage.width * scale));
    canvas.height = Math.max(1, Math.round(sourceImage.height * scale));

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(sourceImage, 0, 0, canvas.width, canvas.height);
    const raw = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const cleaned = scanPaperSketchToLineArt(raw, {
      contrast,
      thresholdBias,
      despeckle: true,
      inkColorHex,
    });
    ctx.putImageData(cleaned, 0, 0);
  }, [sourceImage, contrast, thresholdBias, inkColorHex]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      setSourceImage(img);
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const handleInsert = () => {
    if (!previewCanvasRef.current || !sourceImage) return;
    onApplyToCanvas(previewCanvasRef.current);
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="paper-scan-title"
      onClose={onClose}
      className="m-auto w-[min(94vw,760px)] rounded-2xl border border-slate-700/80 bg-slate-950 p-0 text-slate-100 shadow-2xl backdrop:bg-black/75"
    >
      <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <ScanLine className="h-5 w-5 text-emerald-400" />
          <h1 id="paper-scan-title" className="text-sm font-semibold">
            Scan Sketsa Kertas ke Line Art Transparan (AI Lokal)
          </h1>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup pemindai kertas"
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="space-y-4 p-5">
        <div className="grid grid-cols-2 gap-3">
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-700 bg-slate-900/70 px-3 py-3.5 text-xs font-semibold text-slate-200 hover:border-emerald-400">
            <ImageIcon className="h-4 w-4 text-emerald-400" />
            <span>Pilih dari Galeri HP</span>
            <input
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-700 bg-slate-900/70 px-3 py-3.5 text-xs font-semibold text-slate-200 hover:border-sky-400">
            <Camera className="h-4 w-4 text-sky-400" />
            <span>Ambil Foto Kamera</span>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <div className="mb-1 flex justify-between text-xs text-slate-300">
              <span>Kontras</span>
              <span>{contrast.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0.9}
              max={2.4}
              step={0.05}
              value={contrast}
              onChange={(e) => setContrast(parseFloat(e.target.value))}
              className="w-full"
            />
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs text-slate-300">
              <span>Ambang Garis</span>
              <span>{thresholdBias.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0.03}
              max={0.3}
              step={0.01}
              value={thresholdBias}
              onChange={(e) => setThresholdBias(parseFloat(e.target.value))}
              className="w-full"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-300">
              Warna Tinta Output
            </label>
            <input
              type="color"
              value={inkColorHex}
              onChange={(e) => setInkColorHex(e.target.value)}
              className="h-8 w-full cursor-pointer rounded border border-slate-700 bg-slate-900"
            />
          </div>
        </div>

        <div className="flex min-h-[240px] items-center justify-center overflow-hidden rounded-xl border border-slate-800 bg-[linear-gradient(45deg,#1e293b_25%,transparent_25%),linear-gradient(-45deg,#1e293b_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#1e293b_75%),linear-gradient(-45deg,transparent_75%,#1e293b_75%)] bg-[length:20px_20px] bg-[position:0_0,0_10px,10px_-10px,-10px_0] p-2">
          {sourceImage ? (
            <canvas
              ref={previewCanvasRef}
              className="max-h-[300px] max-w-full rounded object-contain"
            />
          ) : (
            <p className="text-xs text-slate-400">
              Pratinjau line art bersih tanpa latar kertas akan muncul di sini.
            </p>
          )}
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 px-4 py-2 text-xs text-slate-300 hover:bg-slate-800"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={!sourceImage}
            onClick={handleInsert}
            className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-40"
          >
            Masukkan ke Kanvas
          </button>
        </div>
      </div>
    </dialog>
  );
}
