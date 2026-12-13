# Araç Videoları AI · v2.0 Hybrid Studio

Türkçe otomotiv yaratım stüdyosu. Fotoğraf düzenleme tarayıcıda çalışır; gerçek video üretimi sunucu üzerinden bulut AI (fal.ai / Kling 3.0) veya yerel ComfyUI motoruna yönlendirilir.

## Özellikler
- Responsive koyu tema ve şablon galerisi
- JPG / PNG / WEBP fotoğraf yükleme (15 MB)
- Noir, Neon, Track Motion, Golden Hour filtreleri; parlaklık / kontrast / doygunluk
- PNG dışa aktarma ve tarayıcı galerisi
- Fotoğraftan sinematik otomotiv videosu üretimi
- Kamera hareketi: yandan takip, önden takip, 360° orbit, alçak açı, drone, geniş dış çekim
- Sahne seçenekleri: sahil, dağ, gece şehir, sisli orman, yağmur, stüdyo
- 5 / 10 / 15 saniye üretim seçenekleri ve motor/ses üretimi seçeneği
- Hibrit motor seçimi: fal.ai bulut API veya ComfyUI yerel API
- API anahtarı istemciye gönderilmez; sunucu tarafında `.env` ile saklanır

## Gereksinimler
- Node.js 20 veya üstü
- Bulut motoru için fal.ai hesabı ve API anahtarı (ücretlendirme model/hesap planına göre değişir)
- Yerel motor için ComfyUI, uyumlu video modeli ve API Format workflow

## Kurulum

```bash
npm install
cp .env.example .env
```

`.env` dosyasını düzenle. Bulut üretimi için `FAL_KEY` alanına fal.ai anahtarını gir. Ardından:

```bash
npm start
```

Tarayıcıda `http://localhost:3000` adresini aç. `index.html` dosyasına çift tıklamak yerine Node sunucusunu başlat; gerçek AI API istekleri güvenli sunucu proxy'si üzerinden yürür.

## fal.ai / Kling

Varsayılan model: `fal-ai/kling-video/v3/standard/image-to-video`. Sunucu fotoğrafı base64 Data URI olarak modele iletir, isteği fal kuyruğuna ekler, durumunu takip eder ve MP4 URL'sini arayüze döndürür. Başka uyumlu bir model kullanmak için `.env` içindeki `FAL_IMAGE_TO_VIDEO_MODEL` değerini değiştir; modelin giriş şeması farklıysa `server.js` içindeki `input` alanlarını o şemaya göre uyarlamak gerekir.

API anahtarı: https://fal.ai/dashboard/keys
Model dokümanı: https://fal.ai/models/fal-ai/kling-video/v3/standard/image-to-video/api

## ComfyUI yerel motoru

1. ComfyUI'yi başlat (varsayılan `http://127.0.0.1:8188`).
2. Video workflow'unu ComfyUI'de kur ve **Save (API Format)** ile dışa aktar.
3. `workflows/README.txt` içindeki `{{IMAGE_FILENAME}}` ve `{{PROMPT}}` yer tutucularını kullanarak workflow'u hazırla.
4. Dosyayı `workflows/vehicle-video-api.json` olarak kaydet. `.env` içindeki `COMFY_WORKFLOW_PATH` varsayılanı bu dosyayı gösterir.
5. Arayüzden Yerel AI motorunu seç.

ComfyUI node paketleri ve video modelleri kullanıcının kurulumuna göre değiştiğinden, API workflow dosyası ayrıca sağlanmalıdır. Bu proje, kurulu olmayan model veya node'ları varmış gibi göstermez.

## Güvenlik ve gizlilik
- fal API anahtarı yalnızca sunucuda `.env` içinde tutulur; `.env` dosyasını paylaşma veya GitHub'a yükleme.
- `.env` `.gitignore` ile dışarıda bırakılır.
- Bulut video üretiminde fotoğraf sağlayıcıya gönderilir. Yerel ComfyUI seçeneğinde görsel kendi makinenin ComfyUI servisine gider.
- Bu demo sunucusunu internete açmadan önce kullanıcı kimlik doğrulaması, oran sınırlama, dosya temizliği ve HTTPS ekle.

## Sınırlar
Bu repo bir AI video servisinin kendisi değildir; gerçek üretim fal.ai veya yerel ComfyUI modeli tarafından yapılır. Bulut kullanımının ücretsiz/sınırsız olduğu garanti edilmez. Yerel üretim ekran kartı belleği, model ve workflow uyumluluğuna bağlıdır.
