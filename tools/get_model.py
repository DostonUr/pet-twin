"""Downloads the image model and browser runtime (about 40 MB) into site/. They are not stored in this repository."""
import hashlib, os, urllib.request
SITE = os.path.join(os.path.dirname(__file__), "..", "site")
ORT = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/"
FILES = {
    "model/dinov2-small-q8.onnx": ("https://huggingface.co/Xenova/dinov2-small/resolve/main/onnx/model_quantized.onnx", "3afdc8bc63b50558d6e5770f5b799bb82455c2311183a2de43803f343a29d917"),
    "lib/ort.wasm.min.mjs": (ORT + "ort.wasm.min.mjs", "c21d9c326d453a4a61398270c804d5979e118540597cb0c07f7b3d64e6098234"),
    "lib/ort-wasm-simd-threaded.mjs": (ORT + "ort-wasm-simd-threaded.mjs", "30ed0b5cd1182ede931fea448afb567d4dc705ec957af09f108a2be5f770dac3"),
    "lib/ort-wasm-simd-threaded.wasm": (ORT + "ort-wasm-simd-threaded.wasm", "4b884c203b0fa48d057be3332c65513ff85aa3c5bddd6946acc0fab7ecda001d"),
}
for name, (url, want) in FILES.items():
    data = urllib.request.urlopen(url).read()
    if hashlib.sha256(data).hexdigest() != want: raise SystemExit(f"{name}: the file has changed since this was tested")
    path = os.path.join(SITE, name); os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f: f.write(data)
    print("saved", name)
