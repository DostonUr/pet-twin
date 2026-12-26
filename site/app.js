const $ = id => document.getElementById(id);
const worker = new Worker("matcher.js", { type: "module" });
let pets = [], ranked = [], chosen = null, filter = "", job = 0, mineUrl = "";
const say = (t, bad) => { $("status").textContent = t; $("status").className = bad ? "bad" : ""; };
const age = m => m < 1 ? "under a month old" : m < 12 ? `${m} month${m > 1 ? "s" : ""} old` : `${Math.floor(m / 12)} year${m >= 24 ? "s" : ""} old`;
const label = p => p.name || `This ${p.type.toLowerCase()}`;
const photo = i => `data/photos/${i}.jpg`;

let percent = 100, waiting = false;
const looking = () => say(percent < 100 ? `Getting the matcher ready: ${percent}%. This happens once, about 28 MB.` : "Looking for your pet's twin.");
worker.onmessage = ({ data }) => {
  if (data.type === "progress") { percent = data.percent; if (waiting) looking(); return; }
  if (data.type === "ready") { pets = data.pets; return; }
  if (data.id !== undefined && data.id !== job) return;
  if (data.type === "error" && data.id === undefined) return console.error(data.message);
  waiting = false;
  if (data.type === "error") { console.error(data.message); return say("The matching couldn't load. Check your connection, then choose the photo again.", true); }
  window.lastResult = data; pets = data.pets; ranked = data.ranked; say("");
  const weak = ranked[0].score < 0.62;
  $("note").hidden = !weak;
  $("note").textContent = weak ? "We didn't find a close match. A clear photo of one cat or dog works best." : "";
  filter = ""; show(ranked[0].i); $("start").hidden = true; $("result").hidden = false; scrollTo(0, 0); $("headline").focus({ preventScroll: true });
};
worker.onerror = () => say("The matching couldn't start in this browser. Try an up-to-date Chrome, Edge, Firefox or Safari.", true);
// Load early, except on mobile data or in data-saver mode: there it waits until a photo is chosen.
const net = navigator.connection;
if (!net?.saveData && net?.type !== "cellular") worker.postMessage({ type: "warm" });

async function use(blob, debug) {
  if (!blob) return;
  const id = ++job; looking();
  let bitmap; try { bitmap = await createImageBitmap(blob); } catch { return say("That file couldn't be opened as a photo. Try a JPG or PNG.", true); }
  if (id !== job) return bitmap.close();
  URL.revokeObjectURL(mineUrl); $("mine").src = mineUrl = URL.createObjectURL(blob);
  waiting = true; worker.postMessage({ type: "match", id, bitmap, debug }, [bitmap]);
}
window.use = use;

function show(i) {
  chosen = i; const p = pets[i];
  $("twin").src = photo(i); $("twin").alt = `${label(p)}, a rescue ${p.type.toLowerCase()}`; $("twinName").textContent = p.name || `Rescue ${p.type.toLowerCase()}`;
  $("headline").textContent = p.name ? `Meet ${p.name}` : `Meet your pet's twin`;
  $("facts").textContent = [p.sex, p.type.toLowerCase(), age(p.age)].filter(Boolean).join(", ") + `. ${p.colors.join(", ")}. ${p.breed}.`;
  document.querySelectorAll(".seg button").forEach(b => b.setAttribute("aria-pressed", b.dataset.t === filter));
  $("more").replaceChildren(...ranked.filter(r => r.i !== i && (!filter || pets[r.i].type === filter)).slice(0, 4).map(r => {
    const b = document.createElement("button"), im = new Image(), q = pets[r.i], s = document.createElement("small");
    b.type = "button"; im.src = photo(r.i); im.alt = ""; s.textContent = `${q.type}, ${age(q.age)}`; b.append(im, label(q), s);
    b.onclick = () => { show(r.i); $("headline").focus({ preventScroll: true }); $("result").scrollIntoView({ block: "start" }); }; return b;
  }));
}
document.querySelector(".seg").onclick = e => { if (e.target.dataset.t !== undefined) { filter = e.target.dataset.t; const top = ranked.find(r => !filter || pets[r.i].type === filter); if (top) show(top.i); } };

const drop = $("drop");
$("file").onchange = e => { use(e.target.files[0]); e.target.value = ""; };
["dragover", "dragleave", "drop"].forEach(t => addEventListener(t, e => { e.preventDefault(); drop.classList.toggle("over", t === "dragover"); if (t === "drop") use(e.dataTransfer.files[0]); }));
drop.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); $("file").click(); } };
let next = 0; $("sample").onclick = async () => { try { const r = await fetch(`data/samples/${next++ % 6}.jpg`); if (!r.ok) throw 0; use(await r.blob()); } catch { say("The sample photo couldn't load. Try again.", true); } };
$("again").onclick = () => { $("result").hidden = true; $("start").hidden = false; say(""); $("drop").focus(); };

const submit = $("form").querySelector("[type=submit]"), amount = () => $("form").elements.amt.value;
const price = () => submit.textContent = `Give RM${amount()}${$("monthly").checked ? " a month" : ""} (practice)`;
$("form").onchange = price;
$("give").onclick = () => { $("form").hidden = false; $("done").hidden = true; price(); $("dlg").showModal(); $("name").focus(); };
$("cancel").onclick = $("close").onclick = () => $("dlg").close();
$("form").onsubmit = async e => { e.preventDefault(); const n = $("name").value.trim(); if (!n) return $("name").focus(); await card(n); $("form").hidden = true; $("done").hidden = false; $("save").focus(); };

let cardFile = null, cardUrl = "";
async function card(name) {
  const c = document.createElement("canvas"); c.width = c.height = 1080; const g = c.getContext("2d"), p = pets[chosen];
  await Promise.all([$("mine").decode(), $("twin").decode()]);
  const cover = (im, x) => { const r = 537 / 640, w = im.naturalWidth, h = im.naturalHeight, sw = Math.min(w, h * r), sh = sw / r; g.drawImage(im, (w - sw) / 2, (h - sh) / 2, sw, sh, x, 0, 537, 640); };
  g.fillStyle = "#0d5c4d"; g.fillRect(0, 0, 1080, 1080); cover($("mine"), 0); cover($("twin"), 543);
  const fit = (t, size, y, col) => { g.fillStyle = col; do g.font = `700 ${size}px "Segoe UI",system-ui,sans-serif`; while (g.measureText(t).width > 960 && (size -= 2) > 20); g.fillText(t, 60, y); };
  fit(p.name ? `${name} met ${p.name},` : `${name} met a rescue twin`, 76, 760, "#fff"); fit(p.name ? `a rescue twin.` : `and helped one out.`, 76, 850, "#fff");
  fit("Find your pet's twin: pet-twin.pages.dev", 44, 940, "#ffb627"); fit("Practice card from the Pet Twin test version. Photo: PetFinder.my", 26, 1015, "#cfe3dc");
  const blob = await new Promise(r => c.toBlob(r, "image/png"));
  cardFile = new File([blob], "pet-twin.png", { type: "image/png" }); URL.revokeObjectURL(cardUrl); $("card").src = cardUrl = URL.createObjectURL(blob);
  $("save").textContent = canShare() ? "Share card" : "Save card"; $("hold").hidden = true;
  $("card").alt = (`Card showing ${name} beside ${p.name || "a rescue " + p.type.toLowerCase()}`);
}
// Phones get the share menu. Elsewhere, or if sharing isn't offered, the card is saved as a file.
const canShare = () => matchMedia("(pointer: coarse)").matches && !!navigator.canShare?.({ files: [cardFile] });
$("save").onclick = async () => {
  if (canShare()) {
    try { await navigator.share({ files: [cardFile] }); } catch (e) { if (e.name !== "AbortError") $("hold").hidden = false; }
    return;
  }
  const a = document.createElement("a"); a.href = cardUrl; a.download = "pet-twin.png"; a.click();
  if (matchMedia("(pointer: coarse)").matches) $("hold").hidden = false;
};
