# D.Tools — Save Any Media

Downloader video & konverter MP3 bergaya pixel monokrom, dengan tema gelap & terang.
Frontend statis + Vercel Functions yang meneruskan permintaan ke server [cobalt](https://github.com/imputnet/cobalt) (AGPL-3.0). Tanpa build step, bisa dikelola sepenuhnya dari HP.

## Fitur
- Video MP4 (144p–8K, H264/VP9/AV1), audio MP3 (64–320 kbps), video bisu
- 20+ sumber: YouTube, X, Instagram, TikTok, Facebook, Reddit, SoundCloud, Vimeo, dll.
- Coba beberapa server berurutan, panel status, server kustom
- Picker untuk post multi-media, riwayat lokal, salin & bagikan link

Kualitas dan dukungan tiap layanan tergantung server cobalt yang dipakai.

## Penting: butuh server cobalt sendiri supaya stabil
Server publik gratis sering mati atau terkunci. Dokumentasi cobalt juga menyarankan memasang server sendiri.

### Pasang di Render (dari browser HP)
1. Siapkan satu UUID v4 (cari "uuid v4 generator"). Ini kunci rahasiamu, **jangan di-commit ke GitHub**.
2. render.com → **New → Web Service → Existing Image** → `ghcr.io/imputnet/cobalt:11`.
3. Beri nama (mis. `cobalt-farid`), pilih instance **Free**.
4. Environment Variables:
   - `API_URL` = `https://<nama-service>.onrender.com/`
   - `API_PORT` = `9000`
   - `PORT` = `9000`
   - `API_KEY_URL` = `file:///etc/secrets/keys.json`
   - `API_AUTH_REQUIRED` = `1`
5. **Secret Files** → nama `keys.json`, isi (ganti dengan UUID-mu):
   ```json
   { "00000000-0000-4000-8000-000000000000": { "name": "dtools", "limit": 60 } }
   ```
6. Deploy.

### Sambungkan ke D.Tools
Vercel → project → **Settings → Environment Variables**:
- `COBALT_API_URL` = `https://<nama-service>.onrender.com`
- `COBALT_API_KEY` = UUID yang sama

Lalu **Deployments → Redeploy**.

### Hal yang perlu diketahui
- Instance gratis Render tidur setelah 15 menit tanpa trafik; bangunnya sekitar 1 menit.
- YouTube sering memblokir IP server hosting. TikTok, Instagram, X, dll. belum tentu kena.
- Kalau dipakai banyak orang, kuota gratis bisa habis.

## Deploy D.Tools
Import repo ini di vercel.com, Framework Preset **Other**, Build Command dan Output Directory dikosongkan.

## Catatan legal
Unduh hanya konten milik sendiri, berlisensi bebas, atau dengan izin. Mengunduh dari beberapa platform dapat melanggar ToS mereka.

## Kredit
- Mesin: [cobalt](https://github.com/imputnet/cobalt) (AGPL-3.0)
- Daftar instance: [instances.cobalt.best](https://instances.cobalt.best)
- Font: Silkscreen & Inter (Google Fonts, OFL)
