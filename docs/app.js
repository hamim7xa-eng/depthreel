// DepthReel browser demo — 100% client-side depth-map conversion.
//
// Model: onnx-community/depth-anything-v2-small (Depth Anything V2 Small,
// Apache-2.0) via Transformers.js. The depth-estimation pipeline returns
// { predicted_depth: Tensor dims [H, W] float32, depth: RawImage 1-channel }.
// predicted_depth values are relative depth where BIGGER = NEARER, so after
// normalization near surfaces are white and far surfaces black — the same
// convention as the DepthReel CLI (see core.py: normalize_depth).
//
// Video flow (two passes, mirroring the CLI):
//   Pass 1: seek frame-by-frame at the chosen fps, run inference, store each
//           frame as a compact Uint8Array normalized by its own 2–98
//           percentile range, and remember that range.
//   Smooth: median-filter the per-frame (lo, hi) ranges over a ~0.5s window
//           (core.py: smooth_ranges) so brightness doesn't flicker.
//   Pass 2: remap stored frames through the smoothed ranges onto the output
//           canvas and record with MediaRecorder (WebM; browsers cannot
//           encode MP4 through MediaRecorder — the CLI produces MP4).
// Recording plays frames back in real time (<= 15s), which is the reliable
// cross-browser approach; faster-than-realtime encoding would need WebCodecs
// plus a WebM muxer and is deliberately out of scope for this static demo.

const CDN_PINNED = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2";
const CDN_LATEST = "https://cdn.jsdelivr.net/npm/@huggingface/transformers";
const MODEL_ID = "onnx-community/depth-anything-v2-small";

const MAX_DURATION_S = 15;      // demo cap, shown in the UI
const MAX_OUTPUT_SIDE = 854;    // demo cap, shown in the UI
const MAX_MODEL_SIDE = 518;     // 37 * 14, Depth Anything V2 native size (CLI default)
const PATCH = 14;

const $ = (id) => document.getElementById(id);
const els = {
  dropzone: $("dropzone"), fileInput: $("file-input"), fileInfo: $("file-info"),
  previewCard: $("preview-card"), controlsCard: $("controls-card"),
  srcVideo: $("src-video"), srcImage: $("src-image"),
  outCanvas: $("out-canvas"), outVideo: $("out-video"), outImage: $("out-image"),
  outPlaceholder: $("out-placeholder"),
  fps: $("fps"), fpsLabel: $("fps-label"), invert: $("invert"),
  convert: $("convert"), cancel: $("cancel"), download: $("download"),
  formatNote: $("format-note"),
  progressWrap: $("progress-wrap"), progressBar: $("progress-bar"),
  progressText: $("progress-text"), status: $("status"), error: $("error"),
};

const state = {
  file: null, kind: null, objectUrl: null, downloadUrl: null,
  estimator: null, deviceLabel: null, busy: false, cancelled: false,
};

// ---------------------------------------------------------------------------
// Small helpers (pure; percentile/median mirror core.py)
// ---------------------------------------------------------------------------

function modelInputSize(w, h) {
  const scale = Math.min(1, MAX_MODEL_SIDE / Math.max(w, h));
  const snap = (v) => Math.max(PATCH, Math.round((v * scale) / PATCH) * PATCH);
  return [snap(w), snap(h)];
}

function outputSize(w, h) {
  const scale = Math.min(1, MAX_OUTPUT_SIDE / Math.max(w, h));
  const even = (v) => Math.max(2, Math.round(v * scale) - (Math.round(v * scale) % 2));
  return [even(w), even(h)];
}

function percentileRange(data, loPct = 2, hiPct = 98) {
  // Sample at most ~50k values so sorting stays cheap on every frame.
  const stride = Math.max(1, Math.floor(data.length / 50000));
  const sample = [];
  for (let i = 0; i < data.length; i += stride) sample.push(data[i]);
  sample.sort((a, b) => a - b);
  const at = (p) => sample[Math.min(sample.length - 1, Math.floor((p / 100) * sample.length))];
  return [at(loPct), at(hiPct)];
}

function medianFilter1d(values, window) {
  const n = values.length;
  if (n === 0 || window <= 1) return values.slice();
  if (window % 2 === 0) window += 1;
  window = Math.min(window, n % 2 === 1 ? n : n - 1);
  if (window <= 1) return values.slice();
  const pad = Math.floor(window / 2);
  const out = new Array(n);
  for (let i = 0; i < n; i++) {
    const slice = [];
    for (let j = i - pad; j <= i + pad; j++) {
      slice.push(values[Math.min(n - 1, Math.max(0, j))]);
    }
    slice.sort((a, b) => a - b);
    out[i] = slice[Math.floor(slice.length / 2)];
  }
  return out;
}

function smoothRanges(los, his, fps) {
  const window = Math.max(1, Math.round(fps * 0.5)); // ~0.5s, as in core.py
  const loS = medianFilter1d(los, window);
  const hiS = medianFilter1d(his, window);
  for (let i = 0; i < hiS.length; i++) hiS[i] = Math.max(hiS[i], loS[i] + 0.1);
  return [loS, hiS];
}

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const fmtTime = (s) => (s < 90 ? `${Math.ceil(s)}s` : `${Math.floor(s / 60)}m ${Math.ceil(s % 60)}s`);

// ---------------------------------------------------------------------------
// UI plumbing
// ---------------------------------------------------------------------------

function setStatus(msg) { els.status.textContent = msg || ""; }
function setError(msg) {
  els.error.hidden = !msg;
  els.error.textContent = msg || "";
}
function setProgress(fraction, text) {
  els.progressWrap.hidden = fraction === null;
  if (fraction !== null) {
    els.progressBar.style.width = `${Math.round(clamp01(fraction) * 100)}%`;
    els.progressText.textContent = text || "";
  }
}
function setBusy(busy) {
  state.busy = busy;
  els.convert.disabled = busy || !state.file;
  els.cancel.hidden = !busy;
  els.fps.disabled = busy;
  els.invert.disabled = busy;
}

function resetOutput() {
  if (state.downloadUrl) URL.revokeObjectURL(state.downloadUrl);
  state.downloadUrl = null;
  els.download.hidden = true;
  els.outVideo.hidden = true;
  els.outImage.hidden = true;
  els.outCanvas.hidden = true;
  els.outPlaceholder.hidden = false;
  setProgress(null);
  setError("");
  setStatus("");
}

function acceptFile(file) {
  if (!file) return;
  const isVideo = file.type.startsWith("video/");
  const isImage = file.type.startsWith("image/");
  if (!isVideo && !isImage) {
    setError(`"${file.name}" doesn't look like a video or image file. Try an MP4/WebM video or a JPG/PNG image.`);
    return;
  }
  if (state.objectUrl) URL.revokeObjectURL(state.objectUrl);
  state.file = file;
  state.kind = isVideo ? "video" : "image";
  state.objectUrl = URL.createObjectURL(file);
  resetOutput();

  els.fileInfo.hidden = false;
  els.fileInfo.textContent = `${file.name} · ${(file.size / 1048576).toFixed(1)} MB`;
  els.previewCard.hidden = false;
  els.controlsCard.hidden = false;
  els.srcVideo.hidden = !isVideo;
  els.srcImage.hidden = isVideo;
  els.fpsLabel.style.display = isVideo ? "" : "none";
  els.formatNote.style.display = isVideo ? "" : "none";
  els.convert.textContent = isVideo ? "Convert to depth map" : "Make depth map (PNG)";

  if (isVideo) {
    els.srcVideo.src = state.objectUrl;
    els.srcVideo.onloadedmetadata = () => {
      const v = els.srcVideo;
      const capped = v.duration > MAX_DURATION_S;
      setStatus(
        `${v.videoWidth}×${v.videoHeight} · ${v.duration.toFixed(1)}s` +
        (capped ? ` — demo will convert the first ${MAX_DURATION_S}s` : "")
      );
    };
    els.srcVideo.onerror = () =>
      setError("Your browser couldn't decode this video. Try an MP4 (H.264) or WebM file, or use the DepthReel CLI.");
  } else {
    els.srcImage.src = state.objectUrl;
    els.srcImage.onload = () =>
      setStatus(`${els.srcImage.naturalWidth}×${els.srcImage.naturalHeight} image`);
    els.srcImage.onerror = () =>
      setError("Your browser couldn't decode this image. Try a JPG or PNG file.");
  }
  setBusy(false);
}

els.dropzone.addEventListener("click", () => els.fileInput.click());
els.dropzone.addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") { e.preventDefault(); els.fileInput.click(); }
});
els.fileInput.addEventListener("change", () => acceptFile(els.fileInput.files[0]));
for (const ev of ["dragenter", "dragover"]) {
  els.dropzone.addEventListener(ev, (e) => { e.preventDefault(); els.dropzone.classList.add("dragging"); });
}
for (const ev of ["dragleave", "drop"]) {
  els.dropzone.addEventListener(ev, (e) => { e.preventDefault(); els.dropzone.classList.remove("dragging"); });
}
els.dropzone.addEventListener("drop", (e) => acceptFile(e.dataTransfer.files[0]));
els.cancel.addEventListener("click", () => {
  state.cancelled = true;
  setStatus("Cancelling…");
});

// ---------------------------------------------------------------------------
// Model loading (WebGPU -> WASM fallback, download progress)
// ---------------------------------------------------------------------------

async function loadLibrary() {
  try {
    return await import(CDN_PINNED);
  } catch {
    return import(CDN_LATEST); // pinned build unreachable: fall back to latest
  }
}

function onModelProgress(info) {
  // progress_callback events: initiate/download/progress/done/ready,
  // plus an aggregate progress_total in v4.
  if (info.status === "progress_total" && typeof info.progress === "number") {
    setProgress(info.progress / 100, `Downloading model… ${Math.round(info.progress)}% (one time, then cached)`);
  } else if (info.status === "progress" && typeof info.progress === "number") {
    setProgress(info.progress / 100, `Downloading model… ${Math.round(info.progress)}% (one time, then cached)`);
  } else if (info.status === "initiate") {
    setProgress(0, "Downloading model… (one time, then cached)");
  }
}

async function getEstimator() {
  if (state.estimator) return state.estimator;
  const { pipeline, RawImage } = await loadLibrary();
  state.RawImage = RawImage;

  let useWebGPU = false;
  let shaderF16 = false;
  try {
    if (navigator.gpu) {
      const adapter = await navigator.gpu.requestAdapter();
      if (adapter) {
        useWebGPU = true;
        shaderF16 = adapter.features.has("shader-f16");
      }
    }
  } catch { useWebGPU = false; }

  const attempts = [];
  if (useWebGPU) {
    // fp16 on WebGPU (needs shader-f16); q8 keeps the download ~25 MB otherwise.
    attempts.push({ device: "webgpu", dtype: shaderF16 ? "fp16" : "q8", label: "WebGPU (GPU)" });
  }
  attempts.push({ device: "wasm", dtype: "q8", label: "WebAssembly (CPU — slower)" });

  let lastError = null;
  for (const attempt of attempts) {
    try {
      setStatus(`Loading depth model on ${attempt.label}…`);
      state.estimator = await pipeline("depth-estimation", MODEL_ID, {
        device: attempt.device,
        dtype: attempt.dtype,
        progress_callback: onModelProgress,
      });
      state.deviceLabel = attempt.label;
      if (!useWebGPU || attempt.device === "wasm") {
        setStatus("WebGPU isn't available here, so this runs on CPU (WebAssembly) — it works, just slower. Chrome/Edge are fastest.");
      }
      return state.estimator;
    } catch (err) {
      lastError = err;
      state.estimator = null;
      if (attempt.device === "webgpu") {
        setStatus("WebGPU failed to start — falling back to WebAssembly (CPU)…");
      }
    }
  }
  throw new Error(
    "Couldn't load the depth model. Check your internet connection (the model downloads from Hugging Face on first use) and try again. " +
    `Details: ${lastError && lastError.message ? lastError.message : lastError}`
  );
}

// ---------------------------------------------------------------------------
// Inference for one frame drawn on a canvas
// ---------------------------------------------------------------------------

async function depthForCanvas(canvas) {
  const estimator = await getEstimator();
  const input = state.RawImage.fromCanvas(canvas);
  const { predicted_depth } = await estimator(input);
  const [h, w] = predicted_depth.dims;
  const data = predicted_depth.data; // Float32Array, bigger = nearer
  const [lo, hi] = percentileRange(data);
  const range = Math.max(hi - lo, 1e-6);
  const u8 = new Uint8Array(w * h);
  for (let i = 0; i < data.length; i++) {
    u8[i] = Math.round(clamp01((data[i] - lo) / range) * 255);
  }
  return { u8, w, h, lo, hi };
}

// Render a stored frame through (possibly smoothed) lo/hi onto a canvas.
function renderFrame(frame, loS, hiS, invert, outCtx, outW, outH, scratch) {
  const { u8, w, h, lo, hi } = frame;
  if (scratch.canvas.width !== w || scratch.canvas.height !== h) {
    scratch.canvas.width = w;
    scratch.canvas.height = h;
  }
  const img = scratch.ctx.createImageData(w, h);
  const px = img.data;
  const scale = (hi - lo) / Math.max(hiS - loS, 1e-6);
  const offset = (lo - loS) / Math.max(hiS - loS, 1e-6);
  for (let i = 0; i < u8.length; i++) {
    let v = clamp01((u8[i] / 255) * scale + offset);
    if (invert) v = 1 - v;
    const g = Math.round(v * 255);
    const j = i * 4;
    px[j] = g; px[j + 1] = g; px[j + 2] = g; px[j + 3] = 255;
  }
  scratch.ctx.putImageData(img, 0, 0);
  outCtx.imageSmoothingEnabled = true;
  outCtx.imageSmoothingQuality = "high";
  outCtx.drawImage(scratch.canvas, 0, 0, outW, outH);
}

function makeScratch() {
  const canvas = document.createElement("canvas");
  return { canvas, ctx: canvas.getContext("2d") };
}

// ---------------------------------------------------------------------------
// Image mode
// ---------------------------------------------------------------------------

async function convertImage() {
  const img = els.srcImage;
  await img.decode();
  const [mw, mh] = modelInputSize(img.naturalWidth, img.naturalHeight);
  const [ow, oh] = outputSize(img.naturalWidth, img.naturalHeight);
  const inCanvas = document.createElement("canvas");
  inCanvas.width = mw; inCanvas.height = mh;
  inCanvas.getContext("2d").drawImage(img, 0, 0, mw, mh);

  setStatus("Estimating depth…");
  const frame = await depthForCanvas(inCanvas);
  if (state.cancelled) throw new Error("cancelled");

  const out = els.outCanvas;
  out.width = ow; out.height = oh;
  renderFrame(frame, frame.lo, frame.hi, els.invert.checked,
              out.getContext("2d"), ow, oh, makeScratch());
  out.hidden = false;
  els.outPlaceholder.hidden = true;

  const blob = await new Promise((res) => out.toBlob(res, "image/png"));
  if (!blob) throw new Error("Couldn't create the PNG. Try a smaller image.");
  state.downloadUrl = URL.createObjectURL(blob);
  els.outImage.src = state.downloadUrl;
  els.outImage.hidden = false;
  out.hidden = true;
  els.download.href = state.downloadUrl;
  els.download.download = `${baseName()}-depth.png`;
  els.download.textContent = "⬇ Download depth PNG";
  els.download.hidden = false;
  setStatus(`Done on ${state.deviceLabel}. White = ${els.invert.checked ? "far" : "near"}.`);
}

// ---------------------------------------------------------------------------
// Video mode
// ---------------------------------------------------------------------------

function baseName() {
  return (state.file ? state.file.name.replace(/\.[^.]+$/, "") : "depthreel") || "depthreel";
}

function seekTo(video, time) {
  return new Promise((resolve, reject) => {
    let done = false;
    const finish = (fn, arg) => { if (!done) { done = true; cleanup(); fn(arg); } };
    const onSeeked = () => finish(resolve);
    const onError = () => finish(reject, new Error("Video seeking failed — this file may use a codec your browser can't decode. Try MP4 (H.264) or WebM."));
    const timer = setTimeout(() => finish(resolve), 4000); // never hang forever
    const cleanup = () => {
      clearTimeout(timer);
      video.removeEventListener("seeked", onSeeked);
      video.removeEventListener("error", onError);
    };
    video.addEventListener("seeked", onSeeked);
    video.addEventListener("error", onError);
    video.currentTime = time;
  });
}

function pickMimeType() {
  if (typeof MediaRecorder === "undefined") return null;
  const candidates = [
    "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm",
    "video/mp4", // some Safari versions; bonus if available
  ];
  return candidates.find((t) => MediaRecorder.isTypeSupported(t)) || null;
}

async function convertVideo() {
  const video = els.srcVideo;
  if (video.readyState < 1) {
    await new Promise((res, rej) => {
      video.addEventListener("loadedmetadata", res, { once: true });
      video.addEventListener("error", () => rej(new Error("Couldn't read this video. Try MP4 (H.264) or WebM.")), { once: true });
    });
  }
  video.pause();
  const fps = parseInt(els.fps.value, 10);
  const duration = Math.min(video.duration || 0, MAX_DURATION_S);
  if (!isFinite(duration) || duration <= 0) {
    throw new Error("Couldn't read the video duration. Try a different file (MP4/WebM).");
  }
  const totalFrames = Math.max(1, Math.floor(duration * fps));
  const [mw, mh] = modelInputSize(video.videoWidth, video.videoHeight);
  const [ow, oh] = outputSize(video.videoWidth, video.videoHeight);

  const inCanvas = document.createElement("canvas");
  inCanvas.width = mw; inCanvas.height = mh;
  const inCtx = inCanvas.getContext("2d", { willReadFrequently: true });

  // Warm up the model first so download progress isn't mixed with frame ETA.
  await getEstimator();
  if (state.cancelled) throw new Error("cancelled");

  // ---- Pass 1: inference per frame ----
  const frames = [];
  const los = [], his = [];
  const started = performance.now();
  for (let i = 0; i < totalFrames; i++) {
    if (state.cancelled) throw new Error("cancelled");
    await seekTo(video, Math.min(i / fps, Math.max(0, duration - 0.001)));
    inCtx.drawImage(video, 0, 0, mw, mh);
    const frame = await depthForCanvas(inCanvas);
    frames.push(frame); los.push(frame.lo); his.push(frame.hi);
    const done = i + 1;
    const elapsed = (performance.now() - started) / 1000;
    const eta = done > 0 ? (elapsed / done) * (totalFrames - done) : 0;
    setProgress(done / totalFrames,
      `Frame ${done} / ${totalFrames} · ${state.deviceLabel} · ETA ${fmtTime(eta)}`);
    if (done === 1 || done % 5 === 0) {
      // Live preview of the latest frame.
      const out = els.outCanvas;
      out.width = ow; out.height = oh;
      renderFrame(frame, frame.lo, frame.hi, els.invert.checked,
                  out.getContext("2d"), ow, oh, makeScratch());
      out.hidden = false;
      els.outPlaceholder.hidden = true;
    }
  }

  // ---- Temporal smoothing (anti-flicker), same approach as the CLI ----
  const [loS, hiS] = smoothRanges(los, his, fps);

  // ---- Pass 2: record smoothed frames to WebM in real time ----
  const mimeType = pickMimeType();
  if (!mimeType) {
    throw new Error("This browser can't record video (MediaRecorder unavailable). Try Chrome/Edge, or use the DepthReel CLI for MP4.");
  }
  const out = els.outCanvas;
  out.width = ow; out.height = oh;
  const outCtx = out.getContext("2d");
  const scratch = makeScratch();
  const stream = out.captureStream(0);
  const track = stream.getVideoTracks()[0];
  const manualFrames = track && typeof track.requestFrame === "function";
  const recorder = new MediaRecorder(stream, {
    mimeType, videoBitsPerSecond: 8_000_000,
  });
  const chunks = [];
  recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const stopped = new Promise((res) => { recorder.onstop = res; });

  setStatus(`Encoding ${totalFrames} frames to ${mimeType.includes("mp4") ? "MP4" : "WebM"} (plays back in real time, ~${fmtTime(duration)})…`);
  recorder.start(250);
  const frameMs = 1000 / fps;
  let nextAt = performance.now();
  for (let i = 0; i < frames.length; i++) {
    if (state.cancelled) { recorder.stop(); await stopped; throw new Error("cancelled"); }
    renderFrame(frames[i], loS[i], hiS[i], els.invert.checked, outCtx, ow, oh, scratch);
    if (manualFrames) track.requestFrame();
    setProgress((i + 1) / frames.length, `Encoding frame ${i + 1} / ${frames.length}`);
    nextAt += frameMs;
    const wait = nextAt - performance.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    else nextAt = performance.now(); // fell behind: resync rather than burst
  }
  // Hold the last frame for one interval so it isn't clipped.
  await new Promise((r) => setTimeout(r, frameMs));
  recorder.stop();
  await stopped;
  stream.getTracks().forEach((t) => t.stop());

  const ext = mimeType.includes("mp4") ? "mp4" : "webm";
  const blob = new Blob(chunks, { type: mimeType.split(";")[0] });
  if (!blob.size) throw new Error("Recording produced an empty file. Try Chrome/Edge, or the DepthReel CLI.");
  state.downloadUrl = URL.createObjectURL(blob);
  els.outVideo.src = state.downloadUrl;
  els.outVideo.hidden = false;
  out.hidden = true;
  els.download.href = state.downloadUrl;
  els.download.download = `${baseName()}-depth.${ext}`;
  els.download.textContent = `⬇ Download depth ${ext.toUpperCase()} (${(blob.size / 1048576).toFixed(1)} MB)`;
  els.download.hidden = false;
  setProgress(1, `Done — ${totalFrames} frames at ${fps} fps, ${ow}×${oh}`);
  setStatus(`Done on ${state.deviceLabel}. White = ${els.invert.checked ? "far" : "near"}. ` +
            (ext === "webm" ? "Need MP4/full length? The CLI does that free." : ""));
}

// ---------------------------------------------------------------------------
// Convert button
// ---------------------------------------------------------------------------

els.convert.addEventListener("click", async () => {
  if (!state.file || state.busy) return;
  state.cancelled = false;
  resetOutput();
  setBusy(true);
  try {
    if (state.kind === "image") await convertImage();
    else await convertVideo();
  } catch (err) {
    if (err && err.message === "cancelled") {
      setStatus("Cancelled. Your file is untouched — convert again whenever you're ready.");
      setProgress(null);
    } else {
      console.error(err);
      setError(err && err.message ? err.message : String(err));
      setProgress(null);
    }
  } finally {
    setBusy(false);
  }
});
