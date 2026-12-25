# Platform Configuration

## Tujuan

ACN ERP tidak mengunci aplikasi pada Tauri, Electron, browser, atau vendor runtime tertentu. Runtime merupakan adapter yang mendaftarkan kemampuan yang benar-benar tersedia. Kebijakan platform menentukan runtime dan capability mana yang diizinkan.

## Sumber konfigurasi

- Tabel global settings: kebijakan platform. Key yang digunakan fondasi ini adalah Platform.runtimePolicy (JSON).
- Tabel tbl_settings: override organisasi/unit melalui mekanisme Organization Settings yang sudah ada. Override hanya boleh berlaku untuk key yang dinyatakan dapat dioverride oleh kebijakan platform.
- printer_device_configurations dan managed_devices: konfigurasi dan identitas workstation yang sudah ada.

Jangan menyimpan nama printer fisik, port, token perangkat, atau identitas terminal di pengaturan global.

## Mengelola kebijakan melalui UI

1. Buka Sistem → Pengaturan Aplikasi.
2. Jika grup Platform belum ada, buat class Platform.
3. Tambahkan property runtimePolicy dengan tipe JSON.
4. Simpan kebijakan global. Jika grup Platform sudah tersedia, editor menambahkan default runtimePolicy sebagai baris baru yang dapat disimpan.
5. Untuk membatasi organisasi/unit, buka Organization Settings dan buat setting bernama platform.runtimePolicy dengan nilai JSON yang sama. Pilih scope organisasi atau unit. Scope yang lebih rendah hanya boleh mempersempit runtime/capability dari scope di atasnya.

Contoh awal untuk global: enabledRuntimeIds berisi web, sedangkan disabledCapabilities dan requiredCapabilities berupa array kosong. Jangan mengaktifkan ID runtime yang adapter-nya belum terpasang.

Setelah konteks organisasi atau unit diganti, pemanggil konfigurasi harus menjalankan refresh(true) agar kebijakan tenant dimuat ulang dan respons lama yang masih berjalan tidak menimpa konteks terbaru. Resolver menolak penggunaan capability sebelum kebijakan global dan tenant selesai dimuat.

## Registry printer

Printer provider tidak lagi memakai union ID tertutup pada UI atau backend. Driver mendaftarkan ID, label, protokol, deteksi perangkat, dan operasi cetaknya melalui PrinterAdapterRegistry. ID lama browser, qz, dan electron tetap diterima agar konfigurasi workstation lama tidak hilang.

Ketersediaan driver pada UI mengikuti capability runtime dengan pola printer.adapter.<driver-id>. Runtime Web saat ini mengumumkan browser dan qz. Driver Electron yang terdaftar tidak otomatis ditampilkan atau diizinkan pada runtime Web. Runtime desktop baru dapat mendaftarkan driver sendiri dan mengumumkan capability yang sesuai.

## Registry runtime

Adapter didaftarkan melalui platformAdapterRegistry.register(). ID adapter bersifat stabil dan bebas vendor, misalnya web, tauri.desktop, atau custom.kiosk. Daftar ini tidak tertutup; runtime baru tidak membutuhkan perubahan pada modul bisnis.

Setiap adapter mengumumkan capability yang didukung. Modul meminta capability, bukan memeriksa nama runtime. Contoh: printer.native, scanner.usb, browser.camera.

## Kebijakan global

Contoh nilai Platform.runtimePolicy:

```json
{
  "enabledRuntimeIds": ["web", "tauri.desktop"],
  "disabledCapabilities": ["printer.native"],
  "requiredCapabilities": []
}
```

Runtime yang belum terdaftar tidak akan dianggap tersedia meskipun ID-nya tercantum pada kebijakan. Kebijakan global juga dapat menetapkan defaultPrinterAdapterId untuk jalur cetak fallback; pemetaan profil printer per terminal tetap menjadi prioritas.

## Prinsip keamanan dan fallback

- Backend tetap menjadi otoritas autentikasi, RBAC, tenant, transaksi, stok, dan keuangan.
- Capability yang tidak tersedia atau dinonaktifkan harus menghasilkan status unavailable; jangan diam-diam berpindah ke implementasi lain yang lebih lemah.
- Web adapter hanya mengumumkan kemampuan browser dan system print dialog; tidak mengklaim akses senyap ke printer lokal.
- Konfigurasi global tidak boleh mengandung rahasia atau token workstation.
- Jangan mengirim organization_id/unit_id dari frontend sebagai otoritas scope. Backend menentukan konteks tenant.
- Jangan membuat modul bisnis memeriksa isTauri, isElectron, user-agent, atau nama vendor. Gunakan registry dan capability resolver.

## Status implementasi

Fondasi registry dan pembacaan kebijakan global telah ditambahkan. Pengelolaan visual kebijakan platform, validasi schema sisi backend, serta pemetaan override organisasi/unit harus diintegrasikan dengan halaman Settings yang sudah ada sebelum pengaturan ini dinyatakan siap digunakan administrator.
