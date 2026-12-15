import type { Box } from "../lib/docnano/parse-client";

export type Raster = { width: number; height: number; data: Uint8Array };
export type Crop = { width: number; height: number; data: Float32Array };
export type Detection = { box: Box; slope: number; intercept: number; height: number };

export function grayscale(canvas: OffscreenCanvas): Raster {
  const { width, height } = canvas;
  const rgba = canvas.getContext("2d")!.getImageData(0, 0, width, height).data;
  const data = new Uint8Array(width * height);
  for (let i = 0; i < data.length; i++) {
    data[i] = Math.round(0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2]);
  }
  return { width, height, data };
}

export function quarterTurns(image: Raster, turns: number): Raster {
  if (!turns) return image;
  const { width: w, height: h } = image;
  const width = turns === 2 ? w : h;
  const height = turns === 2 ? h : w;
  const data = new Uint8Array(width * height);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const index = turns === 1 ? (w - x - 1) * h + y :
        turns === 2 ? (h - y - 1) * w + w - x - 1 : x * h + h - y - 1;
      data[index] = image.data[y * w + x];
    }
  }
  return { width, height, data };
}

function ink({ width, height, data }: Raster, x: number, y: number, replicate: boolean) {
  if (!replicate && (x < 0 || y < 0 || x >= width || y >= height)) return 0;
  x = Math.min(width - 1, Math.max(0, x));
  y = Math.min(height - 1, Math.max(0, y));
  const a = Math.floor(x);
  const b = Math.floor(y);
  const nx = Math.min(width - 1, a + 1);
  const ny = Math.min(height - 1, b + 1);
  const dx = x - a;
  const dy = y - b;
  const top = data[b * width + a] * (1 - dx) + data[b * width + nx] * dx;
  const bottom = data[ny * width + a] * (1 - dx) + data[ny * width + nx] * dx;
  return 1 - (top * (1 - dy) + bottom * dy) / 255;
}

export function letterbox(image: Raster, width: number, height: number) {
  const scale = Math.min(width / image.width, height / image.height);
  const w = Math.max(1, Math.floor(image.width * scale));
  const h = Math.max(1, Math.floor(image.height * scale));
  // Canvas downsampling avoids losing narrow strokes between bilinear samples.
  const raw = new OffscreenCanvas(image.width, image.height);
  const context = raw.getContext("2d")!;
  const pixels = context.createImageData(image.width, image.height);
  for (let i = 0; i < image.data.length; i++) {
    pixels.data.fill(image.data[i], i * 4, i * 4 + 3);
    pixels.data[i * 4 + 3] = 255;
  }
  context.putImageData(pixels, 0, 0);
  const scaled = new OffscreenCanvas(w, h);
  const target = scaled.getContext("2d")!;
  target.imageSmoothingQuality = "high";
  target.drawImage(raw, 0, 0, w, h);
  const rgb = target.getImageData(0, 0, w, h).data;
  const data = new Float32Array(width * height);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) data[y * width + x] = 1 - rgb[(y * w + x) * 4] / 255;
  }
  raw.width = scaled.width = 0;
  return { tensor: { width, height, data }, scale };
}

export function crop(image: Raster, line: Detection, height: number, kind: "route" | "recognize" | "orient" | "math"): Crop {
  const [left, top, right, bottom] = line.box;
  const route = kind === "route";
  const slope = kind === "recognize" || kind === "math" ? line.slope : 0;
  const boxHeight = slope ? line.height : bottom - top;
  const padX = kind === "math" ? 4 : (route ? 0.3 : 0.09) * boxHeight;
  const padY = kind === "math" ? 4 : (route ? 0.2 : slope ? 0.18 : 0.09) * boxHeight;
  const w = right - left + 2 * padX;
  const h = boxHeight + 2 * padY;
  const naturalWidth = Math.max(kind === "math" ? 16 : 8, Math.round(w * height / h));
  const width = Math.min(route ? 512 : kind === "orient" ? 384 : kind === "math" ? 2048 : 4096, naturalWidth);
  const data = new Float32Array(width * height);
  const centerOffset = kind === "orient" ? (naturalWidth - width) / 2 : 0;
  for (let x = 0; x < width; x++) {
    const sx = left - padX + (x + centerOffset) * w / (kind === "orient" ? naturalWidth : width);
    const sy = (slope ? line.intercept + sx * slope : top) - padY;
    for (let y = 0; y < height; y++) data[y * width + x] = ink(image, sx, sy + y * h / height, !route);
  }
  return { width, height, data };
}

export function decodeDetections(logits: Float32Array, distance: Float32Array, strideWidth: number, image: Raster, scale: number) {
  const size = logits.length;
  const gridHeight = size / strideWidth;
  const visited = new Uint8Array(size);
  const queue = new Int32Array(size);
  const lines: Detection[] = [];
  const factor = 2 / scale;
  for (let start = 0; start < size; start++) {
    if (visited[start] || !(logits[start] > 0)) continue;
    let count = 1;
    let left = strideWidth;
    let right = 0;
    let sumX = 0, sumY = 0, sumXX = 0, sumXY = 0, sumTop = 0, sumBottom = 0;
    queue[0] = start;
    visited[start] = 1;
    for (let head = 0; head < count; head++) {
      const index = queue[head];
      const col = index % strideWidth;
      const row = Math.floor(index / strideWidth);
      const x = col + 0.5, y = row + 0.5;
      left = Math.min(left, col);
      right = Math.max(right, col + 1);
      sumX += x;
      sumY += y;
      sumXX += x * x;
      sumXY += x * y;
      sumTop += y - distance[index];
      sumBottom += y + distance[size + index];
      for (let ny = Math.max(0, row - 1); ny <= Math.min(gridHeight - 1, row + 1); ny++) {
        for (let nx = Math.max(0, col - 1); nx <= Math.min(strideWidth - 1, col + 1); nx++) {
          const next = ny * strideWidth + nx;
          if (!visited[next] && logits[next] > 0) {
            visited[next] = 1;
            queue[count++] = next;
          }
        }
      }
    }
    if (count < 3) continue;
    const variance = sumXX - sumX * sumX / count;
    const slope = right - left >= 4 && variance > 0
      ? Math.max(-0.6, Math.min(0.6, (sumXY - sumX * sumY / count) / variance)) : 0;
    const intercept = (sumTop - sumX * slope) / count;
    const height = Math.max(1, (sumBottom - sumTop) / count);
    const lo = left - 0.15 * height, hi = right + 0.15 * height;
    const box: Box = [
      Math.max(0, lo * factor),
      Math.max(0, (intercept + slope * (slope > 0 ? lo : hi)) * factor),
      Math.min(image.width, hi * factor),
      Math.min(image.height, (intercept + height + slope * (slope > 0 ? hi : lo)) * factor),
    ];
    if (box[2] - box[0] >= 3 && box[3] - box[1] >= 3) {
      lines.push({ box, slope, intercept: intercept * factor, height: height * factor });
    }
  }
  return lines;
}

export function stripBounds(image: Raster): Box | null {
  const { width, height, data } = image;
  let left = width, right = 0, top = height, bottom = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[y * width + x] >= 180) continue;
      left = Math.min(left, x);
      right = Math.max(right, x + 1);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y + 1);
    }
  }
  if (right - left < 3 || bottom - top < 3) return null;
  const pad = Math.ceil((bottom - top) * 0.1);
  return [Math.max(0, left - pad), Math.max(0, top - pad), Math.min(width, right + pad), Math.min(height, bottom + pad)];
}
