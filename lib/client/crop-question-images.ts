'use client';

import type { OptionKey, PendingImageCrop } from '@/types/examify';

export interface CroppedImagePayload {
  questionNumber: number;
  target: 'question' | OptionKey;
  blob: Blob;
}

const CROP_PADDING_RATIO = 0.015; // 1.5% margin so diagram labels aren't clipped
const PDF_RENDER_SCALE = 2.0; // High-DPI crisp diagram rendering

function canvasToOptimizedBlob(
  canvas: HTMLCanvasElement
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob(
      (webpBlob) => {
        if (webpBlob && webpBlob.type === 'image/webp') {
          resolve(webpBlob);
          return;
        }
        canvas.toBlob((pngBlob) => resolve(pngBlob), 'image/png');
      },
      'image/webp',
      0.86
    );
  });
}

async function cropFromSourceCanvas(
  source: HTMLCanvasElement,
  box2d: [number, number, number, number]
): Promise<Blob | null> {
  const [ymin, xmin, ymax, xmax] = box2d;
  const srcW = source.width;
  const srcH = source.height;

  const padX = Math.round(srcW * CROP_PADDING_RATIO);
  const padY = Math.round(srcH * CROP_PADDING_RATIO);

  const sx = Math.max(0, Math.floor((xmin / 1000) * srcW) - padX);
  const sy = Math.max(0, Math.floor((ymin / 1000) * srcH) - padY);
  const ex = Math.min(srcW, Math.ceil((xmax / 1000) * srcW) + padX);
  const ey = Math.min(srcH, Math.ceil((ymax / 1000) * srcH) + padY);

  const cropW = ex - sx;
  const cropH = ey - sy;
  if (cropW < 16 || cropH < 16) return null;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = cropW;
  outCanvas.height = cropH;
  const ctx = outCanvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, cropW, cropH);
  ctx.drawImage(source, sx, sy, cropW, cropH, 0, 0, cropW, cropH);

  return canvasToOptimizedBlob(outCanvas);
}

async function cropFromImageFile(
  file: File,
  crops: PendingImageCrop[]
): Promise<CroppedImagePayload[]> {
  const bitmap = await createImageBitmap(file);
  try {
    const srcCanvas = document.createElement('canvas');
    srcCanvas.width = bitmap.width;
    srcCanvas.height = bitmap.height;
    const ctx = srcCanvas.getContext('2d');
    if (!ctx) return [];
    ctx.drawImage(bitmap, 0, 0);

    const results: CroppedImagePayload[] = [];
    for (const crop of crops) {
      const blob = await cropFromSourceCanvas(srcCanvas, crop.box_2d);
      if (blob) {
        results.push({
          questionNumber: crop.questionNumber,
          target: crop.target,
          blob,
        });
      }
    }
    return results;
  } finally {
    bitmap.close();
  }
}

async function cropFromPdfFile(
  file: File,
  crops: PendingImageCrop[]
): Promise<CroppedImagePayload[]> {
  const pdfjsLib = await import('pdfjs-dist');
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

  const data = new Uint8Array(await file.arrayBuffer());
  const loadingTask = pdfjsLib.getDocument({ data });
  const pdfDoc = await loadingTask.promise;

  // Group crops by 1-based page number so each page is rendered at most once.
  const byPage = new Map<number, PendingImageCrop[]>();
  for (const crop of crops) {
    if (crop.page < 1 || crop.page > pdfDoc.numPages) continue;
    const list = byPage.get(crop.page) ?? [];
    list.push(crop);
    byPage.set(crop.page, list);
  }

  const results: CroppedImagePayload[] = [];

  for (const [pageNumber, pageCrops] of byPage) {
    const page = await pdfDoc.getPage(pageNumber);
    const viewport = page.getViewport({ scale: PDF_RENDER_SCALE });

    const pageCanvas = document.createElement('canvas');
    pageCanvas.width = Math.ceil(viewport.width);
    pageCanvas.height = Math.ceil(viewport.height);
    const ctx = pageCanvas.getContext('2d');
    if (!ctx) continue;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);

    await page.render({
      canvasContext: ctx,
      viewport,
      canvas: pageCanvas,
    }).promise;

    for (const crop of pageCrops) {
      const blob = await cropFromSourceCanvas(pageCanvas, crop.box_2d);
      if (blob) {
        results.push({
          questionNumber: crop.questionNumber,
          target: crop.target,
          blob,
        });
      }
    }

    page.cleanup();
  }

  await loadingTask.destroy();
  return results;
}

/**
 * Renders only the needed pages of a PDF (or loads an uploaded image) in the browser
 * and crops each bounding box returned by Gemini into crisp PNG blobs.
 */
export async function cropPendingImagesFromFile(
  file: File,
  crops: PendingImageCrop[]
): Promise<CroppedImagePayload[]> {
  if (crops.length === 0) return [];
  const mime = (file.type || '').toLowerCase();
  const name = (file.name || '').toLowerCase();

  if (mime === 'application/pdf' || name.endsWith('.pdf')) {
    return cropFromPdfFile(file, crops);
  }
  if (
    mime.startsWith('image/') ||
    name.endsWith('.jpg') ||
    name.endsWith('.jpeg') ||
    name.endsWith('.png') ||
    name.endsWith('.webp')
  ) {
    return cropFromImageFile(file, crops);
  }
  return [];
}
