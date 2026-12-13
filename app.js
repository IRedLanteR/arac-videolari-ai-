const views = ["templates", "studio", "gallery", "about"];
const navButtons = document.querySelectorAll("[data-view]");
function showView(name) {
  views.forEach(v => document.getElementById("view-" + v).classList.toggle("active", v === name));
  navButtons.forEach(b => b.classList.toggle("active", b.dataset.view === name));
  document.getElementById("crumbCurrent").textContent = ({ templates: "ŞABLONLAR", studio: "OLUŞTUR", gallery: "GALERİM", about: "PROJE HAKKINDA" })[name];
  if (name === "gallery") renderGallery();
}
navButtons.forEach(b => b.addEventListener("click", () => showView(b.dataset.view)));
document.querySelectorAll("[data-go]").forEach(b => b.addEventListener("click", () => showView(b.dataset.go)));
document.querySelectorAll(".template-card").forEach(c => c.addEventListener("click", () => { showView("studio"); setPreset(c.dataset.preset); }));

let sourceImage = null, sourceFile = null, activePreset = "noir", activeVideoUrl = "";
const stage = document.getElementById("previewStage"), input = document.getElementById("imageInput"), exportBtn = document.getElementById("exportBtn");
const filters = { noir: "contrast(1.22) saturate(.72) brightness(.88)", neon: "contrast(1.12) saturate(1.45) hue-rotate(8deg)", motion: "contrast(1.18) saturate(1.15) brightness(.96)", warm: "contrast(1.04) saturate(1.2) sepia(.22) brightness(1.06)" };
function setPreset(p) { activePreset = p; document.querySelectorAll(".preset-choice").forEach(x => x.classList.toggle("selected", x.dataset.preset === p)); applyFilter(); }
document.querySelectorAll(".preset-choice").forEach(b => b.addEventListener("click", () => setPreset(b.dataset.preset)));
input.addEventListener("change", e => {
  const file = e.target.files?.[0]; if (!file) return;
  if (file.size > 15 * 1024 * 1024) { alert("Dosya 15 MB sınırını aşıyor."); input.value = ""; return; }
  if (!file.type.startsWith("image/")) { alert("Lütfen bir görsel dosyası seç."); return; }
  sourceFile = file;
  const reader = new FileReader();
  reader.onload = () => { sourceImage = new Image(); sourceImage.onload = () => { stage.innerHTML = ""; sourceImage.id = "previewImage"; stage.appendChild(sourceImage); document.getElementById("previewState").textContent = "GÖRSEL YÜKLENDİ"; exportBtn.disabled = false; applyFilter(); setStatus("Fotoğraf hazır. İstersen şimdi sinematik video üretebilirsin."); }; sourceImage.src = reader.result; };
  reader.readAsDataURL(file);
});
function applyFilter() { const img = document.getElementById("previewImage"); if (!img) return; const b = +document.getElementById("brightness").value, c = +document.getElementById("contrast").value, s = +document.getElementById("saturation").value; img.style.filter = `${filters[activePreset]} brightness(${b}%) contrast(${c}%) saturate(${s}%)`; }
["brightness", "contrast", "saturation"].forEach(id => document.getElementById(id).addEventListener("input", e => { document.getElementById(id + "Val").textContent = e.target.value + "%"; applyFilter(); }));
function canvasOutput() { const img = document.getElementById("previewImage"); if (!img) return null; const max = 2400, scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)); const canvas = document.createElement("canvas"); canvas.width = Math.round(img.naturalWidth * scale); canvas.height = Math.round(img.naturalHeight * scale); const ctx = canvas.getContext("2d"); const b = +document.getElementById("brightness").value / 100, c = +document.getElementById("contrast").value / 100, s = +document.getElementById("saturation").value / 100; ctx.filter = filters[activePreset] + ` brightness(${b}) contrast(${c}) saturate(${s})`; ctx.drawImage(img, 0, 0, canvas.width, canvas.height); return canvas; }
exportBtn.addEventListener("click", () => { const canvas = canvasOutput(); if (!canvas) return; const url = canvas.toDataURL("image/png"), a = document.createElement("a"); a.href = url; a.download = "arac-videolari-ai.png"; a.click(); const saved = JSON.parse(localStorage.getItem("av_gallery") || "[]"); saved.unshift({ url, preset: activePreset, date: new Date().toLocaleDateString("tr-TR") }); localStorage.setItem("av_gallery", JSON.stringify(saved.slice(0, 12))); updateCount(); });
document.getElementById("resetBtn").addEventListener("click", () => { ["brightness", "contrast", "saturation"].forEach(id => { document.getElementById(id).value = 100; document.getElementById(id + "Val").textContent = "100%"; }); setPreset("noir"); });
function updateCount() { const n = JSON.parse(localStorage.getItem("av_gallery") || "[]").length; document.getElementById("galleryCount").textContent = n; }
function renderGallery() { const items = JSON.parse(localStorage.getItem("av_gallery") || "[]"), grid = document.getElementById("galleryGrid"); grid.innerHTML = items.length ? "" : '<div class="gallery-empty">Henüz kaydedilmiş bir çalışman yok.</div>'; items.forEach(item => { const el = document.createElement("article"); el.className = "gallery-item"; const img = document.createElement("img"); img.src = item.url; const p = document.createElement("p"); p.textContent = item.preset.toUpperCase() + " · " + item.date; el.append(img, p); grid.appendChild(el); }); }

const statusEl = document.getElementById("generationStatus"), engineSelect = document.getElementById("videoEngine");
function setStatus(message, type = "") { statusEl.textContent = message; statusEl.className = "generation-status" + (type ? " " + type : ""); }
const prompts = {
  coast: "A premium automotive commercial on a winding coastal highway at golden hour. Warm sunlight glints across the bodywork, ocean and cliffs in the distance, realistic tire contact and natural suspension movement. Cinematic, photorealistic, no text, no logos added.",
  mountain: "A powerful cinematic automotive exterior shoot on a dramatic mountain pass. The car drives smoothly through sweeping bends, distant peaks and atmospheric haze, realistic road contact, premium commercial cinematography.",
  night: "A premium sports car moving through a modern city at night, tasteful neon reflections on wet asphalt, dramatic but realistic lighting, controlled motion blur, cinematic automotive commercial, no added text.",
  drone: "A cinematic aerial drone follow shot of the exact same car driving along a scenic open road. Smooth drone movement, realistic scale and road physics, premium automotive film, natural daylight."
};
document.querySelectorAll("[data-prompt]").forEach(b => b.addEventListener("click", () => { document.getElementById("videoPrompt").value = prompts[b.dataset.prompt] || ""; }));
engineSelect.addEventListener("change", () => { document.getElementById("engineHelp").textContent = engineSelect.value === "fal" ? "Bulut üretimi için sunucuda FAL_KEY tanımlanmalıdır. Sağlayıcı kullanımı ücretlendirebilir." : "ComfyUI yerel sunucusu ve API formatında dışa aktarılmış workflow.json gerekir."; });
async function api(path, options = {}) { const response = await fetch(path, options); const data = await response.json().catch(() => ({})); if (!response.ok) throw new Error(data.error || data.message || `Sunucu hatası (${response.status})`); return data; }
function composePrompt() { const user = document.getElementById("videoPrompt").value.trim(); const camera = document.getElementById("cameraMove").value; const scene = document.getElementById("sceneStyle").value; return `${user ? user + ". " : "Create a premium photorealistic automotive commercial. "}Scene: ${scene}. Camera: ${camera}. Preserve the identity, body shape, paint color, wheels and distinctive details of the reference car. Realistic vehicle proportions, realistic tires and road contact, coherent motion, natural reflections, cinematic lighting, smooth camera movement, high-end automotive advertising, no morphing, no extra vehicles, no text, no watermark.`; }
function showVideo(url) { activeVideoUrl = url; const holder = document.getElementById("videoResultStage"); holder.innerHTML = ""; const video = document.createElement("video"); video.src = url; video.controls = true; video.playsInline = true; video.preload = "metadata"; holder.appendChild(video); const dl = document.getElementById("downloadVideo"); dl.href = url; dl.classList.remove("disabled"); dl.setAttribute("aria-disabled", "false"); document.getElementById("openVideo").disabled = false; document.getElementById("videoResultState").textContent = "HAZIR"; setStatus("Video üretildi. Önizleyebilir veya MP4 olarak indirebilirsin.", "success"); }
document.getElementById("openVideo").addEventListener("click", () => { if (activeVideoUrl) window.open(activeVideoUrl, "_blank", "noopener"); });
async function pollFal(requestId) {
  for (let i = 0; i < 180; i++) {
    await new Promise(resolve => setTimeout(resolve, 4000));
    const data = await api(`/api/fal/status/${encodeURIComponent(requestId)}`);
    if (data.status === "COMPLETED") { if (data.error) throw new Error(data.error); if (!data.videoUrl) throw new Error("Model tamamlandı ancak video bağlantısı bulunamadı."); return data.videoUrl; }
    setStatus(data.status === "IN_QUEUE" ? `Bulut kuyruğunda bekliyor${data.queuePosition != null ? ` · Sıra: ${data.queuePosition}` : ""}…` : "AI modeli aracın için sahneyi oluşturuyor…");
  }
  throw new Error("Üretim uzun sürdü. Galeriyi veya sağlayıcı panelini kontrol edip tekrar deneyebilirsin.");
}
async function generateFal(prompt) {
  const form = new FormData(); form.append("image", sourceFile); form.append("prompt", prompt); form.append("duration", document.getElementById("videoDuration").value); form.append("generateAudio", String(document.getElementById("generateAudio").checked));
  const started = await api("/api/fal/generate", { method: "POST", body: form });
  setStatus("İstek bulut AI kuyruğuna gönderildi. Model hazırlanıyor…");
  return await pollFal(started.requestId);
}
async function generateComfy(prompt) {
  const form = new FormData(); form.append("image", sourceFile); form.append("prompt", prompt); form.append("duration", document.getElementById("videoDuration").value); form.append("generateAudio", String(document.getElementById("generateAudio").checked));
  const started = await api("/api/local/generate", { method: "POST", body: form });
  setStatus("ComfyUI kuyruğuna eklendi. Yerel model çalışıyor…");
  for (let i = 0; i < 240; i++) {
    await new Promise(resolve => setTimeout(resolve, 3000));
    const data = await api(`/api/local/status/${encodeURIComponent(started.promptId)}`);
    if (data.status === "completed" && data.videoUrl) return data.videoUrl;
    if (data.status === "error") throw new Error(data.error || "ComfyUI iş akışı başarısız oldu.");
    setStatus(data.status === "running" ? "ComfyUI yerel modelinde video işleniyor…" : "Yerel üretim kuyruğunda bekliyor…");
  }
  throw new Error("Yerel üretim zaman aşımına uğradı. ComfyUI kuyruğunu kontrol et.");
}
document.getElementById("generateVideoBtn").addEventListener("click", async () => {
  if (!sourceFile) { setStatus("Önce sol taraftan aracının fotoğrafını yüklemelisin.", "error"); return; }
  const btn = document.getElementById("generateVideoBtn"); btn.disabled = true; btn.textContent = "ÜRETİM BAŞLATILIYOR…"; document.getElementById("videoResultState").textContent = "ÜRETİLİYOR";
  document.getElementById("downloadVideo").classList.add("disabled"); document.getElementById("downloadVideo").setAttribute("aria-disabled", "true"); document.getElementById("openVideo").disabled = true;
  try { const prompt = composePrompt(); const url = engineSelect.value === "fal" ? await generateFal(prompt) : await generateComfy(prompt); showVideo(url); }
  catch (err) { setStatus(err.message || "Video üretimi sırasında hata oluştu.", "error"); document.getElementById("videoResultState").textContent = "HATA"; }
  finally { btn.disabled = false; btn.innerHTML = 'SİNEMATİK VİDEO ÜRET <span>↗</span>'; }
});
(async () => { try { const health = await api("/api/health"); document.getElementById("backendStatus").textContent = health.falConfigured || health.comfyConfigured ? "AI bağlantısı hazır" : "Sunucu bağlı · AI ayarı bekliyor"; } catch { document.getElementById("backendStatus").textContent = "Sunucu başlatılmalı"; } })();
updateCount();
