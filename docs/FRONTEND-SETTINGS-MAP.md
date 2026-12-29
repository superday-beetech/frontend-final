# Peta Sumber Pengaturan Frontend ACN ERP

Tanggal pemeriksaan: 29 Desember 2026  
Branch acuan: `main`  
Repository: `superday-beetech/frontend-final`

Dokumen ini membedakan **sumber konfigurasi persisten**, **API pembaca/penulis**, dan **cache browser**. Nama halaman atau folder tidak menentukan tabel; yang menentukan adalah endpoint dan implementasi backend.

## 1. Aturan arsitektur

| Jenis | Penyimpanan | Pemilik scope | Dipakai untuk |
|---|---|---|---|
| Platform/global | `settings` | Platform / superadmin | Default global, metadata field, konfigurasi runtime |
| Tenant override | `tbl_settings` | Organisasi dan unit aktif | Penyesuaian kebijakan per organisasi/unit |
| Operasional khusus modul | Tabel/domain API khusus | Sesuai domain (unit, terminal, perangkat, dll.) | Data konfigurasi yang memiliki lifecycle/invariant sendiri |
| Cache browser | localStorage / memory | Browser/perangkat | Cache atau kompatibilitas saja; bukan sumber kebenaran |

**Jangan memindahkan semua konfigurasi ke satu tabel.** Gunakan `settings` untuk default platform, `tbl_settings` untuk override tenant, dan tabel/domain API khusus jika konfigurasi memiliki identitas atau lifecycle operasional sendiri.

## 2. Pemetaan yang sudah diverifikasi

| UI / fitur | Pembaca frontend | Penulis frontend | Sumber persisten yang dituju | Klasifikasi |
|---|---|---|---|---|
| Sistem → Pengaturan Aplikasi | `shared/services/settings.service.ts` → `GET /backend/setting-api`; `useSettingsStore` | `modules/backend/stores/useSettings.ts` → `PUT /backend/setting-api/bulk-save`; tambah class melalui `POST /add-class` | `settings` | Global/platform |
| Core → Organization Settings | `organizationSettingsApi.index()` → `GET /core/organization-settings`; `useOrganizationSetting()` | `organizationSettingsApi.save/deleteSetting/upload()` | `tbl_settings` | Tenant override |
| Platform runtime policy | `usePlatformSetting('Platform.runtimePolicy')` | Editor global melalui Settings UI; tenant melalui Organization Settings | Global `settings`, tenant `tbl_settings` | Global + tenant |
| Inventory Policy | `inventoryService.getPolicyConfiguration()` | `organizationSettingsApi.save/deleteSettingIfExists()` | Global `settings`; override `tbl_settings` | Global + organisasi/unit |
| Sales Policy | `salesService.getPolicyConfiguration()` | `organizationSettingsApi.save/deleteSettingIfExists()` | Global `settings`; override `tbl_settings` | Global + organisasi/unit |
| Procurement Policy | `purchaseOrderService.getPolicyConfiguration()` | `organizationSettingsApi.save/deleteSettingIfExists()` | Global `settings`; override `tbl_settings` | Global + organisasi/unit |
| Pharmacy Operating Mode | `pharmacyOperatingSettingsService.get()` → `GET /pharmacy/pharmacy-api/operating-settings` | `save()` → `POST /pharmacy/pharmacy-api/save-operating-settings` | API/tabel pengaturan operasional Pharmacy khusus | Domain khusus; bukan CRUD generik `tbl_settings` dari frontend |
| Printer profile, route, POS print preference | `printerConfigurationService.loadDevice()` | `printerConfigurationService.save()` | API konfigurasi perangkat/terminal (backend menggunakan `printer_device_configurations` dan identitas perangkat) | Domain perangkat |
| Printer cache / legacy POS printer | `localStorage` keys `acn.printer.configuration.cache.v1`, `acn.printer.configuration.v1`, `pos.printer` | Ditulis sebagai cache/migrasi kompatibilitas | Browser localStorage | Cache/legacy; bukan sumber otoritatif |

## 3. Jalur global: tabel `settings`

- `modules/backend/views/SettingView.vue` adalah editor global.
- `modules/backend/stores/useSettings.ts` menggunakan `/backend/setting-api` untuk membaca dan menyimpan kelompok pengaturan.
- `shared/services/settings.service.ts` dan `shared/stores/settings.store.ts` membangun cache key `Class.property`.
- `shared/composables/usePlatformSetting.ts` hanya untuk nilai global dari `settings`; jangan gunakan untuk `tbl_settings`.
- Metadata label, input type, options, placeholder, rows, dan deskripsi global dikirim oleh API; `modules/backend/types/setting-fields.ts` hanya menyediakan fallback renderer.

## 4. Jalur tenant: tabel `tbl_settings`

- `modules/core/settings/api/organization-settings.api.ts` adalah satu pintu API frontend.
- `modules/core/settings/composables/useOrganizationSetting.ts` membaca nilai tenant.
- `modules/core/settings/views/SettingsView.vue` mengelola scope organisasi/unit.
- Frontend tidak boleh mengirim `organization_id` atau `unit_id` sebagai otoritas. Backend menentukan konteks aktif dan memvalidasi scope.
- `organizationSettingsApi.deleteSetting()` menghapus override pada scope yang diminta; nilai induk akan berlaku kembali.

Urutan resolusi kebijakan adalah unit → organisasi → global → fallback definisi. Untuk tampilan scope unit, nilai induk yang dibandingkan adalah nilai organisasi efektif, bukan selalu nilai global.

## 5. Perbaikan inheritance pada Policy UI

Halaman Inventory, Sales, dan Procurement sekarang membandingkan nilai edit dengan nilai induk:
- Scope organisasi dibandingkan dengan nilai global.
- Scope unit dibandingkan dengan nilai organisasi efektif.
- Jika nilainya sama dengan induk, frontend menghapus override (bukan menyimpan duplikasi).
- Jika override belum ada, respons 404 dari operasi hapus diperlakukan sebagai kondisi idempoten; error lain tetap diteruskan.
- Jika nilainya berbeda, frontend melakukan upsert pada `tbl_settings`.

Backend tetap menjadi otoritas validasi kebijakan transaksi. Perubahan UI ini tidak menggantikan validasi server.

## 6. Konfigurasi khusus domain

### Pharmacy
Mode `distribution | patient | hybrid`, layanan aktif, dan kewajiban review apoteker diambil dari endpoint Pharmacy khusus. Union TypeScript di frontend berfungsi sebagai kontrak tipe; `available_modes` dan `mode_labels` dari server adalah sumber opsi runtime. Jangan memindahkannya ke `tbl_settings` tanpa migrasi backend dan rencana kompatibilitas.

### Printer dan POS
Profil printer, rute cetak, dan preferensi POS disimpan per identitas perangkat/terminal melalui layanan printer. localStorage hanya dipakai untuk cache, migrasi nilai lama, dan mode kompatibilitas. Jangan menyimpan identitas terminal, nama printer fisik, port, atau kredensial ke global `settings`.

### Email
Belum ditemukan halaman frontend khusus untuk pengaturan SMTP dalam pemindaian jalur UI ini. Editor global generik dapat menampilkan kelompok setting yang dikembalikan API, tetapi relasi persis antara EmailSettingsService dan tabel penyimpanan harus dipastikan dari backend sebelum mengubah jalur atau memigrasikan rahasia SMTP. Password SMTP tidak boleh dikirim kembali ke browser dalam respons publik.

## 7. Temuan dan batas pemeriksaan

1. Drawer edit pada Organization Settings sebelumnya hanya menampilkan notifikasi sukses tanpa memanggil API. Alur tersebut sekarang dihubungkan ke operasi upsert tenant dan mempertahankan nilai file yang sudah terpasang saat metadata file diedit.
2. Dua tabel utama sudah dipisahkan di frontend: `settings` melalui `/backend/setting-api`, dan `tbl_settings` melalui `/core/organization-settings`.
3. Policy Inventory, Sales, dan Procurement membaca konfigurasi gabungan dari endpoint domain, lalu hanya menulis override tenant.
4. Pharmacy dan printer bukan contoh penggunaan generik `tbl_settings`; keduanya memakai endpoint domain khusus.
5. POS General Settings dan POS Payment Integration saat ini masih placeholder “Segera hadir”; jangan menganggap sudah mempunyai penyimpanan konfigurasi.
6. Penelusuran ini mencakup file frontend yang relevan dan endpoint yang dirujuk. Ini bukan bukti bahwa seluruh migrasi backend telah dijalankan pada database lokal.
7. SMTP/email belum dinyatakan selesai atau dipindahkan. Lakukan pemeriksaan dan migrasi backend terpisah agar nilai rahasia lama tidak hilang.

## 8. Aturan implementasi untuk modul baru

1. Tentukan scope dan pemilik konfigurasi sebelum membuat form.
2. Global default gunakan `settings` dan `usePlatformSetting` / Settings API.
3. Override organisasi/unit gunakan `tbl_settings` dan Organization Settings API.
4. Konfigurasi operasional yang memerlukan versioning, device identity, audit, atau transaksi gunakan API/tabel domain khusus.
5. Opsi runtime dan label berasal dari metadata/API; TypeScript union dipertahankan untuk validasi compile-time, bukan sebagai satu-satunya daftar opsi runtime.
6. localStorage hanya cache atau migrasi sementara. Jangan jadikan sumber otoritatif untuk konfigurasi bisnis lintas perangkat.
7. Semua perubahan scope harus memuat ulang konfigurasi dengan proteksi stale response.
8. Semua keputusan transaksi tetap divalidasi backend.
