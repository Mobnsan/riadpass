"use client";

import { readMrzFromText, type MrzResult } from "@/lib/mrz";

type Worker = Awaited<ReturnType<typeof import("tesseract.js")["createWorker"]>>;

let workerPromise: Promise<Worker> | null = null;

async function getWorker(): Promise<Worker> {
  if (!workerPromise) {
    workerPromise = (async () => {
      const { createWorker, PSM } = await import("tesseract.js");
      const worker = await createWorker("eng");
      await worker.setParameters({
        tessedit_char_whitelist: "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789<",
        tessedit_pageseg_mode: PSM.SINGLE_BLOCK,
      });
      return worker;
    })();
    workerPromise.catch(() => {
      workerPromise = null;
    });
  }
  return workerPromise;
}

export function warmUpScanner(): void {
  void getWorker().catch(() => undefined);
}

async function loadBitmap(file: Blob): Promise<ImageBitmap | HTMLImageElement> {
  if ("createImageBitmap" in window) {
    try {
      return await createImageBitmap(file, { imageOrientation: "from-image" } as ImageBitmapOptions);
    } catch {
      return await createImageBitmap(file);
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function preparedCanvas(source: ImageBitmap | HTMLImageElement, cropTop: number): HTMLCanvasElement {
  const width = "naturalWidth" in source ? source.naturalWidth : source.width;
  const height = "naturalHeight" in source ? source.naturalHeight : source.height;
  const sy = Math.floor(height * cropTop);
  const sh = height - sy;
  const scale = Math.min(2, 1800 / width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(sh * scale);
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(source, 0, sy, width, sh, 0, 0, canvas.width, canvas.height);
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = image.data;
  for (let i = 0; i < d.length; i += 4) {
    const g = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    const v = g > 150 ? 255 : g < 90 ? 0 : (g - 90) * 4.25;
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

export async function scanDocument(file: Blob, onStage: (stage: "loading" | "reading") => void): Promise<MrzResult | null> {
  onStage("loading");
  const worker = await getWorker();
  onStage("reading");
  const bitmap = await loadBitmap(file);
  try {
    for (const cropTop of [0.55, 0.35, 0]) {
      const canvas = preparedCanvas(bitmap, cropTop);
      const { data } = await worker.recognize(canvas);
      canvas.width = canvas.height = 0;
      const result = readMrzFromText(data.text);
      if (result && (result.documentNumber || result.lastName)) return result;
    }
    return null;
  } finally {
    if ("close" in bitmap) bitmap.close();
  }
}
