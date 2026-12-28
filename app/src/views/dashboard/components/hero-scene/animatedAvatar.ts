export interface AvatarLoadCandidate {
  url: string;
  useCors: boolean;
}

export interface AnimatedAvatarPlayer {
  readonly frameCount: number;
  readonly canvas: HTMLCanvasElement;
  update: (dt: number, onFrame: () => void) => void;
  dispose: () => void;
}

interface DecodedAvatarFrame {
  displayWidth?: number;
  displayHeight?: number;
  codedWidth?: number;
  codedHeight?: number;
  duration?: number | null;
  close: () => void;
}

interface WebCodecsImageDecoder {
  tracks: {
    ready: Promise<void>;
    selectedTrack: { frameCount: number } | null;
  };
  decode: (options?: { frameIndex?: number }) => Promise<{ image: DecodedAvatarFrame }>;
  close: () => void;
}

interface WebCodecsImageDecoderCtor {
  new (init: { data: ArrayBuffer; type: string }): WebCodecsImageDecoder;
  isTypeSupported?: (type: string) => Promise<boolean>;
}

interface WebpFrameMeta {
  x: number;
  y: number;
  w: number;
  h: number;
  durationSec: number;
  disposeToBackground: boolean;
  noBlend: boolean;
  payload: Uint8Array;
}

interface ParsedAnimatedWebp {
  canvasW: number;
  canvasH: number;
  frames: WebpFrameMeta[];
}

const DEFAULT_FRAME_DUR_SEC = 1 / 15;
const MIN_FRAME_DUR_SEC = 1 / 15;
const MAX_FRAME_DUR_SEC = 1.0;

function inferMimeTypeFromUrl(url: string): string {
  const clean = url.split("?")[0].toLowerCase();
  if (clean.endsWith(".webp")) return "image/webp";
  if (clean.endsWith(".gif")) return "image/gif";
  if (clean.endsWith(".png")) return "image/png";
  if (clean.endsWith(".jpg") || clean.endsWith(".jpeg")) return "image/jpeg";
  return "image/webp";
}

function clampDurationMs(durationMs: number): number {
  if (!Number.isFinite(durationMs) || durationMs <= 0) {
    return DEFAULT_FRAME_DUR_SEC;
  }
  return Math.min(MAX_FRAME_DUR_SEC, Math.max(MIN_FRAME_DUR_SEC, durationMs / 1000));
}

function clampDurationUs(durationUs: number | null | undefined): number {
  if (!durationUs || !Number.isFinite(durationUs) || durationUs <= 0) {
    return DEFAULT_FRAME_DUR_SEC;
  }
  return Math.min(MAX_FRAME_DUR_SEC, Math.max(MIN_FRAME_DUR_SEC, durationUs / 1_000_000));
}

function readFourCC(bytes: Uint8Array, offset: number): string {
  return String.fromCharCode(
    bytes[offset],
    bytes[offset + 1],
    bytes[offset + 2],
    bytes[offset + 3]
  );
}

function writeFourCC(bytes: Uint8Array, offset: number, code: string): void {
  bytes[offset] = code.charCodeAt(0);
  bytes[offset + 1] = code.charCodeAt(1);
  bytes[offset + 2] = code.charCodeAt(2);
  bytes[offset + 3] = code.charCodeAt(3);
}

function readUint24LE(bytes: Uint8Array, offset: number): number {
  return bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16);
}

function writeUint24LE(bytes: Uint8Array, offset: number, value: number): void {
  bytes[offset] = value & 0xff;
  bytes[offset + 1] = (value >> 8) & 0xff;
  bytes[offset + 2] = (value >> 16) & 0xff;
}

function writeCoverToOutputCanvas(
  source: CanvasImageSource,
  sw: number,
  sh: number,
  outputCanvas: HTMLCanvasElement,
  outputCtx: CanvasRenderingContext2D
): boolean {
  if (sw <= 0 || sh <= 0) return false;
  const size = outputCanvas.width;
  const scale = Math.max(size / sw, size / sh);
  const dw = sw * scale;
  const dh = sh * scale;
  outputCtx.clearRect(0, 0, size, size);
  outputCtx.drawImage(source, (size - dw) / 2, (size - dh) / 2, dw, dh);
  return true;
}

function parseAnimatedWebp(bytes: Uint8Array): ParsedAnimatedWebp | null {
  if (bytes.length < 12) return null;
  if (readFourCC(bytes, 0) !== "RIFF" || readFourCC(bytes, 8) !== "WEBP") {
    return null;
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let canvasW = 0;
  let canvasH = 0;
  const frames: WebpFrameMeta[] = [];

  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const fourcc = readFourCC(bytes, offset);
    const size = view.getUint32(offset + 4, true);
    const dataStart = offset + 8;
    const dataEnd = dataStart + size;
    if (dataEnd > bytes.length) break;

    if (fourcc === "VP8X" && size >= 10) {
      canvasW = 1 + readUint24LE(bytes, dataStart + 4);
      canvasH = 1 + readUint24LE(bytes, dataStart + 7);
    } else if (fourcc === "ANMF" && size > 16) {
      const x = readUint24LE(bytes, dataStart) * 2;
      const y = readUint24LE(bytes, dataStart + 3) * 2;
      const w = 1 + readUint24LE(bytes, dataStart + 6);
      const h = 1 + readUint24LE(bytes, dataStart + 9);
      const durationSec = clampDurationMs(readUint24LE(bytes, dataStart + 12));
      const flags = bytes[dataStart + 15];
      frames.push({
        x,
        y,
        w,
        h,
        durationSec,
        disposeToBackground: (flags & 0x01) !== 0,
        noBlend: (flags & 0x02) !== 0,
        payload: bytes.subarray(dataStart + 16, dataEnd),
      });
    }

    offset = dataEnd + (size & 1);
  }

  if (canvasW <= 0 || canvasH <= 0 || frames.length <= 1) {
    return null;
  }
  return { canvasW, canvasH, frames };
}

function buildStandaloneFrameWebpBlob(frame: WebpFrameMeta): Blob {
  const firstChunk = frame.payload.byteLength >= 4 ? readFourCC(frame.payload, 0) : "";
  const needsVp8x = firstChunk === "ALPH" || (firstChunk !== "VP8 " && firstChunk !== "VP8L");
  const paddedPayloadLen = frame.payload.byteLength + (frame.payload.byteLength & 1);
  const vp8xLen = needsVp8x ? 18 : 0;
  const totalLen = 12 + vp8xLen + paddedPayloadLen;
  const riffSize = 4 + vp8xLen + paddedPayloadLen;

  const out = new Uint8Array(totalLen);
  const outView = new DataView(out.buffer);

  writeFourCC(out, 0, "RIFF");
  outView.setUint32(4, riffSize, true);
  writeFourCC(out, 8, "WEBP");

  if (needsVp8x) {
    writeFourCC(out, 12, "VP8X");
    outView.setUint32(16, 10, true);
    // Single-frame alpha flag ONLY (0x10); never animation flag (0x02)
    out[20] = 0x10;
    out[21] = 0;
    out[22] = 0;
    out[23] = 0;
    writeUint24LE(out, 24, Math.max(0, frame.w - 1));
    writeUint24LE(out, 27, Math.max(0, frame.h - 1));
  }

  out.set(frame.payload, 12 + vp8xLen);
  return new Blob([out], { type: "image/webp" });
}

async function createImageDecoderPlayer(
  buffer: ArrayBuffer,
  mimeType: string,
  isCancelled: () => boolean,
  outputSize: number
): Promise<
  { status: "ok"; player: AnimatedAvatarPlayer } | { status: "static" } | { status: "unsupported" }
> {
  const DecoderCtor = (window as unknown as { ImageDecoder?: WebCodecsImageDecoderCtor })
    .ImageDecoder;
  if (!DecoderCtor) return { status: "unsupported" };

  let decoder: WebCodecsImageDecoder | null = null;
  try {
    if (DecoderCtor.isTypeSupported) {
      const supported = await DecoderCtor.isTypeSupported(mimeType);
      if (!supported) return { status: "unsupported" };
    }
    if (isCancelled()) return { status: "static" };

    decoder = new DecoderCtor({ data: buffer, type: mimeType });
    await decoder.tracks.ready;
    if (isCancelled()) {
      decoder.close();
      return { status: "static" };
    }

    const frameCount = decoder.tracks.selectedTrack?.frameCount ?? 1;
    if (frameCount <= 1) {
      decoder.close();
      return { status: "static" };
    }

    const outputCanvas = document.createElement("canvas");
    outputCanvas.width = outputSize;
    outputCanvas.height = outputSize;
    const outputCtx = outputCanvas.getContext("2d");
    if (!outputCtx) {
      decoder.close();
      return { status: "unsupported" };
    }

    const first = await decoder.decode({ frameIndex: 0 });
    let initialDur = DEFAULT_FRAME_DUR_SEC;
    try {
      if (isCancelled()) {
        decoder.close();
        return { status: "static" };
      }
      const fw = first.image.displayWidth || first.image.codedWidth || 0;
      const fh = first.image.displayHeight || first.image.codedHeight || 0;
      if (
        !writeCoverToOutputCanvas(
          first.image as unknown as CanvasImageSource,
          fw,
          fh,
          outputCanvas,
          outputCtx
        )
      ) {
        decoder.close();
        return { status: "unsupported" };
      }
      initialDur = clampDurationUs(first.image.duration);
    } finally {
      first.image.close();
    }

    const activeDecoder = decoder;
    decoder = null;
    let frameIdx = 0;
    let elapsed = 0;
    let frameDur = initialDur;
    let decoding = false;
    let disposed = false;

    return {
      status: "ok",
      player: {
        frameCount,
        canvas: outputCanvas,
        update(dt, onFrame) {
          if (disposed || isCancelled() || decoding) return;
          elapsed += dt;
          if (elapsed < frameDur) return;

          elapsed = Math.min(elapsed - frameDur, frameDur);
          frameIdx = (frameIdx + 1) % frameCount;
          decoding = true;

          void activeDecoder
            .decode({ frameIndex: frameIdx })
            .then((res) => {
              try {
                if (disposed || isCancelled()) return;
                const fw = res.image.displayWidth || res.image.codedWidth || 0;
                const fh = res.image.displayHeight || res.image.codedHeight || 0;
                if (
                  writeCoverToOutputCanvas(
                    res.image as unknown as CanvasImageSource,
                    fw,
                    fh,
                    outputCanvas,
                    outputCtx
                  )
                ) {
                  frameDur = clampDurationUs(res.image.duration);
                  onFrame();
                }
              } finally {
                res.image.close();
              }
            })
            .catch(() => {
              // skip transient decode glitch without locking loop
            })
            .finally(() => {
              decoding = false;
            });
        },
        dispose() {
          disposed = true;
          try {
            activeDecoder.close();
          } catch {
            // ignore close errors on already closed decoder
          }
        },
      },
    };
  } catch {
    if (decoder) {
      try {
        decoder.close();
      } catch {
        // ignore cleanup error
      }
    }
    return { status: "unsupported" };
  }
}

async function createWebpBitmapPlayer(
  buffer: ArrayBuffer,
  isCancelled: () => boolean,
  outputSize: number
): Promise<AnimatedAvatarPlayer | null> {
  if (typeof createImageBitmap !== "function") return null;

  const parsed = parseAnimatedWebp(new Uint8Array(buffer));
  if (!parsed) return null;

  const { canvasW, canvasH, frames } = parsed;
  const workCanvas = document.createElement("canvas");
  workCanvas.width = canvasW;
  workCanvas.height = canvasH;
  const workCtx = workCanvas.getContext("2d");

  const outputCanvas = document.createElement("canvas");
  outputCanvas.width = outputSize;
  outputCanvas.height = outputSize;
  const outputCtx = outputCanvas.getContext("2d");

  if (!workCtx || !outputCtx) return null;

  let prevFrame: WebpFrameMeta | null = null;
  let frameIdx = 0;
  let elapsed = 0;
  let frameDur = frames[0].durationSec;
  let decoding = false;
  let disposed = false;

  const renderFrame = async (idx: number): Promise<boolean> => {
    const frame = frames[idx];
    const bmp = await createImageBitmap(buildStandaloneFrameWebpBlob(frame));
    try {
      if (disposed || isCancelled()) return false;
      if (idx === 0) {
        workCtx.clearRect(0, 0, canvasW, canvasH);
      } else if (prevFrame && prevFrame.disposeToBackground) {
        workCtx.clearRect(prevFrame.x, prevFrame.y, prevFrame.w, prevFrame.h);
      }
      if (frame.noBlend) {
        workCtx.clearRect(frame.x, frame.y, frame.w, frame.h);
      }
      workCtx.drawImage(bmp, frame.x, frame.y, frame.w, frame.h);
      prevFrame = frame;
      return writeCoverToOutputCanvas(workCanvas, canvasW, canvasH, outputCanvas, outputCtx);
    } finally {
      bmp.close();
    }
  };

  try {
    const firstOk = await renderFrame(0);
    if (!firstOk || disposed || isCancelled()) return null;
  } catch {
    return null;
  }

  return {
    frameCount: frames.length,
    canvas: outputCanvas,
    update(dt, onFrame) {
      if (disposed || isCancelled() || decoding) return;
      elapsed += dt;
      if (elapsed < frameDur) return;

      // Always step sequentially (0 -> 1 -> 2...) because ANMF delta frames depend on prior canvas state
      elapsed = Math.min(elapsed - frameDur, frameDur);
      frameIdx = (frameIdx + 1) % frames.length;
      decoding = true;

      void renderFrame(frameIdx)
        .then((ok) => {
          if (ok && !disposed && !isCancelled()) {
            frameDur = frames[frameIdx].durationSec;
            onFrame();
          }
        })
        .catch(() => {
          // skip transient frame decode error without locking loop
        })
        .finally(() => {
          decoding = false;
        });
    },
    dispose() {
      disposed = true;
      prevFrame = null;
    },
  };
}

export async function createAnimatedAvatarPlayer(
  candidates: AvatarLoadCandidate[],
  isCancelled: () => boolean,
  outputSize = 224
): Promise<AnimatedAvatarPlayer | null> {
  for (const { url, useCors } of candidates) {
    if (isCancelled()) return null;
    try {
      const res = await fetch(url, { mode: useCors ? "cors" : "same-origin" });
      if (!res.ok) continue;

      const rawType = (res.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
      const mimeType = rawType.startsWith("image/") ? rawType : inferMimeTypeFromUrl(url);
      const buffer = await res.arrayBuffer();
      if (isCancelled()) return null;

      const decoderResult = await createImageDecoderPlayer(
        buffer,
        mimeType,
        isCancelled,
        outputSize
      );
      if (decoderResult.status === "ok") {
        return decoderResult.player;
      }
      if (decoderResult.status === "static") {
        return null;
      }

      if (isCancelled()) return null;
      const bitmapPlayer = await createWebpBitmapPlayer(buffer, isCancelled, outputSize);
      if (bitmapPlayer) {
        return bitmapPlayer;
      }
    } catch {
      // try next candidate
    }
  }
  return null;
}
