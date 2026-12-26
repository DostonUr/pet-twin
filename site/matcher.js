// Runs in a worker, so the page stays responsive. The photo never leaves the device.
import * as ort from "./lib/ort.wasm.min.mjs";
ort.env.wasm.wasmPaths = new URL("./lib/", import.meta.url).href;
ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;

const S = 224, MEAN = [.485, .456, .406], STD = [.229, .224, .225];
let ready;
// Sizes in bytes, for the progress figure. Compressed downloads still report unpacked bytes here.
const MODEL_BYTES = 24451943, WASM_BYTES = 14848852;
async function get(u, as, bytes) {
  const r = await fetch(new URL(u, import.meta.url)); if (!r.ok) throw new Error(`${u}: ${r.status}`);
  if (!bytes || !r.body) return r[as]();
  const out = new Uint8Array(bytes), rd = r.body.getReader(); let n = 0, last = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; out.set(value, n); n += value.length;
    loaded[u] = n; const pc = Math.floor(100 * Object.values(loaded).reduce((a, b) => a + b, 0) / (MODEL_BYTES + WASM_BYTES)); if (pc !== last) postMessage({ type: "progress", percent: last = pc }); }
  if (n !== bytes) throw new Error(`${u}: incomplete download`);
  return out.buffer;
}
const loaded = {};
async function setup() {
  const [head, pets, buf, model, wasm] = await Promise.all([get("data/head.json", "json"), get("data/pets.json", "json"),
    get("data/vectors.bin", "arrayBuffer"), get("model/dinov2-small-q8.onnx", "arrayBuffer", MODEL_BYTES), get("lib/ort-wasm-simd-threaded.wasm", "arrayBuffer", WASM_BYTES)]);
  ort.env.wasm.wasmBinary = wasm;
  const session = await ort.InferenceSession.create(model, { executionProviders: ["wasm"] });
  return { head, pets, vectors: new Float32Array(buf), session };
}
const unit = v => { let n = 0; for (const x of v) n += x * x; n = Math.sqrt(n) || 1; return v.map(x => x / n); };
const softmax = z => { const m = Math.max(...z), e = z.map(x => Math.exp(x - m)), s = e.reduce((a, b) => a + b); return e.map(x => x / s); };

function crop(bitmap) {
  const w = bitmap.width, h = bitmap.height, s = S / Math.min(w, h);
  const W = Math.max(S, Math.round(w * s)), H = Math.max(S, Math.round(h * s));
  const c = new OffscreenCanvas(S, S), g = c.getContext("2d", { willReadFrequently: true });
  g.fillStyle = "#fff"; g.fillRect(0, 0, S, S); g.imageSmoothingQuality = "high";
  g.drawImage(bitmap, -Math.floor((W - S) / 2), -Math.floor((H - S) / 2), W, H);
  return g.getImageData(0, 0, S, S).data;
}
function lab([r, g, b]) {
  const f = c => (c /= 255) > .04045 ? ((c + .055) / 1.055) ** 2.4 : c / 12.92; r = f(r); g = f(g); b = f(b);
  const k = t => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
  const x = k((.4124*r + .3576*g + .1805*b) / .9505), y = k(.2126*r + .7152*g + .0722*b), z = k((.0193*r + .1192*g + .9505*b) / 1.089);
  return [116*y - 16, 500*(x - y), 200*(y - z)];
}
async function describe({ head, session }, px) {
  const x = new Float32Array(3 * S * S), rgb = Array.from({ length: 256 }, () => [0, 0, 0]);
  let light = 0;
  for (let i = 0; i < S * S; i++) {
    const p = Math.floor(Math.floor(i / S) / 14) * 16 + Math.floor((i % S) / 14);
    for (let c = 0; c < 3; c++) { const v = px[i*4 + c]; x[c*S*S + i] = (v / 255 - MEAN[c]) / STD[c]; rgb[p][c] += v / 196; light += v; }
  }
  const out = (await session.run({ pixel_values: new ort.Tensor("float32", x, [1, 3, S, S]) })).last_hidden_state.data;
  const e = unit(Array.from(out.subarray(0, 384)));
  // fur colour, measured on the animal and not the background
  const hist = new Array(head.palette.length).fill(0), animal = []; let total = 0;
  for (let p = 0; p < 256; p++) {
    let a = 0; for (let j = 0; j < 384; j++) a += (out[(p + 1)*384 + j] - head.mu[j]) * head.axis[j];
    const w = 1 / (1 + Math.exp(-Math.max(-20, Math.min(20, (a - head.thr) / head.wide)))) + 1e-3;
    const L = lab(rgb[p]), q = softmax(head.palette.map(c => -((L[0]-c[0])**2 + (L[1]-c[1])**2 + (L[2]-c[2])**2) / 288));
    q.forEach((v, k) => hist[k] += v * w); total += w; animal.push(w);
  }
  const h = unit(hist.map(v => Math.sqrt(v / (total + 1e-6))));
  const X = [...e.map(v => v * 8), ...h.map(v => v * 4)];
  const traits = head.heads.map(m => {
    const z = m.coef.map((row, i) => row.reduce((s, v, j) => s + v * X[j], m.bias[i]));
    return z.length === 1 ? softmax([0, z[0]]) : softmax(z);
  });
  return { vector: unit([...e, ...traits.flatMap(t => t.map(v => head.w * Math.sqrt(v))), ...h.map(v => v * head.wc)]), light: light / (3 * S * S), animal };
}
onmessage = async ({ data }) => {
  try {
    ready ??= setup(); const m = await ready;
    if (data.type === "warm") return postMessage({ type: "ready", pets: m.pets });
    const t = performance.now(), d = await describe(m, crop(data.bitmap)), n = d.vector.length;
    const ranked = m.pets.map((_, i) => { let s = 0; for (let j = 0; j < n; j++) s += d.vector[j] * m.vectors[i*n + j]; return { i, score: s }; }).sort((a, b) => b.score - a.score);
    postMessage({ type: "result", id: data.id, pets: m.pets, ranked: ranked.slice(0, 200), light: d.light, ms: performance.now() - t, vector: data.debug ? d.vector : undefined });
  } catch (err) { ready = undefined; postMessage({ type: "error", id: data.id, message: String(err?.message || err) }); }
};
