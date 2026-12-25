import { jsPDF } from 'jspdf';
import {
  buildProcedural3DFromImageData,
  exportGroupToGLB,
  exportGroupToOBJ,
} from '@/ai/meshBuilder3D';
import type { MeshBuildMode } from '@/types/studio';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportCanvasAsPNG(canvas: HTMLCanvasElement, title: string) {
  canvas.toBlob((blob) => {
    if (blob) triggerDownload(blob, `${title}.png`);
  }, 'image/png');
}

export function exportCanvasAsJPG(canvas: HTMLCanvasElement, title: string) {
  const temp = document.createElement('canvas');
  temp.width = canvas.width;
  temp.height = canvas.height;
  const ctx = temp.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = '#0b0f19';
  ctx.fillRect(0, 0, temp.width, temp.height);
  ctx.drawImage(canvas, 0, 0);
  temp.toBlob(
    (blob) => {
      if (blob) triggerDownload(blob, `${title}.jpg`);
    },
    'image/jpeg',
    0.92
  );
}

export function exportCanvasAsSVG(canvas: HTMLCanvasElement, title: string) {
  const dataUrl = canvas.toDataURL('image/png');
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${canvas.width}" height="${canvas.height}" viewBox="0 0 ${canvas.width} ${canvas.height}">`,
    `<image href="${dataUrl}" width="${canvas.width}" height="${canvas.height}" />`,
    `</svg>`,
  ].join('');
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  triggerDownload(blob, `${title}.svg`);
}

export function exportCanvasAsPDF(canvas: HTMLCanvasElement, title: string) {
  const orientation = canvas.width >= canvas.height ? 'landscape' : 'portrait';
  const pdf = new jsPDF({
    orientation,
    unit: 'px',
    format: [canvas.width, canvas.height],
  });
  const dataUrl = canvas.toDataURL('image/png');
  pdf.addImage(dataUrl, 'PNG', 0, 0, canvas.width, canvas.height);
  pdf.save(`${title}.pdf`);
}

export async function exportCanvasAs3D(
  canvas: HTMLCanvasElement,
  title: string,
  format: 'glb' | 'obj',
  mode: MeshBuildMode
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const group = buildProcedural3DFromImageData(imgData, {
    mode,
    resolution: 44,
    depthScale: 1.2,
  });

  if (format === 'glb') {
    const blob = await exportGroupToGLB(group);
    triggerDownload(blob, `${title}.glb`);
  } else {
    const blob = exportGroupToOBJ(group);
    triggerDownload(blob, `${title}.obj`);
  }
}
