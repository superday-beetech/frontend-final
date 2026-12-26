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

Perubahan organisasi/unit dipantau oleh platform configuration watcher di application shell. Saat konteks berubah, kebijakan tenant dimuat ulang dan respons lama tidak boleh menimpa konteks terbaru. Untuk operasi service-layer, gunakan requirePlatformCapability() dari shared/platform/platform-access.service.ts; fungsi ini memastikan settings dan konteks tenant telah siap sebelum memutuskan capability.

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

## Integrasi lintas modul

- Printer service menjadi gerbang capability terpusat untuk semua pemanggil cetak, termasuk POS, label Inventory, dan dokumen Pharmacy. Operasi cetak memerlukan `printer.adapter.<id>` yang diiklankan runtime dan diizinkan kebijakan.
- Ekspor Inventory memerlukan `browser.file-download` sebelum meminta file dari API.
- Modul bisnis tidak boleh melakukan fallback diam-diam ke adapter yang lebih lemah atau capability yang dinonaktifkan. Jika runtime tidak mendukung operasi, tampilkan error yang dapat ditindaklanjuti.
- Operasi stok, resep, penjualan, pembayaran, dan jurnal tetap ditentukan backend; runtime capability tidak menggantikan RBAC maupun kebijakan bisnis.

## Status implementasi

Registry runtime/driver, pembacaan kebijakan global dan tenant, pembaruan otomatis saat organisasi/unit berubah, serta pemeriksaan capability pada layanan cetak dan ekspor Inventory telah diintegrasikan. Validasi akhir tetap memerlukan CI pada commit terbaru, uji browser lintas terminal, dan uji perangkat printer nyata. Jangan menganggap dukungan Tauri/Electron aktif sebelum adapter runtime dan bridge perangkat masing-masing benar-benar dipasang dan diuji.
