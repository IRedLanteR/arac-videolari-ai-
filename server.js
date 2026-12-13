import express from 'express';
import multer from 'multer';
import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fal } from '@fal-ai/client';

dotenv.config();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const port = Number(process.env.PORT || 3000);
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 15 * 1024 * 1024 } });
const FAL_MODEL = process.env.FAL_IMAGE_TO_VIDEO_MODEL || 'fal-ai/kling-video/v3/standard/image-to-video';
const COMFY_URL = (process.env.COMFYUI_URL || 'http://127.0.0.1:8188').replace(/\/$/, '');
if (process.env.FAL_KEY) fal.config({ credentials: process.env.FAL_KEY });

app.use(express.static(__dirname));
app.use(express.json({ limit: '2mb' }));
app.get('/api/health', (_req, res) => res.json({ ok: true, falConfigured: Boolean(process.env.FAL_KEY), comfyConfigured: Boolean(process.env.COMFY_WORKFLOW_PATH && fs.existsSync(path.resolve(process.env.COMFY_WORKFLOW_PATH))) }));

app.post('/api/fal/generate', upload.single('image'), async (req, res) => {
  try {
    if (!process.env.FAL_KEY) return res.status(503).json({ error: 'Bulut AI hazır değil. .env dosyasına FAL_KEY eklemelisin.' });
    if (!req.file) return res.status(400).json({ error: 'Araç fotoğrafı bulunamadı.' });
    const duration = ['5', '10', '15'].includes(String(req.body.duration)) ? String(req.body.duration) : '5';
    const dataUri = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
    const result = await fal.queue.submit(FAL_MODEL, { input: { start_image_url: dataUri, prompt: String(req.body.prompt || '').slice(0, 1800), duration, generate_audio: String(req.body.generateAudio) === 'true', enable_safety_checker: true } });
    res.json({ requestId: result.request_id, status: 'IN_QUEUE', model: FAL_MODEL });
  } catch (error) { console.error('fal submit error:', error); res.status(502).json({ error: error.message || 'Bulut AI isteği gönderilemedi.' }); }
});
app.get('/api/fal/status/:id', async (req, res) => {
  try {
    if (!process.env.FAL_KEY) return res.status(503).json({ error: 'FAL_KEY yapılandırılmamış.' });
    const status = await fal.queue.status(FAL_MODEL, { requestId: req.params.id });
    if (status.status !== 'COMPLETED') return res.json({ status: status.status, queuePosition: status.queue_position });
    const result = await fal.queue.result(FAL_MODEL, { requestId: req.params.id });
    res.json({ status: 'COMPLETED', error: result.data?.error || null, videoUrl: result.data?.video?.url || result.data?.video_url || null });
  } catch (error) { console.error('fal status error:', error); res.status(502).json({ error: error.message || 'Üretim durumu alınamadı.' }); }
});

function replaceTokens(value, replacements) {
  if (typeof value === 'string') return Object.entries(replacements).reduce((s, [key, val]) => s.replaceAll(`{{${key}}}`, String(val)), value);
  if (Array.isArray(value)) return value.map(v => replaceTokens(v, replacements));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, replaceTokens(v, replacements)]));
  return value;
}
app.post('/api/local/generate', upload.single('image'), async (req, res) => {
  try {
    const workflowPath = process.env.COMFY_WORKFLOW_PATH;
    if (!workflowPath || !fs.existsSync(path.resolve(workflowPath))) return res.status(503).json({ error: 'ComfyUI workflow ayarlı değil. .env içindeki COMFY_WORKFLOW_PATH değerini API workflow JSON dosyana yönlendir.' });
    if (!req.file) return res.status(400).json({ error: 'Araç fotoğrafı bulunamadı.' });
    const imageForm = new FormData();
    imageForm.append('image', new Blob([req.file.buffer], { type: req.file.mimetype }), req.file.originalname || 'vehicle.png');
    imageForm.append('overwrite', 'true');
    const imageResponse = await fetch(`${COMFY_URL}/upload/image`, { method: 'POST', body: imageForm });
    if (!imageResponse.ok) throw new Error(`ComfyUI fotoğraf yükleme hatası: ${imageResponse.status}`);
    const uploaded = await imageResponse.json();
    const workflow = JSON.parse(fs.readFileSync(path.resolve(workflowPath), 'utf8'));
    const prompt = String(req.body.prompt || '').slice(0, 1800);
    const payload = replaceTokens(workflow, { IMAGE_FILENAME: uploaded.name, IMAGE_SUBFOLDER: uploaded.subfolder || '', PROMPT: prompt, DURATION: String(req.body.duration || '5'), GENERATE_AUDIO: String(req.body.generateAudio || 'true') });
    const queued = await fetch(`${COMFY_URL}/prompt`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt: payload, client_id: 'arac-videolari-ai' }) });
    const queuedData = await queued.json();
    if (!queued.ok || queuedData.error) throw new Error(JSON.stringify(queuedData.error || queuedData.node_errors || queuedData));
    res.json({ promptId: queuedData.prompt_id, queue: queuedData.number });
  } catch (error) { console.error('ComfyUI submit error:', error); res.status(502).json({ error: error.message || 'Yerel AI isteği gönderilemedi.' }); }
});
app.get('/api/local/status/:id', async (req, res) => {
  try {
    const response = await fetch(`${COMFY_URL}/history/${encodeURIComponent(req.params.id)}`);
    if (!response.ok) throw new Error(`ComfyUI yanıtı: ${response.status}`);
    const history = await response.json(); const item = history[req.params.id];
    if (!item) {
      const queueRes = await fetch(`${COMFY_URL}/queue`); const queue = await queueRes.json();
      const running = (queue.queue_running || []).some(x => x[1] === req.params.id);
      return res.json({ status: running ? 'running' : 'queued' });
    }
    if (item.status?.status_str === 'error') return res.json({ status: 'error', error: 'ComfyUI workflow çalışırken hata verdi. ComfyUI konsolunu kontrol et.' });
    const outputs = item.outputs || {};
    for (const node of Object.values(outputs)) {
      for (const key of ['videos', 'gifs']) {
        const files = node[key] || [];
        const file = files.find(f => /video\//.test(f.type || '') || /\.(mp4|webm|mov)$/i.test(f.filename || ''));
        if (file) {
          const qs = new URLSearchParams({ filename: file.filename, subfolder: file.subfolder || '', type: file.type || 'output' });
          return res.json({ status: 'completed', videoUrl: `/api/local/view?${qs}` });
        }
      }
    }
    return res.json({ status: 'running' });
  } catch (error) { res.status(502).json({ error: error.message || 'ComfyUI durumu okunamadı.' }); }
});
app.get('/api/local/view', async (req, res) => {
  try {
    const filename = String(req.query.filename || '');
    if (!filename || filename.includes('..') || filename.includes('/') || filename.includes('\\')) return res.status(400).end('Invalid filename');
    const qs = new URLSearchParams({ filename, subfolder: String(req.query.subfolder || ''), type: String(req.query.type || 'output') });
    const upstream = await fetch(`${COMFY_URL}/view?${qs}`);
    if (!upstream.ok) return res.status(upstream.status).end('Video alınamadı');
    res.setHeader('Content-Type', upstream.headers.get('content-type') || 'video/mp4');
    res.setHeader('Content-Disposition', `inline; filename="${filename.replace(/"/g, '')}"`);
    if (upstream.body) for await (const chunk of upstream.body) res.write(chunk);
    res.end();
  } catch (error) { res.status(502).end(error.message); }
});

app.listen(port, () => console.log(`Araç Videoları AI hazır: http://localhost:${port}`));
