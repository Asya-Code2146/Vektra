# Vektra — AI Creative Studio

**Vektra** adalah web app **All-in-One AI Creative Studio** berbasis **PWA (Progressive Web App)** yang menyatukan **7 bidang kreatif** dalam satu kanvas interaktif. Seluruh kecerdasan buatan berjalan **100% lokal di browser** tanpa memerlukan API key AI pihak ketiga, serta mendukung penyimpanan cloud dengan **Supabase** dan deployment siap pakai ke **Vercel**.

---

## Fitur Utama

### 1. Multi-Bidang Workspace (7 Bidang dalam 1 Kanvas)
Pengguna dapat memilih bidang saat membuat proyek baru atau berpindah tab bidang kapan saja tanpa kehilangan gambar di kanvas:
1. **Desainer Grafis**: bentuk presisi, tipografi, grid *Rule of Thirds*, badge vektor, dan palet triadic.
2. **Ilustrator**: *brush engine* dengan dukungan tekanan stylus, manajemen layer, dan *Auto-Shading AI*.
3. **Komikus**: template 4 & 6 panel komik, *speech bubble*, dan alat *inking*.
4. **Arsitek**: panduan perspektif 1, 2, dan 3 titik hilang serta pratinjau massa bangunan 3D.
5. **Desainer Interior**: denah ruang, tekstur material kayu dan marmer, serta pratinjau ruang 3D.
6. **Kreator Aset Game**: *pixel/sprite grid*, *seamless texture 2x2*, dan pratinjau *voxel* 3D.
7. **Desain Fashion**: panduan *croquis* tubuh, pola kain kotak, dan palet busana AI.

### 2. 5 Metode Input Multimodal
- **Stylus**: mendukung *pressure sensitivity* melalui Pointer Events API.
- **Touch Screen**: kanvas anti-overscroll (`touch-action: none`, `100dvh`) untuk menggambar langsung dengan jari.
- **Mouse**: kontrol presisi untuk desktop dan laptop.
- **On-Cam Hand Tracking**: menggambar di udara di depan kamera menggunakan **MediaPipe Hands** (telunjuk naik = menggambar, cubit jempol+telunjuk = zoom, telapak tangan terbuka = undo/jeda).
- **Scan Sketsa Kertas ke Digital**: unggah atau foto sketsa kertas lalu ubah otomatis menjadi *line art* transparan siap warna.

### 3. Mesin AI Mandiri (`src/ai/`)
- `src/ai/lineCorrection.ts`: penghalus garis (*Chaikin smoothing*), pembersih getaran, *angle snapping*, dan deteksi bentuk otomatis (garis, kotak, persegi panjang, lingkaran, oval, segitiga).
- `src/ai/smartColoring.ts`: *smart flood fill* ramah *anti-aliasing*, generator palet harmoni warna, dan *auto-shading* berdasarkan arah cahaya.
- `src/ai/paperScanner.ts`: pemrosesan citra lokal (*contrast boost*, *adaptive threshold*, *despeckle*) untuk mengubah foto kertas menjadi *line art* transparan.
- `src/ai/meshBuilder3D.ts`: konversi karya 2D menjadi model 3D (`extrude`, `relief`, `architecture`, `voxel`) yang dapat diputar 360° dan di-zoom secara manual di viewer Three.js.
- `src/ai/onnxBridge.ts`: jalur siap pakai untuk memuat model `.onnx` lokal via `onnxruntime-web`.

### 4. Cloud Sync, Ekspor Multi-Format & PWA
- **Login Google OAuth & Cloud Save**: autentikasi aman via Supabase, metadata di PostgreSQL, dan file aset di Supabase Storage (`vektra-assets`).
- **Ekspor Lengkap**: PNG, JPG, SVG, PDF (`jspdf`), serta model 3D `.GLB` dan `.OBJ`.
- **Progressive Web App (PWA)**: dapat diinstal ke HP, tablet, maupun desktop dan berjalan dalam mode *standalone*.

---

## Cara Menggunakan Aplikasi

1. **Masuk / Mulai Proyek**:
   - Buka halaman utama, klik **Masuk Google** untuk menyinkronkan karya ke cloud, atau klik **Buat Proyek Baru** / **Buka Studio Cepat**.
2. **Menggambar & Berpindah Bidang**:
   - Pilih tab bidang di bagian atas kanvas. Toolbar kiri dan preset otomatis menyesuaikan bidang yang dipilih.
   - Gunakan kuas, pena, bentuk geometris, *Smart Fill*, teks, atau aktifkan **On-Cam** dan **Scan Kertas** di bar atas.
3. **Pratinjau 2D/3D & Putar 360° Manual**:
   - Klik **3D 360°** di bar atas untuk melihat karya dalam mode 3D.
   - Seret bebas dengan mouse atau jari untuk memutar 360° ke segala arah, scroll atau gunakan tombol **Zoom In / Zoom Out**, atau pilih **Tampak 2D** / **Tampak 3D**.
4. **Simpan & Ekspor**:
   - Klik **Simpan** untuk menyimpan ke cloud Supabase (tersedia juga *auto-save* berkala), dan klik **Ekspor** untuk mengunduh PNG, JPG, SVG, PDF, `.GLB`, atau `.OBJ`.

---

## Menjalankan Secara Lokal

1. Instal dependensi:
   ```bash
   npm install
   ```
2. Salin `.env.example` menjadi `.env.local`, lalu isi kredensial Supabase Anda:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-publishable-or-anon-key
   ```
3. Jalankan server pengembangan:
   ```bash
   npm run dev
   ```
4. Buka `http://localhost:3000`.

---

## Panduan Setup Supabase & Deploy Vercel

1. **Supabase**:
   - Jalankan seluruh isi `supabase/schema.sql` di **SQL Editor** Supabase.
   - Aktifkan **Google Provider** di **Authentication → Sign In / Providers** dengan Client ID & Client Secret dari Google Cloud Console.
   - Tambahkan URL callback aplikasi (`/auth/callback`) di **Authentication → URL Configuration**.
2. **Vercel**:
   - Hubungkan repository GitHub ke Vercel.
   - Tambahkan `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY` di **Environment Variables**.
   - Klik **Deploy**.
