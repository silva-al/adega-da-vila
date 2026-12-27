/**
 * Remoção automática de fundo (branco, cinza, preto, estúdio ou quadriculado falso de PNG)
 * via flood-fill conectado às bordas + barreira de gradiente Sobel + descontaminação de halo
 * + recorte inteligente das margens transparentes.
 */

export interface RgbaImageBuffer {
  data: Uint8ClampedArray;
  width: number;
  height: number;
  modified: boolean;
}

type RgbTuple = [number, number, number];

function colorDistSq(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return dr * dr + dg * dg + db * db;
}

function colorDist(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number): number {
  return Math.sqrt(colorDistSq(r1, g1, b1, r2, g2, b2));
}

function pixelSaturation(r: number, g: number, b: number): number {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  return max - min;
}

/**
 * Verifica se a imagem ainda possui fundo opaco nas bordas/cantos.
 * Se os cantos e bordas já forem majoritariamente transparentes, retorna false.
 */
export function hasOpaqueBorderRgba(
  data: Uint8ClampedArray,
  width: number,
  height: number,
): boolean {
  if (width < 4 || height < 4) return false;

  let cornerTotal = 0;
  let cornerTransparent = 0;
  const patch = Math.max(2, Math.min(6, Math.floor(Math.min(width, height) * 0.06)));

  const corners: Array<[number, number]> = [
    [0, 0],
    [width - patch, 0],
    [0, height - patch],
    [width - patch, height - patch],
  ];

  for (const [cx, cy] of corners) {
    for (let dy = 0; dy < patch; dy++) {
      for (let dx = 0; dx < patch; dx++) {
        const idx = ((cy + dy) * width + (cx + dx)) * 4;
        cornerTotal++;
        if ((data[idx + 3] ?? 255) < 32) {
          cornerTransparent++;
        }
      }
    }
  }

  // Se mais de 55% dos pixels nos 4 cantos já são transparentes, a imagem já está sem fundo
  if (cornerTotal > 0 && cornerTransparent / cornerTotal > 0.55) {
    return false;
  }

  return true;
}

/**
 * Detecta até 2 cores dominantes de fundo a partir dos 4 cantos e das laterais esquerda/direita
 * (evitando o centro do topo/base onde tampas e fundos de garrafas costumam encostar).
 */
function detectBackgroundPalette(
  data: Uint8ClampedArray,
  width: number,
  height: number,
): { bgColors: RgbTuple[]; isCheckerboard: boolean } {
  const samples: RgbTuple[] = [];
  const patch = Math.max(2, Math.min(8, Math.floor(Math.min(width, height) * 0.08)));

  const pushPixel = (x: number, y: number) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return;
    const idx = (y * width + x) * 4;
    if ((data[idx + 3] ?? 255) >= 200) {
      samples.push([data[idx] ?? 255, data[idx + 1] ?? 255, data[idx + 2] ?? 255]);
    }
  };

  // Peso maior para os 4 cantos (sempre fundo em fotos de bebidas)
  const cornerOrigins: Array<[number, number]> = [
    [0, 0],
    [width - patch, 0],
    [0, height - patch],
    [width - patch, height - patch],
  ];
  for (const [ox, oy] of cornerOrigins) {
    for (let dy = 0; dy < patch; dy++) {
      for (let dx = 0; dx < patch; dx++) {
        pushPixel(ox + dx, oy + dy);
      }
    }
  }

  // Amostras nas bordas laterais (esquerda e direita)
  const stepY = Math.max(1, Math.floor(height / 40));
  for (let y = 0; y < height; y += stepY) {
    pushPixel(0, y);
    pushPixel(1, y);
    pushPixel(width - 1, y);
    pushPixel(width - 2, y);
  }

  if (samples.length === 0) {
    return { bgColors: [[255, 255, 255]], isCheckerboard: false };
  }

  // Quantiza em buckets de 16 níveis por canal para achar o cluster principal
  const buckets = new Map<number, { count: number; sumR: number; sumG: number; sumB: number }>();
  for (const [r, g, b] of samples) {
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const cur = buckets.get(key);
    if (cur) {
      cur.count++;
      cur.sumR += r;
      cur.sumG += g;
      cur.sumB += b;
    } else {
      buckets.set(key, { count: 1, sumR: r, sumG: g, sumB: b });
    }
  }

  const sorted = Array.from(buckets.values()).sort((a, b) => b.count - a.count);
  const top1 = sorted[0]!;
  const primary: RgbTuple = [
    Math.round(top1.sumR / top1.count),
    Math.round(top1.sumG / top1.count),
    Math.round(top1.sumB / top1.count),
  ];

  // Refina a média com todas as amostras próximas ao cluster primário
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let rCount = 0;
  const outliers: RgbTuple[] = [];
  for (const s of samples) {
    if (colorDist(s[0], s[1], s[2], primary[0], primary[1], primary[2]) <= 26) {
      rSum += s[0];
      gSum += s[1];
      bSum += s[2];
      rCount++;
    } else {
      outliers.push(s);
    }
  }
  const refinedPrimary: RgbTuple =
    rCount > 0
      ? [Math.round(rSum / rCount), Math.round(gSum / rCount), Math.round(bSum / rCount)]
      : primary;

  const bgColors: RgbTuple[] = [refinedPrimary];
  let isCheckerboard = false;

  // Verifica se há um segundo cluster forte nas bordas (ex: PNG falso quadriculado branco+cinza)
  if (outliers.length >= samples.length * 0.18) {
    const outBuckets = new Map<number, { count: number; sumR: number; sumG: number; sumB: number }>();
    for (const [r, g, b] of outliers) {
      const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
      const cur = outBuckets.get(key);
      if (cur) {
        cur.count++;
        cur.sumR += r;
        cur.sumG += g;
        cur.sumB += b;
      } else {
        outBuckets.set(key, { count: 1, sumR: r, sumG: g, sumB: b });
      }
    }
    const outSorted = Array.from(outBuckets.values()).sort((a, b) => b.count - a.count);
    const second = outSorted[0];
    if (second && second.count >= samples.length * 0.15) {
      const secColor: RgbTuple = [
        Math.round(second.sumR / second.count),
        Math.round(second.sumG / second.count),
        Math.round(second.sumB / second.count),
      ];
      // Conta transições alternadas ao longo das bordas laterais para confirmar padrão quadriculado
      const bothNeutral =
        pixelSaturation(refinedPrimary[0], refinedPrimary[1], refinedPrimary[2]) <= 18 &&
        pixelSaturation(secColor[0], secColor[1], secColor[2]) <= 18;
      if (bothNeutral) {
        let transitions = 0;
        let lastCluster = 0;
        for (let y = 0; y < height; y++) {
          for (const x of [0, width - 1]) {
            const idx = (y * width + x) * 4;
            const r = data[idx] ?? 0;
            const g = data[idx + 1] ?? 0;
            const b = data[idx + 2] ?? 0;
            const d1 = colorDist(r, g, b, refinedPrimary[0], refinedPrimary[1], refinedPrimary[2]);
            const d2 = colorDist(r, g, b, secColor[0], secColor[1], secColor[2]);
            const curCluster = d1 <= 22 ? 1 : d2 <= 22 ? 2 : 0;
            if (curCluster !== 0 && lastCluster !== 0 && curCluster !== lastCluster) {
              transitions++;
            }
            if (curCluster !== 0) lastCluster = curCluster;
          }
          lastCluster = 0;
        }
        if (transitions >= 6) {
          bgColors.push(secColor);
          isCheckerboard = true;
        }
      }
    }
  }

  return { bgColors, isCheckerboard };
}

function computeSobelGradient(
  data: Uint8ClampedArray,
  width: number,
  height: number,
): Uint8Array {
  const total = width * height;
  const lum = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    const p = i * 4;
    lum[i] = 0.299 * (data[p] ?? 0) + 0.587 * (data[p + 1] ?? 0) + 0.114 * (data[p + 2] ?? 0);
  }

  const grad = new Uint8Array(total);
  for (let y = 1; y < height - 1; y++) {
    const row = y * width;
    for (let x = 1; x < width - 1; x++) {
      const i = row + x;
      const tl = lum[i - width - 1] ?? 0;
      const tc = lum[i - width] ?? 0;
      const tr = lum[i - width + 1] ?? 0;
      const ml = lum[i - 1] ?? 0;
      const mr = lum[i + 1] ?? 0;
      const bl = lum[i + width - 1] ?? 0;
      const bc = lum[i + width] ?? 0;
      const br = lum[i + width + 1] ?? 0;

      const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
      const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
      // Normaliza por 4 para ficar na escala aproximada de diferença por pixel (0..255)
      const mag = Math.min(255, Math.round(Math.sqrt(gx * gx + gy * gy) / 4));
      grad[i] = mag;
    }
  }
  return grad;
}

/**
 * Recorta excesso de espaço transparente ao redor do produto mantendo um pequeno respiro uniforme.
 */
export function trimTransparentBounds(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  padRatio = 0.04,
): RgbaImageBuffer {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const a = data[(row + x) * 4 + 3] ?? 0;
      if (a > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return { data, width, height, modified: false };
  }

  const contentW = maxX - minX + 1;
  const contentH = maxY - minY + 1;
  const padX = Math.max(2, Math.round(contentW * padRatio));
  const padY = Math.max(2, Math.round(contentH * padRatio));

  const cropX0 = Math.max(0, minX - padX);
  const cropY0 = Math.max(0, minY - padY);
  const cropX1 = Math.min(width - 1, maxX + padX);
  const cropY1 = Math.min(height - 1, maxY + padY);

  const newW = cropX1 - cropX0 + 1;
  const newH = cropY1 - cropY0 + 1;

  if (newW >= width - 4 && newH >= height - 4) {
    return { data, width, height, modified: false };
  }

  const out = new Uint8ClampedArray(newW * newH * 4);
  for (let y = 0; y < newH; y++) {
    const srcStart = ((cropY0 + y) * width + cropX0) * 4;
    const srcEnd = srcStart + newW * 4;
    out.set(data.subarray(srcStart, srcEnd), y * newW * 4);
  }

  return { data: out, width: newW, height: newH, modified: true };
}

/**
 * Remove o fundo conectado às bordas da imagem, remove o halo branco/cinza da silhueta
 * e recorta sobras de margem transparente.
 */
export function removeBackgroundFromRgba(
  inputData: Uint8ClampedArray,
  width: number,
  height: number,
  options?: { force?: boolean; trim?: boolean },
): RgbaImageBuffer {
  const total = width * height;
  if (total === 0 || width < 4 || height < 4) {
    return { data: inputData, width, height, modified: false };
  }

  const data = new Uint8ClampedArray(inputData);

  if (!options?.force && !hasOpaqueBorderRgba(data, width, height)) {
    if (options?.trim !== false) {
      return trimTransparentBounds(data, width, height);
    }
    return { data, width, height, modified: false };
  }

  const { bgColors, isCheckerboard } = detectBackgroundPalette(data, width, height);
  const primaryBg = bgColors[0]!;
  const primarySat = pixelSaturation(primaryBg[0], primaryBg[1], primaryBg[2]);
  const grad = computeSobelGradient(data, width, height);

  const minBgDist = new Float32Array(total);
  const nearestBgIdx = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    const p = i * 4;
    const r = data[p] ?? 0;
    const g = data[p + 1] ?? 0;
    const b = data[p + 2] ?? 0;
    let best = colorDist(r, g, b, primaryBg[0], primaryBg[1], primaryBg[2]);
    let bestIdx = 0;
    for (let c = 1; c < bgColors.length; c++) {
      const col = bgColors[c]!;
      const d = colorDist(r, g, b, col[0], col[1], col[2]);
      if (d < best) {
        best = d;
        bestIdx = c;
      }
    }
    minBgDist[i] = best;
    nearestBgIdx[i] = bestIdx;
  }

  const visited = new Uint8Array(total);
  const isBg = new Uint8Array(total);
  const queue = new Int32Array(total);
  let qHead = 0;
  let qTail = 0;

  const seedTol = isCheckerboard ? 30 : 28;
  const trySeed = (x: number, y: number) => {
    const i = y * width + x;
    if (visited[i]) return;
    const p = i * 4;
    const a = data[p + 3] ?? 255;
    if (a < 24 || (minBgDist[i] ?? 999) <= seedTol) {
      visited[i] = 1;
      isBg[i] = 1;
      queue[qTail++] = i;
    }
  };

  for (let x = 0; x < width; x++) {
    trySeed(x, 0);
    trySeed(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    trySeed(0, y);
    trySeed(width - 1, y);
  }

  // Flood-fill 4-conectado com barreira de borda (protege garrafas brancas/prateadas)
  const tightTol = isCheckerboard ? 24 : 19;
  const smoothTol = 38;
  const neighbors = [-1, 1, -width, width];

  while (qHead < qTail) {
    const cur = queue[qHead++]!;
    const cx = cur % width;
    const cp = cur * 4;
    const cr = data[cp] ?? 0;
    const cg = data[cp + 1] ?? 0;
    const cb = data[cp + 2] ?? 0;

    for (let k = 0; k < 4; k++) {
      const off = neighbors[k]!;
      if (off === -1 && cx === 0) continue;
      if (off === 1 && cx === width - 1) continue;
      const n = cur + off;
      if (n < 0 || n >= total || visited[n]) continue;

      const np = n * 4;
      const na = data[np + 3] ?? 255;
      if (na < 24) {
        visited[n] = 1;
        isBg[n] = 1;
        queue[qTail++] = n;
        continue;
      }

      const dBg = minBgDist[n] ?? 999;
      const gMag = grad[n] ?? 0;
      const nr = data[np] ?? 0;
      const ng = data[np + 1] ?? 0;
      const nb = data[np + 2] ?? 0;

      let accept = false;
      if (dBg <= tightTol && gMag <= 34) {
        accept = true;
      } else if (!isCheckerboard && dBg <= smoothTol && gMag <= 11) {
        const step = colorDist(cr, cg, cb, nr, ng, nb);
        const nSat = pixelSaturation(nr, ng, nb);
        if (step <= 9 && Math.abs(nSat - primarySat) <= 18) {
          accept = true;
        }
      }

      if (accept) {
        visited[n] = 1;
        isBg[n] = 1;
        queue[qTail++] = n;
      }
    }
  }

  let bgCount = 0;
  for (let i = 0; i < total; i++) {
    if (isBg[i]) bgCount++;
  }

  // Segurança: se quase nada (< 1.5%) ou quase tudo (> 96%) foi marcado, evita estragar a foto
  if (bgCount < total * 0.015 || bgCount > total * 0.96) {
    return { data: inputData, width, height, modified: false };
  }

  // Zera alpha do fundo detectado
  for (let i = 0; i < total; i++) {
    if (isBg[i]) {
      data[i * 4 + 3] = 0;
    }
  }

  // Descontaminação de halo e suavização anti-aliasing nos pixels de fronteira (1-2px da silhueta)
  const featherInner = 10;
  const featherOuter = 48;
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const i = row + x;
      if (isBg[i]) continue;

      let touchesBg = false;
      for (let dy = -1; dy <= 1 && !touchesBg; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= height) continue;
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          if (nx < 0 || nx >= width) continue;
          if (isBg[ny * width + nx]) {
            touchesBg = true;
            break;
          }
        }
      }

      if (!touchesBg) continue;

      const dBg = minBgDist[i] ?? 999;
      if (dBg < featherOuter) {
        const p = i * 4;
        const oldAlpha = (data[p + 3] ?? 255) / 255;
        const ratio = Math.max(0, Math.min(1, (dBg - featherInner) / (featherOuter - featherInner)));
        const newAlpha = oldAlpha * ratio;
        const bgCol = bgColors[nearestBgIdx[i] ?? 0] ?? primaryBg;

        // Desmistura a cor do fundo (remove contorno branco/cinza em cards escuros)
        if (newAlpha >= 0.12 && newAlpha < 0.98) {
          for (let c = 0; c < 3; c++) {
            const ch = data[p + c] ?? 0;
            const bgCh = bgCol[c] ?? 255;
            const unmixed = Math.round((ch - (1 - newAlpha) * bgCh) / newAlpha);
            data[p + c] = Math.max(0, Math.min(255, unmixed));
          }
        }
        data[p + 3] = Math.round(newAlpha * 255);
      }
    }
  }

  if (options?.trim !== false) {
    const trimmed = trimTransparentBounds(data, width, height);
    return { ...trimmed, modified: true };
  }

  return { data, width, height, modified: true };
}

function encodeCanvasTransparent(canvas: HTMLCanvasElement, quality = 0.94): string {
  const webp = canvas.toDataURL("image/webp", quality);
  if (webp.startsWith("data:image/webp")) {
    return webp;
  }
  return canvas.toDataURL("image/png");
}

function encodeCanvasLosslessPng(canvas: HTMLCanvasElement): string {
  return canvas.toDataURL("image/png");
}

function encodeCleanedBufferToDataUrl(
  cleaned: RgbaImageBuffer,
  lossless: boolean,
  quality: number,
): string | null {
  const outCanvas = document.createElement("canvas");
  outCanvas.width = cleaned.width;
  outCanvas.height = cleaned.height;
  try {
    const outCtx = outCanvas.getContext("2d");
    if (!outCtx) return null;
    const outImageData = outCtx.createImageData(cleaned.width, cleaned.height);
    outImageData.data.set(cleaned.data);
    outCtx.putImageData(outImageData, 0, 0);
    return lossless
      ? encodeCanvasLosslessPng(outCanvas)
      : encodeCanvasTransparent(outCanvas, quality);
  } finally {
    outCanvas.width = 0;
    outCanvas.height = 0;
  }
}

/**
 * Redimensiona um HTMLImageElement e opcionalmente remove o fundo automaticamente,
 * retornando Data URL WebP/PNG transparente pronta para salvar.
 */
export function processImageElementToDataUrl(
  img: HTMLImageElement,
  options?: {
    maxDim?: number;
    removeBg?: boolean;
    forceRemoveBg?: boolean;
  },
): string {
  const natW = img.naturalWidth || img.width;
  const natH = img.naturalHeight || img.height;
  if (natW <= 0 || natH <= 0) {
    throw new Error("Imagem inválida ou com dimensões nulas.");
  }

  const maxDim = options?.maxDim ?? 360;
  const removeBg = options?.removeBg !== false;
  const scale = Math.min(1, maxDim / Math.max(1, natW, natH));
  const width = Math.max(1, Math.round(natW * scale));
  const height = Math.max(1, Math.round(natH * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  try {
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
      throw new Error("Não foi possível processar a imagem neste navegador.");
    }

    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    if (!removeBg) {
      return encodeCanvasTransparent(canvas, 0.85);
    }

    const imgData = ctx.getImageData(0, 0, width, height);
    const cleaned = removeBackgroundFromRgba(imgData.data, width, height, {
      force: Boolean(options?.forceRemoveBg),
      trim: true,
    });

    if (!cleaned.modified) {
      return encodeCanvasTransparent(canvas, 0.85);
    }

    return encodeCleanedBufferToDataUrl(cleaned, false, 0.85) ?? encodeCanvasTransparent(canvas, 0.85);
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

const IMAGE_LOAD_TIMEOUT_MS = 15_000;

/**
 * Carrega uma URL ou Data URL de imagem no navegador e remove o fundo caso ainda seja opaco.
 * Se já for transparente (e `force` for false), devolve `src` sem alteração.
 */
export function removeBackgroundFromImageSrc(
  src: string,
  options?: { maxDim?: number; force?: boolean; lossless?: boolean; quality?: number },
): Promise<{ dataUrl: string; changed: boolean }> {
  if (typeof window === "undefined" || typeof document === "undefined" || !src) {
    return Promise.resolve({ dataUrl: src, changed: false });
  }

  return new Promise((resolve) => {
    const img = new Image();
    let settled = false;
    const finish = (result: { dataUrl: string; changed: boolean }) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutId);
      img.onload = null;
      img.onerror = null;
      resolve(result);
    };

    const timeoutId = setTimeout(() => {
      img.src = "";
      finish({ dataUrl: src, changed: false });
    }, IMAGE_LOAD_TIMEOUT_MS);

    if (/^https?:\/\//i.test(src)) {
      img.crossOrigin = "anonymous";
    }
    img.onerror = () => finish({ dataUrl: src, changed: false });
    img.onload = () => {
      const canvas = document.createElement("canvas");
      try {
        const natW = img.naturalWidth || img.width;
        const natH = img.naturalHeight || img.height;
        if (natW <= 0 || natH <= 0) {
          finish({ dataUrl: src, changed: false });
          return;
        }
        const maxDim = options?.maxDim ?? 900;
        const scale = Math.min(1, maxDim / Math.max(1, natW, natH));
        const width = Math.max(1, Math.round(natW * scale));
        const height = Math.max(1, Math.round(natH * scale));
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) {
          finish({ dataUrl: src, changed: false });
          return;
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const imgData = ctx.getImageData(0, 0, width, height);

        if (!options?.force && !hasOpaqueBorderRgba(imgData.data, width, height)) {
          finish({ dataUrl: src, changed: false });
          return;
        }

        const cleaned = removeBackgroundFromRgba(imgData.data, width, height, {
          force: Boolean(options?.force),
          trim: true,
        });
        if (!cleaned.modified) {
          finish({ dataUrl: src, changed: false });
          return;
        }

        const encoded = encodeCleanedBufferToDataUrl(
          cleaned,
          options?.lossless !== false,
          options?.quality ?? 0.95,
        );
        if (!encoded) {
          finish({ dataUrl: src, changed: false });
          return;
        }
        finish({ dataUrl: encoded, changed: true });
      } catch {
        finish({ dataUrl: src, changed: false });
      } finally {
        canvas.width = 0;
        canvas.height = 0;
      }
    };
    img.src = src;
  });
}

const MAX_CHECKED_COMBO_CACHE = 400;
const checkedComboImagesCache = new Set<string>();

function imageCacheFingerprint(src: string): string {
  if (src.length <= 160) return src;
  let hash = 0x811c9dc5;
  for (let i = 0; i < src.length; i++) {
    hash ^= src.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `${src.length}:${(hash >>> 0).toString(36)}`;
}

function rememberCheckedComboImage(src: string) {
  const key = imageCacheFingerprint(src);
  if (checkedComboImagesCache.size >= MAX_CHECKED_COMBO_CACHE) {
    const oldest = checkedComboImagesCache.values().next().value;
    if (oldest !== undefined) checkedComboImagesCache.delete(oldest);
  }
  checkedComboImagesCache.add(key);
}

function isKnownTransparentAsset(src: string): boolean {
  return (
    src.startsWith("/products/gins/") ||
    src.startsWith("/products/gelo-") ||
    src.startsWith("/products/baly-2l.png")
  );
}

/**
 * Varre overrides já salvos no navegador (Gin, Energético e Gelo) e remove automaticamente
 * o fundo de imagens enviadas com fundo opaco (ex: fotos JPG/PNG recém-adicionadas).
 */
export async function cleanSavedComboOverridesBackgrounds<
  TOverride extends {
    ginFlavors?: Array<{ name: string; image: string; accent?: string }>;
    comboBalyOptions?: Array<{ name: string; image: string; accent?: string }>;
    comboIceOptions?: Array<{ name: string; image: string; accent?: string }>;
  },
>(
  productOverrides: Record<number, TOverride>,
  onUpdateOverride: (productId: number, patch: Partial<TOverride>) => void,
): Promise<number> {
  if (typeof window === "undefined") return 0;

  let cleanedTotal = 0;

  const cleanList = async (
    list: Array<{ name: string; image: string; accent?: string }> | undefined,
  ) => {
    if (!Array.isArray(list) || list.length === 0) {
      return { nextList: list, listChanged: false };
    }
    let listChanged = false;
    const nextList: Array<{ name: string; image: string; accent?: string }> = [];

    for (const item of list) {
      const src = item?.image || "";
      if (!src || isKnownTransparentAsset(src) || checkedComboImagesCache.has(imageCacheFingerprint(src))) {
        nextList.push(item);
        continue;
      }
      rememberCheckedComboImage(src);
      const { dataUrl, changed } = await removeBackgroundFromImageSrc(src, {
        maxDim: 360,
        quality: 0.82,
        lossless: false,
      });
      if (
        changed &&
        dataUrl &&
        dataUrl !== src &&
        dataUrl.length <= Math.max(src.length * 1.5, 220_000)
      ) {
        rememberCheckedComboImage(dataUrl);
        nextList.push({ ...item, image: dataUrl });
        listChanged = true;
        cleanedTotal++;
      } else {
        nextList.push(item);
      }
    }

    return { nextList, listChanged };
  };

  for (const [idStr, ov] of Object.entries(productOverrides)) {
    const productId = Number(idStr);
    if (!Number.isFinite(productId) || !ov) continue;

    const [ginRes, balyRes, iceRes] = await Promise.all([
      cleanList(ov.ginFlavors),
      cleanList(ov.comboBalyOptions),
      cleanList(ov.comboIceOptions),
    ]);

    if (ginRes.listChanged || balyRes.listChanged || iceRes.listChanged) {
      const patch: Partial<TOverride> = {};
      if (ginRes.listChanged && ginRes.nextList) patch.ginFlavors = ginRes.nextList;
      if (balyRes.listChanged && balyRes.nextList) patch.comboBalyOptions = balyRes.nextList;
      if (iceRes.listChanged && iceRes.nextList) patch.comboIceOptions = iceRes.nextList;
      onUpdateOverride(productId, patch);
    }
  }

  return cleanedTotal;
}

