/**
 * Crisp native-resolution alpha matting compositor for an untouched HTML5 <video>.
 *
 * Uses a 480x270 pre-allocated typed-array edge flood-fill to isolate the outer
 * background perimeter without eroding or blurring any interior foreground pixels,
 * then composites native 1920x1080 video frames 1:1 onto a transparent canvas.
 */

const MASK_W = 480;
const MASK_H = 270;
const PIXEL_COUNT = MASK_W * MASK_H;

function computeEdgeAlphaFactors() {
  const factors = new Float32Array(PIXEL_COUNT);
  for (let y = 0; y < MASK_H; y++) {
    const ys = y / (MASK_H - 1);
    const fadeBot = Math.min(1, Math.max(0, (1 - ys) / 0.015));
    for (let x = 0; x < MASK_W; x++) {
      const xs = x / (MASK_W - 1);
      const fadeX = Math.min(1, Math.max(0, Math.min(xs / 0.015, (1 - xs) / 0.015)));
      factors[y * MASK_W + x] = fadeX * fadeBot;
    }
  }
  return factors;
}

export function createVideoMatteCompositor(video, outputCanvas) {
  const outCtx = outputCanvas.getContext('2d', { alpha: true });
  if (!outCtx) return null;

  const sampleCanvas = document.createElement('canvas');
  sampleCanvas.width = MASK_W;
  sampleCanvas.height = MASK_H;
  const sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });

  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = MASK_W;
  maskCanvas.height = MASK_H;
  const maskCtx = maskCanvas.getContext('2d');
  if (!sampleCtx || !maskCtx) return null;

  const maskImageData = maskCtx.createImageData(MASK_W, MASK_H);
  const edgeFactors = computeEdgeAlphaFactors();

  // Pre-allocated typed buffers to avoid per-frame allocations
  const isBg = new Uint8Array(PIXEL_COUNT);
  const visited = new Uint8Array(PIXEL_COUNT);
  const maskBg = new Uint8Array(PIXEL_COUNT);
  const lumArr = new Uint8Array(PIXEL_COUNT);
  const queue = new Int32Array(PIXEL_COUNT);

  let targetWidth = 1920;
  let targetHeight = 1080;

  function resize(videoW = 1920, videoH = 1080) {
    targetWidth = Math.max(1, Math.round(videoW || 1920));
    targetHeight = Math.max(1, Math.round(videoH || 1080));
    if (outputCanvas.width !== targetWidth || outputCanvas.height !== targetHeight) {
      outputCanvas.width = targetWidth;
      outputCanvas.height = targetHeight;
    }
    outCtx.imageSmoothingEnabled = true;
    outCtx.imageSmoothingQuality = 'high';
  }

  function renderFrame() {
    if (video.readyState < 2 || video.videoWidth <= 0) return;

    if (targetWidth !== video.videoWidth || targetHeight !== video.videoHeight) {
      resize(video.videoWidth, video.videoHeight);
    }

    sampleCtx.drawImage(video, 0, 0, MASK_W, MASK_H);
    const pixels = sampleCtx.getImageData(0, 0, MASK_W, MASK_H).data;

    visited.fill(0);
    maskBg.fill(0);

    for (let i = 0; i < PIXEL_COUNT; i++) {
      const o = i * 4;
      const r = pixels[o];
      const g = pixels[o + 1];
      const b = pixels[o + 2];
      const maxc = r > g ? (r > b ? r : b) : g > b ? g : b;
      const minc = r < g ? (r < b ? r : b) : g < b ? g : b;
      const sat = maxc - minc;
      const lum = ((r + g + b) / 3) | 0;
      lumArr[i] = lum;
      isBg[i] = minc >= 186 && sat <= 38 && lum <= 253 && b >= r - 4 ? 1 : 0;
    }

    let head = 0;
    let tail = 0;
    const seed = (idx) => {
      if (!visited[idx] && isBg[idx]) {
        visited[idx] = 1;
        queue[tail++] = idx;
      }
    };

    for (let x = 0; x < MASK_W; x++) {
      seed(x);
      seed((MASK_H - 1) * MASK_W + x);
    }
    for (let y = 0; y < MASK_H; y++) {
      seed(y * MASK_W);
      seed(y * MASK_W + MASK_W - 1);
    }

    while (head < tail) {
      const idx = queue[head++];
      maskBg[idx] = 1;
      const x = idx % MASK_W;
      const y = (idx / MASK_W) | 0;
      const currL = lumArr[idx];

      if (x > 0) {
        const n = idx - 1;
        if (!visited[n] && isBg[n] && Math.abs(lumArr[n] - currL) <= 13) {
          visited[n] = 1;
          queue[tail++] = n;
        }
      }
      if (x + 1 < MASK_W) {
        const n = idx + 1;
        if (!visited[n] && isBg[n] && Math.abs(lumArr[n] - currL) <= 13) {
          visited[n] = 1;
          queue[tail++] = n;
        }
      }
      if (y > 0) {
        const n = idx - MASK_W;
        if (!visited[n] && isBg[n] && Math.abs(lumArr[n] - currL) <= 13) {
          visited[n] = 1;
          queue[tail++] = n;
        }
      }
      if (y + 1 < MASK_H) {
        const n = idx + MASK_W;
        if (!visited[n] && isBg[n] && Math.abs(lumArr[n] - currL) <= 13) {
          visited[n] = 1;
          queue[tail++] = n;
        }
      }
    }

    // Crisp 1-pixel perimeter anti-aliasing only; interior foreground keeps exact alpha = 255
    const maskPixels = maskImageData.data;
    for (let y = 0; y < MASK_H; y++) {
      const row = y * MASK_W;
      for (let x = 0; x < MASK_W; x++) {
        const i = row + x;
        const isBackground = maskBg[i] === 1;
        let baseAlpha;

        if (!isBackground) {
          const touchBg =
            (x > 0 && maskBg[i - 1]) ||
            (x + 1 < MASK_W && maskBg[i + 1]) ||
            (y > 0 && maskBg[i - MASK_W]) ||
            (y + 1 < MASK_H && maskBg[i + MASK_W]);
          baseAlpha = touchBg ? 196 : 255;
        } else {
          const touchFg =
            (x > 0 && !maskBg[i - 1]) ||
            (x + 1 < MASK_W && !maskBg[i + 1]) ||
            (y > 0 && !maskBg[i - MASK_W]) ||
            (y + 1 < MASK_H && !maskBg[i + MASK_W]);
          baseAlpha = touchFg ? 48 : 0;
        }

        const alpha = Math.max(0, Math.min(255, (baseAlpha * edgeFactors[i]) | 0));
        const o = i * 4;
        maskPixels[o] = 255;
        maskPixels[o + 1] = 255;
        maskPixels[o + 2] = 255;
        maskPixels[o + 3] = alpha;
      }
    }

    maskCtx.putImageData(maskImageData, 0, 0);

    // Draw full native 1920x1080 video 1:1 clipped to the clean unblurred alpha mask
    outCtx.globalCompositeOperation = 'source-over';
    outCtx.clearRect(0, 0, targetWidth, targetHeight);
    outCtx.drawImage(maskCanvas, 0, 0, targetWidth, targetHeight);
    outCtx.globalCompositeOperation = 'source-in';
    outCtx.drawImage(video, 0, 0, targetWidth, targetHeight);
    outCtx.globalCompositeOperation = 'source-over';
  }

  return { resize, renderFrame };
}
