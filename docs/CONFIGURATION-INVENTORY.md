# Inventaris Kandidat Konfigurasi — Frontend ACN ERP

Tanggal inventaris: 29 Desember 2026  
Branch acuan: `main`  
Repository: `superday-beetech/frontend-final`

## 1. Tujuan dan batas pemeriksaan

Dokumen ini mencatat definisi opsi, union types, default form, label, dan kebijakan yang berpotensi tersebar di Types, Services, composables, serta komponen frontend.

Tree repository menemukan **73 file** pada jalur bernama `types` atau `services`. Tidak semuanya mengandung hardcode konfigurasi. Pembacaan langsung dilakukan pada file prioritas di bagian 3; daftar lainnya adalah cakupan penelusuran lanjutan, bukan klaim bahwa semuanya harus dipindah.

Frontend adalah konsumen metadata konfigurasi, bukan sumber otoritatif kebijakan bisnis. Semua nilai yang mempengaruhi transaksi harus divalidasi dan diputuskan backend.

## 2. Infrastruktur settings yang sudah ada

| Lokasi | Kondisi yang terlihat | Catatan |
|---|---|---|
| `shared/services/settings.service.ts` | Mengambil kelompok pengaturan dari `/backend/setting-api` | Jalur global `settings`. |
| `shared/stores/settings.store.ts` | Menyimpan nilai berdasarkan `class.property`, initialize, reset, generation guard | Fondasi konsumsi global sudah ada. |
| `shared/composables/usePlatformSetting.ts` | Adapter pengambilan setting platform | Perlu cek integrasi tipe/metadata registry. |
| `modules/backend/types/setting-fields.ts` | Hanya menyediakan fallback input berdasarkan tipe; daftar opsi dan label tidak lagi didefinisikan di file ini | Metadata UI dibaca dari API global `settings.field_*`. |
| `modules/core/settings/api/organization-settings.api.ts` dan types/composables | CRUD pengaturan organisasi/unit | Jalur `tbl_settings` terpisah. |
| `shared/platform/platform-configuration.ts` | Default policy `enabledRuntimeIds: ['web']`, disabled/required capabilities | Harus dipisahkan antara capability contract teknis dan override aman. |
| `shared/platform/platform-policy.service.ts` | Membaca `platform.runtimePolicy` dari API tenant, cache localStorage per org/unit | Perlu validasi metadata dan versioning; cache bukan sumber otoritatif. |

## 3. File prioritas yang dibaca langsung

| Lokasi | Definisi/nilai yang terlihat | Klasifikasi awal | Arah |
|---|---|---|---|
| `modules/backend/types/setting-fields.ts` + `modules/backend/views/SettingView.vue` | Renderer fallback dan editor metadata field; Theme/Platform menerima opsi dari API | G/R | Label, input, opsi, warna opsi, placeholder, rows, dan deskripsi disimpan pada definisi global `settings`. |
| `modules/inventory/types/inventory.ts` | Union `tracking_method`, `costing_method`, `issue_strategy`, `expiry_policy`, `location_type`, status/movement types | R + C | Metadata pilihan bisnis diselaraskan dengan backend. Enum status transaksi dan kontrak API tetap tipe kode. |
| `modules/procurement/types/purchaseOrder.ts` | Status PO, purchase_mode, event_type, workflow step keys | Campuran R/C | Opsi proses dapat dijelaskan metadata; status/event contract dan lifecycle tetap backend-defined. |
| `modules/procurement/types/purchaseOrderForm.ts` | `NumberMode = auto|manual`, `purchase_mode = delivery|pickup`, discount mode | O/U + R | Mode yang diizinkan dikirim dari metadata/backend; bentuk payload dan tipe statis tetap kode. |
| `modules/sales/types/sales.ts` | PaymentMethod cash/transfer/qris/debit/credit/other, status, discount/tax/settlement modes, additional charge types | Campuran R/C | Metode pembayaran dan biaya aktif dapat metadata; status transaksi/settlement invariant tetap kode. |
| `modules/pharmacy/settings/services/operatingSettingsService.ts` | Mode distribution/patient/hybrid, flags, available_modes, labels; endpoint settings khusus | O/U + R | Konsumsi response backend; hindari menduplikasi mode dan label di frontend. |
| `modules/procurement/components/WorkflowConfigModal.vue` | Workflow step keys, default workflow name/labels, permission names, max 20 step, tahap final wajib | O/U + C | Label/default/options dari metadata; batas dan aturan workflow harus didefinisikan backend, bukan hanya UI. |
| `shared/platform/platform-configuration.ts` | Default runtime policy dan normalisasi arrays | G + C | Runtime policy metadata-driven; capability resolver/deny behavior tetap code-owned. |
| `shared/platform/platform-policy.service.ts` | Key `platform.runtimePolicy`, scope inference dari hasil server, localStorage cache | G/O/U + C | Key terdaftar di backend; tenant scope ditentukan backend; cache hanya optimasi. |
| `modules/core/settings/composables/useSettingsData.ts` | Jenis setting disimpulkan dari data API | R | Pertahankan API-driven, jangan menambah daftar kategori paralel. |

### Catatan konsistensi yang perlu ditindaklanjuti

- Inventory frontend mendefinisikan `weighted_average`, sementara kebutuhan costing sebelumnya juga menyebut Average; backend service yang diperiksa hanya menerima `fifo|weighted_average`. Jangan menambah opsi lain sebelum backend mendukungnya secara end-to-end.
- Sales frontend mempunyai union payment method; daftar metode aktif idealnya datang dari konfigurasi/master pembayaran. Namun status pembayaran dan settlement mode bukan opsi bebas.
- Pharmacy mode dan label sudah dikirim backend, tetapi frontend tetap mendefinisikan union mode. Union dapat dipertahankan untuk kontrak TypeScript, sedangkan daftar pilihan runtime/label harus berasal dari response metadata.
- Workflow modal memiliki batas maksimum 20 langkah di frontend. Batas yang benar harus divalidasi backend dan dipublikasikan melalui metadata agar tidak berbeda.
- Daftar `SETTING_FIELDS` dan injeksi default Theme/Platform di composable sudah dihapus. Migration backend menambahkan definisi Theme/Platform ke tabel global `settings`; jalankan migration sebelum mengharapkan field baru muncul pada UI.

## 3A. Implementasi metadata field global

- \`SettingItem.field\` membawa metadata field dari endpoint \`/backend/setting-api\`.
- \`SettingView.vue\` menyediakan editor untuk jenis input, label, placeholder, jumlah baris, deskripsi, daftar opsi, nilai opsi, dan warna opsi.
- \`useSettings\` mempertahankan metadata pada baris saat load/restore dan mengirimkannya kembali melalui payload \`bulk-save\`.
- Metadata bukan lagi daftar opsi hardcoded di frontend. \`setting-fields.ts\` hanya menentukan input fallback jika metadata belum tersedia.
- Tipe kontrak frontend tetap diperlukan untuk keamanan TypeScript, tetapi pilihan runtime berasal dari backend.

## 4. Peta kandidat frontend per domain

| Domain | File kandidat | Fokus inventaris |
|---|---|---|
| Global settings / Platform | `modules/backend/types/setting-fields.ts`, `modules/backend/types/settings.ts`, `shared/composables/usePlatformSetting.ts`, `shared/platform/*`, `shared/services/settings.service.ts`, `shared/stores/settings.store.ts` | Metadata field, pilihan, default, capability policy, cache dan scope. |
| Inventory | `modules/inventory/types/inventory.ts`, `modules/inventory/services/inventoryService.ts`, `productRecallService.ts` | Tracking, costing, issue strategy, expiry, location type, movement/status labels. |
| Procurement | `modules/procurement/types/*`, `purchaseOrderService.ts`, `goodsReceiptService.ts`, `puchaseInvoiceService.ts`, `replenishmentService.ts`, `WorkflowConfigModal.vue` | Purchase mode, number mode, workflow options, toleransi dan default form. |
| Sales / POS | `modules/sales/types/sales.ts`, `modules/sales/services/*`, `cashierService.ts`, `salesWorkflowService.ts` | Payment method, charge type, discount/tax/settlement options, reservation/sync settings. POS code tidak diubah pada tahap inventaris. |
| Pharmacy | `modules/pharmacy/settings/services/operatingSettingsService.ts`, `modules/pharmacy/inventory/types/inventory.ts`, `modules/pharmacy/patient/services/prescriptionService.ts`, `replenishment/services/replenishmentService.ts` | Operating mode, layanan aktif, review, replenishment dan pilihan domain farmasi. |
| Master | `modules/master/services/*`, `modules/master/types/*` | Category/customer/unit/type options: utamakan master API, bukan array hardcoded. |
| Finance / Accounting | `modules/finance/types/finance.ts`, `modules/accounting/types/accounting.ts`, services terkait | Status/jenis dokumen dan pilihan akun dari API; jangan menduplikasi chart of accounts. |
| Logistics / Returns / Distribution | `modules/logistic/*`, `modules/returns/*`, `modules/sales/distribution/*` | Delivery mode/status/return reason dan opsi fulfillment dari backend. |
| Printing / Devices | `modules/templates/types/print.ts`, `modules/templates/services/*`, `modules/core/devices/services/deviceIdentity.service.ts` | Printer transport/adapter, capability dan device preference. Credential tetap rahasia. |

## 5. Daftar file Types/Services hasil pemindaian repository

Tree `main` menemukan 73 file. Ini daftar cakupan untuk audit lanjutan; tidak berarti semua file harus menjadi setting.

```text
app/navigation/types.ts
core/api/types.ts
modules/accounting/services/accountingService.ts
modules/accounting/types/accounting.ts
modules/auth/types.ts
modules/backend/types/navigation.ts
modules/backend/types/setting-fields.ts
modules/backend/types/settings.ts
modules/core/devices/services/deviceIdentity.service.ts
modules/core/organization/types/organization.types.ts
modules/core/settings/types/organization-settings.types.ts
modules/finance/services/financeService.ts
modules/finance/types/finance.ts
modules/inventory/services/inventoryService.ts
modules/inventory/services/productRecallService.ts
modules/inventory/types/inventory.ts
modules/logistic/distribution/services/deliveryService.ts
modules/logistic/distribution/types/delivery.ts
modules/logistic/services/salesShipmentService.ts
modules/master/services/categoryService.ts
modules/master/services/categoryTypeService.ts
modules/master/services/customerService.ts
modules/master/services/dashboardService.ts
modules/master/services/doctorService.ts
modules/master/services/dosageFormService.ts
modules/master/services/dragClassService.ts
modules/master/services/masterCodeService.ts
modules/master/services/productService.ts
modules/master/services/supplierService.ts
modules/master/services/unitService.ts
modules/master/types/dashboard.ts
modules/master/types/masterMenu.ts
modules/navigation/types.ts
modules/pharmacy/inventory/services/inventoryService.ts
modules/pharmacy/inventory/types/inventory.ts
modules/pharmacy/patient/services/prescriptionService.ts
modules/pharmacy/replenishment/services/replenishmentService.ts
modules/pharmacy/report/services/reportService.ts
modules/pharmacy/settings/services/operatingSettingsService.ts
modules/procurement/services/goodsReceiptService.ts
modules/procurement/services/puchaseInvoiceService.ts
modules/procurement/services/purchaseOrderService.ts
modules/procurement/services/replenishmentService.ts
modules/procurement/types/goodsReceipt.ts
modules/procurement/types/purchaseInvoice.ts
modules/procurement/types/purchaseOrder.ts
modules/procurement/types/purchaseOrderForm.ts
modules/returns/services/returnsService.ts
modules/returns/types/returns.ts
modules/sales/distribution/services/distributionService.ts
modules/sales/distribution/types/distribution.ts
modules/sales/services/cashierService.ts
modules/sales/services/customer.service.ts
modules/sales/services/posOfflineSyncService.spec.ts
modules/sales/services/posOfflineSyncService.ts
modules/sales/services/posProductSearch.ts
modules/sales/services/productService.ts
modules/sales/services/salesOrderService.ts
modules/sales/services/salesService.ts
modules/sales/services/salesWorkflowService.ts
modules/sales/types/customer.ts
modules/sales/types/sales.ts
modules/templates/services/printTemplateService.ts
modules/templates/services/printTransportService.ts
modules/templates/services/printerConfigurationService.ts
modules/templates/services/printerService.ts
modules/templates/types/print.ts
shared/platform/types.ts
shared/services/notification.service.ts
shared/services/settings.service.ts
shared/types/calendar.ts
shared/types/icons.ts
types/global.d.ts
```

## 6. Aturan pemindahan dari frontend

1. Union type tidak otomatis dihapus. Pertahankan tipe kontrak untuk compile-time safety; runtime options/labels berasal dari backend metadata.
2. Jangan menyimpan daftar master (supplier, customer, account, location, product unit) di registry; gunakan API master.
3. Jangan jadikan frontend otoritas harga, pajak, diskon final, saldo, stok, permission, atau status transaksi.
4. Jangan menyimpan rahasia di `VITE_*`, localStorage, atau payload settings yang dikirim ke browser.
5. Cache harus memiliki scope dan versi; perubahan organisasi/unit harus mencegah data lama menimpa state baru.
6. `setting-fields.ts` kini hanya menyediakan fallback input generik; daftar opsi Theme/Platform dan default yang sebelumnya disuntikkan composable sudah dipindahkan ke definisi pada tabel global `settings` melalui migration backend.

## 7. Urutan migrasi frontend

1. Bangun kontrak TypeScript untuk Configuration Definition API (key, type, scope, default, options, validation, version).
2. Konsumsi metadata global dari API global settings dan metadata tenant dari API organisasi; jangan campur scope.
3. Ubah form yang memakai daftar opsi statis agar mengambil metadata; mulai dari Pharmacy operating mode dan Inventory policy, setelah backend contract siap.
4. Ubah Procurement workflow UI agar batas/step metadata dari backend, dengan server validation tetap final.
5. Migrasikan Sales payment/charge options setelah sumber data pembayaran dan API backend ditetapkan.
6. Hapus fallback hanya setelah consumer search dan regression test menunjukkan aman.


## Procurement policy screen

The Procurement policy screen is available at `modules/procurement/views/ProcurementPolicyView.vue` and is exported from `modules/procurement/index.ts`. The settings navigation entry can use component key `procurement/views/ProcurementPolicyView`. It loads `GET /procurement/purchase-api/policyConfiguration` and persists organization/unit overrides through the shared `organizationSettingsApi`; the backend remains authoritative when validating PO creation and updates.


## 8. Peta sumber penyimpanan yang diverifikasi

Inventaris kandidat di atas dilengkapi dengan pemetaan implementasi aktual pada [FRONTEND-SETTINGS-MAP.md](./FRONTEND-SETTINGS-MAP.md). Dokumen tersebut membedakan tabel global `settings`, override tenant `tbl_settings`, konfigurasi domain khusus Pharmacy/perangkat printer, dan cache browser. Gunakan peta tersebut sebelum memindahkan definisi atau nilai konfigurasi dari Types/Services.
