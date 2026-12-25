# ACN Frontend

Frontend aplikasi **ACN / Cakra Enterprise**. Repository ini berisi aplikasi web berbasis Vue 3 untuk operasional ERP multi-organisasi: autentikasi, dashboard, master data, inventory, penjualan/POS, procurement farmasi, keuangan, akuntansi, pengaturan, navigasi, perangkat, dan template cetak.

> Repository ini hanya menangani sisi frontend. Validasi bisnis, otorisasi final, transaksi, persistensi utama, dan integritas data tetap menjadi tanggung jawab backend API.

## Daftar Isi

- [Gambaran Umum](#gambaran-umum)
- [Teknologi](#teknologi)
- [Persyaratan](#persyaratan)
- [Instalasi dan Menjalankan](#instalasi-dan-menjalankan)
- [Konfigurasi Environment](#konfigurasi-environment)
- [Build dan Deployment](#build-dan-deployment)
- [Struktur Repository](#struktur-repository)
- [Arsitektur Aplikasi](#arsitektur-aplikasi)
- [Modul Fungsional](#modul-fungsional)
- [Integrasi Backend API](#integrasi-backend-api)
- [Autentikasi dan Keamanan](#autentikasi-dan-keamanan)
- [State dan Penyimpanan Lokal](#state-dan-penyimpanan-lokal)
- [UI dan Design System](#ui-dan-design-system)
- [Printer, Scanner, dan Perangkat](#printer-scanner-dan-perangkat)
- [Testing dan Quality Checks](#testing-dan-quality-checks)
- [Standar Pengembangan](#standar-pengembangan)
- [Troubleshooting](#troubleshooting)

## Gambaran Umum

ACN Frontend merupakan Single Page Application (SPA) yang berjalan di browser. Aplikasi menggunakan:

- Vue 3 Composition API dan Single File Components.
- TypeScript dengan pemeriksaan tipe ketat.
- Vue Router untuk navigasi statis dan dinamis.
- Pinia untuk state aplikasi.
- Axios untuk komunikasi dengan backend.
- Tailwind CSS v4 untuk styling.
- Komponen UI bersama agar perilaku dan tampilan konsisten.
- Vite untuk development server dan production bundling.

Frontend mendukung konteks organisasi dan unit aktif. Menu dan route operasional dimuat berdasarkan navigasi yang dikirim backend serta diperiksa kembali melalui guard aplikasi.

## Teknologi

### Runtime

| Teknologi | Kegunaan |
|---|---|
| Vue 3 | UI dan Composition API |
| TypeScript | Static typing |
| Vue Router 4 | SPA routing dan navigation guards |
| Pinia | State management |
| Axios | HTTP client |
| Tailwind CSS 4 | Utility-first styling |
| `@lucide/vue` | Ikon |
| Vite 8 | Development server dan bundler |

### Library pendukung

| Library | Kegunaan |
|---|---|
| `html5-qrcode` | Pembacaan barcode/QR melalui kamera |
| `qrcode` | Pembuatan QR Code |
| `jsbarcode` | Pembuatan barcode |
| `localforage` | Abstraksi penyimpanan browser |
| `sortablejs` | Interaksi drag-and-drop |
| `uuid` | Pembuatan identifier |
| `@tiptap/vue-3` | Editor teks berbasis Tiptap |
| `vitest` | Unit testing |
| `@vue/test-utils` | Pengujian komponen Vue |
| `jsdom` | DOM environment untuk component tests |
| `eslint` | Pemeriksaan kualitas kode |
| `prettier` | Konsistensi format kode |
| `vue-tsc` | Type checking Vue dan TypeScript |

Versi dependency yang sebenarnya mengikuti `package.json` dan `package-lock.json`. Gunakan lockfile dan `npm ci` agar instalasi konsisten.

## Persyaratan

- Node.js **20.19 atau lebih baru**.
- npm yang sesuai dengan instalasi Node.js.
- Backend ACN berjalan dan dapat diakses untuk login serta fitur yang membutuhkan API.
- Browser modern berbasis Chromium, Firefox, atau Safari. Beberapa kemampuan perangkat seperti kamera membutuhkan secure context (HTTPS atau localhost).

Periksa versi:

```bash
node --version
npm --version
```

## Instalasi dan Menjalankan

### 1. Clone repository

```bash
git clone https://github.com/superday-beetech/frontend-final.git
cd frontend-final
```

### 2. Install dependency

```bash
npm ci
```

### 3. Siapkan environment lokal

Buat file `.env.development.local` jika konfigurasi default tidak sesuai. File lokal tersebut tidak boleh dimasukkan ke Git.

Contoh konfigurasi development standar:

```dotenv
VITE_APP_NAME=Cakra Enterprise
VITE_API_BASE_URL=/api/v1
VITE_USE_MOCK=false
VITE_DEV_API_TARGET=https://cakra.test
VITE_DEV_ALLOWED_HOSTS=cakra.test
VITE_DEV_CORS_ORIGINS=https://cakra.test
```

### 4. Jalankan development server

```bash
npm run dev
```

Vite menggunakan port **5173** dan bind ke `0.0.0.0`. Dengan konfigurasi default, host yang diizinkan adalah `cakra.test`.

Akses alamat development yang sesuai dengan konfigurasi DNS/hosts dan sertifikat lokal. Untuk pengujian dari HP atau perangkat LAN, ikuti [panduan konfigurasi perangkat dan jaringan](docs/device-network-setup.md).

### 5. Perintah pengembangan

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Menjalankan Vite development server |
| `npm run typecheck` | Memeriksa TypeScript dan tipe komponen Vue |
| `npm run check` | Alias pemeriksaan tipe |
| `npm run lint` | Menjalankan ESLint |
| `npm run test` | Menjalankan unit test sekali |
| `npm run test:watch` | Menjalankan Vitest dalam watch mode |
| `npm run build` | Typecheck lalu production build |
| `npm run preview` | Menjalankan preview hasil build |
| `npm run format` | Format file sesuai pola script Prettier |
| `npm run format:check` | Memeriksa format seluruh repository |
| `npm run gen:module` | Menjalankan generator modul |

## Konfigurasi Environment

Konfigurasi environment aplikasi dipusatkan di `core/config/env.ts`. Kode aplikasi sebaiknya membaca konfigurasi dari objek `env`, bukan menyebarkan akses langsung ke `import.meta.env`.

| Variabel | Default / keterangan |
|---|---|
| `VITE_APP_NAME` | Nama aplikasi; default `Cakra Enterprise` |
| `VITE_API_BASE_URL` | Base URL API; default `/api/v1` |
| `VITE_USE_MOCK` | Mengaktifkan mock hanya ketika mode development dan nilainya `true` |
| `VITE_DEV_API_TARGET` | Target proxy API dan uploads pada Vite; default `https://cakra.test` |
| `VITE_DEV_ALLOWED_HOSTS` | Daftar host development yang dipisahkan koma |
| `VITE_DEV_CORS_ORIGINS` | Daftar origin CORS development yang dipisahkan koma |
| `VITE_DEV_HTTPS_KEY` | Path private key HTTPS development |
| `VITE_DEV_HTTPS_CERT` | Path sertifikat HTTPS development |

**Catatan keamanan:**

- Semua variabel berawalan `VITE_` dapat masuk ke bundle browser. Jangan menyimpan password, API secret, private key, atau kredensial server di dalamnya.
- File `.env.*.local`, sertifikat, private key, dan file rahasia tidak boleh di-commit.
- Mock hanya untuk development. Jangan mengandalkan mock sebagai sumber data atau mekanisme fallback produksi.

## Build dan Deployment

### Production build

```bash
npm ci
npm run build
```

Script `build` otomatis menjalankan `typecheck` sebelum Vite melakukan bundling. Hasil build diarahkan ke:

```text
../cakra/public/acn
```

Konfigurasi Vite saat production:

- Base URL asset: `/acn/`
- Output directory: `../cakra/public/acn`
- Manifest: aktif
- Chunk terpisah untuk ikon, Vue/Pinia, dan dependency vendor.

Aplikasi production diakses melalui path:

```text
https://<host-backend>/acn/
```

Backend/web server harus mengarahkan route SPA ke entry point frontend sesuai konfigurasi deployment. Endpoint API tetap dilayani backend, bukan Vite.

### Preview hasil build

```bash
npm run preview
```

Preview Vite berguna untuk memeriksa bundle hasil build. Preview bukan pengganti pengujian deployment pada Apache/backend sebenarnya.

### Progressive Web App

Pada production, entry point aplikasi mencoba mendaftarkan service worker `/acn/sw.js` dengan scope `/acn/`. Pendaftaran service worker dilakukan setelah event `load`. Pastikan file service worker tersedia pada public output dan diuji pada origin HTTPS.

## Struktur Repository

Repository ini menggunakan struktur modular. Direktori `modules` berisi domain bisnis; `shared` berisi elemen lintas modul; `app` menangani bootstrap, layout, plugin, dan routing.

```text
frontend-final/
├── app/
│   ├── layouts/             # Main layout, POS layout, sidebar, topbar
│   ├── plugins/             # HTTP setup, directive, global error handler
│   ├── router/              # Static routes, guards, dynamic routes, view resolver
│   ├── views/               # Halaman aplikasi umum
│   ├── App.vue
│   └── main.ts
├── assets/
│   └── main.css             # Tailwind entry dan design tokens global
├── core/
│   ├── api/                 # HTTP client primitives, error normalization, types
│   ├── config/              # Environment configuration
│   ├── storage/             # Storage helpers
│   └── utils/               # Utility umum
├── docs/                    # Dokumentasi teknis frontend
├── modules/
│   ├── accounting/
│   ├── auth/
│   ├── backend/
│   ├── core/
│   ├── dashboard/
│   ├── finance/
│   ├── inventory/
│   ├── master/
│   ├── navigation/
│   ├── pharmacy/
│   ├── sales/
│   ├── system/
│   └── templates/
├── public/                  # Static public assets
├── shared/
│   ├── components/          # Komponen UI bersama
│   ├── composables/         # Composable lintas modul
│   ├── services/            # Service bersama
│   ├── stores/              # Shared Pinia stores
│   └── types/               # Shared TypeScript types
├── tests/                   # Test lintas modul
├── index.html
├── package.json
├── package-lock.json
├── tsconfig*.json
├── vite.config.ts
└── vitest.config.ts
```

### Aturan penempatan kode

- Kode khusus satu domain ditempatkan di `modules/<domain>`.
- Komponen, composable, service, store, dan type yang dipakai lintas domain ditempatkan di `shared`.
- Infrastruktur aplikasi seperti router, layout, bootstrap, dan global plugin ditempatkan di `app`.
- HTTP primitives dan utility tingkat dasar ditempatkan di `core`.
- Hindari membuat salinan komponen bersama hanya untuk mengatasi kebutuhan satu halaman. Perluas komponen bersama secara kompatibel bila memang merupakan kebutuhan lintas modul.

## Arsitektur Aplikasi

### Bootstrap

Entry point berada di `app/main.ts`. Urutan inisialisasi utama:

1. Membuat instance Vue.
2. Memasang Pinia.
3. Memasang Vue Router.
4. Mendaftarkan directive aplikasi.
5. Mengatur HTTP integration.
6. Mengaktifkan global error handler.
7. Memuat stylesheet utama.
8. Mount ke elemen `#app`.
9. Pada production, mendaftarkan service worker setelah halaman selesai dimuat.

Root component `app/App.vue` menyediakan router view, modal host, toast container, confirm dialog, dan inisialisasi tema.

### Routing

Routing dibagi menjadi:

- **Static routes:** login, dashboard, POS, halaman umum, dan route khusus yang memang didefinisikan di aplikasi.
- **Dynamic routes:** halaman operasional yang didaftarkan berdasarkan data menu/navigasi backend.
- **Navigation guards:** memulihkan sesi, memastikan konteks organisasi, memuat navigasi, memasang route dinamis, dan memeriksa permission route.

Route bisnis tidak boleh dianggap aman hanya karena disembunyikan dari sidebar. Backend tetap wajib memvalidasi autentikasi dan izin setiap request.

### Layout

- `MainLayout.vue`: layout utama aplikasi dengan navigasi dan area konten.
- `PosLayout.vue`: layout khusus transaksi POS.
- Komponen layout seperti sidebar, topbar, profile, organization switcher, notifikasi, dan quick drawer berada di `app/layouts/components`.

### Modul dan boundary

Modul bisnis mengelola view, API adapter/service, composable, komponen, dan type domain masing-masing. Hindari ketergantungan silang yang tidak perlu. Khususnya:

- Inventory umum berada di `modules/inventory`.
- Fitur stok khusus alur farmasi berada di `modules/pharmacy/inventory`.
- Keuangan umum berada di `modules/finance`, bukan di dalam modul pharmacy.
- Fitur POS dan transaksi penjualan berada di `modules/sales`.

## Modul Fungsional

Daftar berikut menjelaskan cakupan folder modul yang ada di repository. Ketersediaan menu aktual ditentukan oleh konfigurasi navigasi dan permission dari backend.

| Modul | Cakupan frontend |
|---|---|
| `auth` | Login, pemulihan sesi, pemilihan organisasi/unit, store autentikasi dan organisasi |
| `navigation` | Pengambilan struktur navigasi, state sidebar, registrasi route dinamis |
| `dashboard` | Dashboard utama serta ringkasan dashboard sales, inventory, finance, accounting, pharmacy, procurement, distribution, dan master data |
| `backend` | Administrasi navigasi/menu, pengaturan backend, pengelolaan struktur menu dan role |
| `core` | Perangkat dan jaringan, organisasi, unit organisasi, pengaturan inti |
| `master` | Data master seperti produk, kategori, unit, pelanggan, pemasok, dokter, bentuk sediaan, atribut produk dan label |
| `inventory` | Ringkasan stok, batch, pergerakan stok, lokasi, transfer, stock opname, penyesuaian, valuasi, kebijakan tracking dan metode costing |
| `sales` | POS, katalog produk, pelanggan, transaksi, pembayaran, shift kasir, receipt, riwayat, dan utilitas penjualan |
| `finance` | Transaksi kas, transfer kas, pengeluaran, pembayaran pelanggan/pemasok, dan laporan arus kas |
| `accounting` | Jurnal akuntansi dan laporan dan rekonsiliasi akuntansi |
| `pharmacy` | Alur farmasi pasien/resep, distribusi, pengadaan, penerimaan, retur, recall, stok farmasi, laporan dan pengaturan operasional |
| `templates` | Template dokumen/struk, desain label produk, renderer, konfigurasi printer dan profil cetak |
| `system` | Komponen dan halaman pendukung sistem, termasuk UI showcase |

### Catatan cakupan

Folder modul menunjukkan implementasi frontend yang tersedia, bukan jaminan seluruh alur backend telah aktif atau seluruh fitur siap produksi. Sebelum mengaktifkan alur bisnis, pastikan endpoint, permission, konfigurasi organisasi/unit, dan skenario transaksi backend telah tersedia serta diuji.

## Integrasi Backend API

### HTTP client

Gunakan instance `http` dari `core/api/client.ts` atau API adapter/service modul yang sudah ada. Hindari membuat instance Axios baru di setiap halaman.

Konfigurasi client saat ini mencakup:

- Base URL dari `VITE_API_BASE_URL`.
- Timeout request 15 detik.
- `withCredentials: true` untuk session cookie.
- Header `Accept` untuk JSON dan Problem Details.
- Header `X-Requested-With`.
- Header identitas perangkat `X-ACN-Device-Key` dan token perangkat yang valid bila tersedia.
- CSRF token untuk request yang mengubah data.
- Normalisasi error backend agar pesan yang diterima UI konsisten.
- Penanganan global untuk response 401 di luar endpoint probe autentikasi.

### CSRF

Untuk metode yang tidak aman (selain GET, HEAD, OPTIONS), client mengambil CSRF token dari meta tag atau endpoint `/csrf`, kemudian mengirimkannya melalui:

```http
X-CSRF-TOKEN: <token>
```

Token disimpan dalam memori aplikasi. Jika backend merespons 419, cache token dibersihkan agar dapat diambil ulang.

### Error handling

Gunakan normalisasi error yang tersedia di `core/api/errors.ts`. UI sebaiknya:

- Menampilkan pesan validasi yang relevan.
- Tidak menampilkan detail internal server kepada pengguna.
- Memberi feedback loading, sukses, gagal, dan kondisi kosong.
- Menangani error jaringan dan timeout.
- Tidak menganggap request berhasil sebelum response backend menyatakan berhasil.

Jangan menyamakan error jaringan dengan transaksi gagal secara definitif jika status transaksi belum diverifikasi. Untuk proses keuangan, inventory, dan POS, gunakan mekanisme idempotensi/status reconciliation yang disediakan backend.

## Autentikasi dan Keamanan

- Sesi autentikasi dikelola oleh auth store dan backend session.
- HTTP request menggunakan credential cookie.
- Route guard memulihkan sesi sebelum membuka halaman yang membutuhkan autentikasi.
- Konteks organisasi dan unit aktif disinkronkan sebelum menu dinamis dimuat.
- Permission route dapat didefinisikan pada metadata route dan diverifikasi oleh guard.
- Backend tetap menjadi sumber otoritatif untuk permission dan validasi akses.
- Identitas perangkat digunakan sebagai konteks terminal; IP bukan identitas keamanan.
- Jangan menyimpan password, secret backend, atau data sensitif di localStorage maupun source code.
- Jangan menaruh token akses rahasia pada URL, log, toast, atau error UI.

## State dan Penyimpanan Lokal

### Pinia

Gunakan Pinia untuk state lintas halaman/domain, misalnya:

- Autentikasi dan sesi.
- Organisasi dan unit aktif.
- Navigasi/menu.
- Pengaturan aplikasi.

State lokal komponen tetap menggunakan `ref`, `reactive`, dan `computed` bila tidak perlu dibagikan lintas halaman.

### Browser storage

IndexedDB/local storage dapat digunakan untuk kebutuhan yang memang memerlukan persistensi browser, misalnya identitas terminal, preferensi, cache tertentu, dan antrean offline sesuai implementasi modul.

Ketentuan:

- Browser storage bukan pengganti database backend.
- Jangan menyimpan rahasia yang dapat memberi akses penuh ke sistem.
- Tangani storage yang tidak tersedia, diblokir, rusak, atau gagal dibaca.
- Selalu validasi data hasil parsing sebelum dipakai.
- Jangan melakukan akses properti tanpa memastikan object tersedia.
- Perubahan data bisnis harus tetap dikonfirmasi backend.

### Offline

Dukungan offline tidak berarti seluruh aplikasi dapat beroperasi tanpa server. Sesi offline dan antrean lokal yang tersedia memiliki batasan sesuai implementasi POS. Operasi tulis harus mengikuti aturan sinkronisasi, validasi server, dan rekonsiliasi transaksi. Jangan mengasumsikan semua endpoint atau modul mendukung offline.

## UI dan Design System

### Styling

- Tailwind CSS v4 melalui plugin Vite.
- Token global dan base styling berada di `assets/main.css`.
- Mendukung tema terang/gelap melalui class `dark`.
- Menggunakan token warna primary, surface, border, text, radius, shadow, dan motion.
- Mendukung density compact dan reduced motion.

### Ikon

Gunakan **`@lucide/vue`** untuk ikon Vue. Jangan menambahkan kembali package ikon lama atau memakai prefix ikon yang sudah tidak menjadi standar proyek.

### Shared UI

Komponen lintas modul ditempatkan di `shared/components`. Sebelum membuat komponen baru, cari dahulu apakah fungsi sejenis sudah tersedia.

Kategori komponen bersama antara lain:

- Form dan input.
- Modal dan overlay.
- Offcanvas/drawer.
- Feedback: toast, alert, confirm.
- Table, pagination, dan data display.
- Navigasi dan header halaman.
- Scroll area dan theme control.

Gunakan komponen shared untuk menjaga konsistensi perilaku, ukuran, aksesibilitas, state loading, validasi, dan interaksi. Jangan membuat modal bersarang tanpa kebutuhan UX yang jelas.

### Prinsip UI

- Responsive untuk desktop, tablet, dan perangkat kasir.
- Gunakan label dan feedback yang jelas.
- Hindari tombol aksi yang tidak melakukan tindakan.
- Gunakan state loading/disabled untuk mencegah submit berulang.
- Tampilkan empty state dan error state yang informatif.
- Pertahankan akses keyboard dan focus-visible.
- Jangan mengorbankan konsistensi shared component demi styling ad hoc.

## Printer, Scanner, dan Perangkat

### Manajemen perangkat

Modul perangkat berada di `modules/core/devices`. Browser mendaftarkan terminal ke backend dan mengirim heartbeat. Halaman pengelolaan perangkat dapat menampilkan status, identitas, informasi IP yang terlihat oleh server, IP yang ditetapkan admin, dan pemetaan printer yang tersimpan untuk terminal.

Identitas perangkat disimpan melalui layanan konfigurasi printer. Jika penyimpanan browser tidak tersedia atau gagal, UI harus menangani kondisi tersebut secara eksplisit dan tidak mengakses properti identity yang null.

### Printer

Konfigurasi printer berada di modul `templates`, terutama layanan konfigurasi printer dan halaman pengaturan printer. Profil printer dapat digunakan untuk kebutuhan cetak seperti struk, label, invoice, laporan, dan dokumen, sesuai route/profile yang tersimpan.

Printer fisik yang tersedia bergantung pada sistem operasi, browser, driver, permission, dan koneksi terminal. Browser tidak dapat menjamin semua printer jaringan terdeteksi otomatis.

### Platform runtime dan adapter

Runtime tidak dikunci ke Tauri atau vendor desktop tertentu. Fondasi platform berada di `shared/platform`:

- `PlatformAdapterRegistry` mendaftarkan runtime yang benar-benar disediakan build.
- Runtime mengumumkan capability; modul meminta capability, bukan memeriksa `isTauri`, `isElectron`, atau user-agent.
- `PrinterAdapterRegistry` mendaftarkan driver cetak secara terpisah dari runtime.
- Pengaturan global `Platform.runtimePolicy` dibaca melalui Settings store yang sudah ada. Organisasi/unit dapat mempersempit kebijakan melalui Organization Settings.
- Identitas terminal dan profil printer tetap disimpan per workstation melalui backend.

Detail administrasi, format kebijakan, prioritas scope, dan cara menambahkan runtime/driver baru tersedia di [docs/PLATFORM-CONFIGURATION.md](docs/PLATFORM-CONFIGURATION.md).

Penambahan Tauri di masa mendatang harus berupa adapter runtime dan driver perangkat yang terdaftar, bukan perubahan vendor-specific pada modul bisnis.

### Barcode dan QR

- `html5-qrcode` digunakan untuk pembacaan barcode/QR melalui kamera.
- Scanner USB/Bluetooth dengan mode keyboard-wedge dapat mengirim hasil scan sebagai input keyboard.
- Hasil decode bukan bukti bahwa barcode terdaftar sebagai produk yang benar. Pencocokan identitas produk harus dilakukan terhadap data produk/backend.
- Akses kamera memerlukan HTTPS atau localhost dan izin kamera dari browser.

Panduan setup LAN/HTTPS tersedia di [docs/device-network-setup.md](docs/device-network-setup.md).

## Testing dan Quality Checks

Sebelum perubahan dianggap siap digabungkan, jalankan pemeriksaan berikut:

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```

Catatan:

- `npm run build` sudah menjalankan typecheck secara otomatis.
- Vitest menggunakan environment Node secara default.
- Untuk test komponen yang membutuhkan DOM, gunakan anotasi environment jsdom pada file test sesuai konfigurasi.
- File test saat ini menggunakan pola `*.spec.ts` di direktori `src` atau `tests` sebagaimana konfigurasi Vitest.
- Jangan menghapus atau melemahkan pemeriksaan TypeScript hanya untuk meloloskan build.
- Perubahan UI penting perlu diuji pada ukuran desktop dan mobile.
- Fitur yang menggunakan perangkat fisik perlu pengujian manual pada hardware/browser target.

## Standar Pengembangan

### TypeScript dan Vue

- Gunakan `<script setup lang="ts">` untuk komponen Vue baru.
- Definisikan type/interface untuk request, response, props, dan domain data.
- Hindari `any` kecuali ada alasan teknis yang jelas dan dibatasi.
- Hindari non-null assertion jika nilai dapat benar-benar null saat runtime.
- Validasi hasil API dan data storage sebelum digunakan.
- Bersihkan timer, listener, observer, dan resource perangkat saat komponen unmount.
- Hindari race condition dari request asynchronous yang dapat selesai setelah konteks halaman/organisasi berubah.

### API dan business logic

- Tempatkan API adapter/service dekat modul domain pemiliknya.
- Gunakan HTTP client bersama.
- Jangan menaruh aturan bisnis kritis hanya di frontend.
- Jangan menganggap tombol disabled atau menu tersembunyi sebagai kontrol keamanan.
- Untuk operasi stok, pembayaran, jurnal, dan transaksi, ikuti kontrak backend, status transaksi, dan idempotensi.
- Pertahankan kompatibilitas API kecuali perubahan kontrak memang disepakati.

### Perubahan komponen bersama

Perubahan pada shared component dapat berdampak ke banyak modul. Sebelum mengubah:

1. Cari seluruh pemakaian komponen.
2. Pertahankan API props/events yang sudah dipakai atau lakukan migrasi terencana.
3. Periksa slot, state internal, dan perilaku responsive.
4. Jalankan typecheck, unit test, dan build.
5. Uji halaman yang memakai komponen tersebut, bukan hanya halaman tempat perubahan dibuat.

### Git

- Kerjakan dari branch yang sesuai dengan alur repository dan integrasikan perubahan teruji ke `main`.
- Gunakan pesan commit yang menjelaskan tujuan perubahan.
- Jangan commit `node_modules`, hasil build, file environment lokal, credential, certificate, atau private key.
- Jangan menyatakan pekerjaan selesai hanya berdasarkan perubahan kode; laporkan hasil test/build yang benar-benar dijalankan.

## Troubleshooting

### API tidak dapat terhubung

- Pastikan backend berjalan.
- Periksa `VITE_API_BASE_URL` dan target proxy `VITE_DEV_API_TARGET`.
- Pastikan host/certificate sesuai.
- Periksa tab Network dan Console browser.
- Periksa CORS, cookie, CSRF, dan konfigurasi session pada backend.

### Login berulang atau kembali ke halaman login

- Periksa cookie session dan atribut SameSite/Secure.
- Pastikan frontend dan backend memakai hostname yang konsisten.
- Pastikan browser mengizinkan cookie.
- Periksa response endpoint autentikasi dan organisasi.
- Jangan mencampur akses menggunakan hostname dan IP jika session cookie dibuat untuk hostname tertentu.

### Kamera tidak dapat dibuka

- Gunakan HTTPS atau localhost.
- Izinkan kamera pada pengaturan browser.
- Pastikan kamera tidak sedang dipakai aplikasi lain.
- Periksa permission sistem operasi dan pilih perangkat kamera yang benar.
- Untuk perangkat LAN, ikuti [panduan HTTPS dan LAN](docs/device-network-setup.md).

### Identitas terminal tidak tersedia

- Periksa apakah IndexedDB dan localStorage diizinkan browser.
- Periksa private browsing atau kebijakan storage browser.
- Muat ulang halaman setelah memastikan storage dapat digunakan.
- Jangan menghapus identitas terminal sembarangan karena identitas tersebut dapat terkait dengan konfigurasi printer dan pendaftaran perangkat.

### Build gagal

```bash
npm ci
npm run typecheck
npm run build
```

Periksa error pertama yang muncul. Kesalahan TypeScript/Vue harus diperbaiki pada sumbernya, bukan ditutup dengan menonaktifkan pemeriksaan tipe.

### Halaman tidak ditemukan

- Pastikan route tersedia pada static route atau dikirim melalui navigasi backend.
- Pastikan user memiliki permission yang sesuai.
- Periksa apakah dynamic route sudah selesai didaftarkan.
- Pastikan konfigurasi base path deployment menggunakan `/acn/`.

## Dokumentasi Tambahan

- [ACN Grand Design — Enterprise Business Platform](docs/GRAND_DESIGN.md) — visi, arsitektur multi-bidang, domain, shared services, alur bisnis, dan panduan AI coding agent.
- [Device & LAN Network Setup](docs/device-network-setup.md)
- [Repository Frontend](https://github.com/superday-beetech/frontend-final)
- [Repository Backend](https://github.com/superday-beetech/backend-final)

---

**ACN Frontend — PT Adi Cakra Nata**  
Dokumentasi ini mengikuti struktur dan konfigurasi repository frontend. Perbarui bagian terkait ketika struktur modul, dependency, script, konfigurasi deployment, atau kontrak integrasi berubah.
