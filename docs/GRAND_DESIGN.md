# ACN Grand Design — Enterprise Business Platform

> Dokumen arsitektur induk ACN untuk manusia dan AI coding agent. Menjelaskan visi platform, cakupan lintas bidang usaha, batas domain, arsitektur frontend/backend, data, integrasi, prinsip pengembangan, dan arah evolusi.

- **Platform:** ACN / Cakra Enterprise
- **Entitas:** PT Adi Cakra Nata
- **Tagline:** Integrated Commodity Ecosystem
- **Repository konteks:** `frontend-final` dan integrasinya dengan `backend-final`
- **Status dokumen:** Blueprint arsitektur. Tidak menyatakan semua modul atau proses target sudah selesai/aktif di production.

## 1. Tujuan dan cara membaca dokumen

Dokumen ini menjadi sumber konteks arsitektur untuk developer dan AI yang mengembangkan ACN. Gunakan untuk memahami:

1. ACN bukan aplikasi satu bidang, melainkan platform bisnis terpadu lintas sektor.
2. Fondasi bersama (Enterprise Core) dan layanan bisnis bersama (Shared Services).
3. Batas modul dan pemilik proses bisnis.
4. Hubungan organisasi, unit, user, role, permission, dan device.
5. Aliran proses bisnis lintas modul.
6. Aturan penempatan kode frontend dan integrasi backend.
7. Prinsip yang harus dijaga saat menambah fitur.

**Pembedaan penting:** dokumen ini menjelaskan desain dan arah. Untuk fakta implementasi, selalu periksa kode branch aktif, kontrak API, migration/database, konfigurasi, dan test. Jangan menganggap fitur target sudah tersedia hanya karena disebut di dokumen ini.

## 2. Ringkasan eksekutif

ACN adalah **platform enterprise modular, multi-business, multi-organization, dan multi-unit** untuk mengelola beberapa kegiatan usaha di dalam satu ekosistem.

Platform dapat digunakan untuk perdagangan komoditas, aggregator, distributor, grosir, retail, toko/warung, apotek, agribisnis, produksi, pengolahan, pengemasan, serta bidang lain yang kelak ditambahkan.

Prinsip utamanya:

> **One Enterprise Platform, Multiple Business Domains, Shared Core, Controlled Integration.**

ACN bukan kumpulan aplikasi terpisah yang hanya berbagi halaman login. ACN juga bukan satu modul raksasa yang mencampur semua aturan bisnis. Fondasinya dipakai bersama, sedangkan setiap domain memiliki proses, data, dan aturan yang jelas.

### 2.1 Sasaran

- Menyatukan proses bisnis yang saling berhubungan.
- Mengurangi duplikasi data dan fungsi umum.
- Mendukung banyak organisasi dan unit operasional.
- Mengaktifkan fitur sesuai kebutuhan organisasi/unit dan permission.
- Menghubungkan operasi dengan keuangan dan akuntansi.
- Menjaga traceability, audit, dan integritas transaksi.
- Memungkinkan bidang usaha baru berkembang tanpa membongkar fondasi.

### 2.2 Bukan tujuan desain

- Bukan membuat semua bidang usaha menggunakan satu workflow yang sama.
- Bukan memindahkan semua data ke satu tabel generik tanpa ownership.
- Bukan menjadikan frontend sebagai sumber kebenaran saldo, pembayaran, atau jurnal.
- Bukan memecah sistem menjadi microservices hanya demi tren teknis.
- Bukan menganggap semua modul yang direncanakan sudah siap produksi.

## 3. Visi dan konteks bisnis

ACN bertujuan membangun ekosistem yang menghubungkan produksi, pengadaan, komoditas, penyimpanan, distribusi, grosir, retail, dan layanan khusus melalui satu platform yang dapat berkembang.

Contoh bidang yang dapat dilayani:

- Perdagangan komoditas dan produk.
- Aggregator dan distributor.
- Grosir dan jaringan reseller.
- Retail, toko, dan warung.
- Apotek dan distribusi farmasi.
- Pertanian, peternakan, dan agribisnis.
- Produksi, pengolahan, dan packaging.

Ini adalah cakupan platform, bukan klaim bahwa semua bidang telah selesai diimplementasikan atau wajib digunakan setiap organisasi.

## 4. Prinsip arsitektur

1. **Multi-business:** mendukung proses dari berbagai jenis usaha.
2. **Multi-organization:** satu platform dapat mengelola beberapa organisasi.
3. **Multi-unit:** organisasi dapat memiliki cabang, toko, gudang, apotek, unit produksi, atau unit distribusi.
4. **Modular:** domain memiliki tanggung jawab, API, data, dan UI yang jelas.
5. **Shared services:** kemampuan lintas bidang tidak dibuat ulang pada setiap domain.
6. **Domain-specific:** aturan khusus bidang usaha tetap berada pada domain pemiliknya.
7. **Configuration over duplication:** variasi organisasi/unit ditangani melalui konfigurasi dan policy bila sesuai.
8. **Backend authoritative:** backend mengesahkan aturan bisnis dan transaksi.
9. **Auditability:** perubahan penting dapat ditelusuri.
10. **Evolvability:** modul baru dapat ditambahkan dengan menjaga kompatibilitas.

## 5. Grand architecture

```text
                    ACN / CAKRA ENTERPRISE
             Integrated Multi-Business Platform
                              |
              +---------------+----------------+
              |                                |
        User Channels                    External Channels
      Web ERP / POS / Admin             Partner / API / Apps
              |                                |
              +---------------+----------------+
                              |
                 APPLICATION EXPERIENCE
       Layout | Router | Navigation | UI | Workflow
                              |
                     ENTERPRISE CORE
       Auth | RBAC | Organization | Unit | Master Data
          Settings | Policy | Audit | Device Registry
                              |
                  SHARED BUSINESS SERVICES
       Inventory | Procurement | Sales | Finance | Accounting
              Reporting | Fulfillment | Notification
                              |
                     BUSINESS DOMAINS
       Pharmacy | Agribusiness | Commodity Trading
        Wholesale | Retail | Production | Packaging
                              |
                    INTEGRATION BOUNDARY
            API Contracts | Events | Adapters | Jobs
                              |
                  DATA & INFRASTRUCTURE
       Relational DB | Files | Cache | Queue | Search | Logs
```

Ini adalah **logical architecture**, bukan kewajiban memisahkan setiap lapisan menjadi server atau microservice sendiri. Backend modular dapat menjalankan banyak domain dalam satu aplikasi selama ownership dan batas tanggung jawabnya jelas.

### 5.1 Experience layer

Frontend menyajikan workspace yang sesuai dengan pekerjaan dan akses user: ERP/admin, dashboard, POS, procurement, inventory, pharmacy, finance, accounting, pengaturan, perangkat, dan template.

### 5.2 Enterprise Core

Menyediakan identitas, akses, organisasi, unit, master data, policy, settings, device registry, dan audit.

### 5.3 Shared Business Services

Kemampuan lintas domain seperti inventory, procurement, sales, finance, accounting, reporting, dan fulfillment. Shared service tidak berarti semua domain harus memiliki tampilan atau workflow yang sama.

### 5.4 Business Domains

Domain vertikal memuat aturan khusus bidang usaha. Domain menggunakan shared service melalui kontrak yang ditentukan, bukan mengambil alih kepemilikan data domain lain.

### 5.5 Integration & Infrastructure

Menghubungkan frontend, backend, domain internal, perangkat, dan sistem eksternal. Infrastruktur mencakup database, file, cache, queue, log, dan layanan teknis.

## 6. Enterprise Core

### 6.1 Authentication

Mengelola login/logout, sesi, identitas user, pemulihan sesi, dan konteks organisasi/unit yang dapat diakses. Authentication menjawab **siapa pengguna**, bukan apa yang boleh ia lakukan.

### 6.2 Authorization, RBAC, permission

Mengelola role/group, permission terhadap resource/action, akses menu/route, dan batas operasi. Frontend menggunakan permission untuk UX; backend tetap wajib memvalidasi setiap request. Menyembunyikan tombol bukan kontrol keamanan.

### 6.3 Organization dan Organization Unit

- **Organization:** entitas organisasi pemilik konteks bisnis/data.
- **Organization Unit:** unit operasional di dalam organisasi.
- **Membership:** hubungan user dengan organisasi/unit dan hak aksesnya.
- **Active Context:** organization/unit yang sedang digunakan pada sesi/request.

Konteks aktif harus konsisten di navigasi, API, form, list, transaksi, dan laporan. Pergantian konteks harus membersihkan atau memuat ulang state terkait. Data shared/nullable harus mempunyai aturan akses eksplisit; jangan menganggap semua data tanpa organization_id otomatis dapat diakses semua pihak.

### 6.4 Master Data

Master umum dapat mencakup produk, kategori, unit ukur, konversi, pelanggan, supplier, atribut, klasifikasi, dan referensi lainnya. Setiap jenis master harus memiliki ownership dan aturan sharing. Master khusus farmasi tidak boleh dipaksakan menjadi atribut generik tanpa desain domain.

### 6.5 Settings dan Policy

Pisahkan:
- Global/system settings.
- Organization settings.
- Unit/business policy.
- User preference.
- Device-local configuration.

Aturan inheritance/override harus jelas. Policy yang memengaruhi transaksi harus divalidasi backend.

### 6.6 Device Registry

Mengelola terminal terdaftar, device key, status, heartbeat, nama, informasi jaringan, dan relasi ke konfigurasi printer. IP address adalah atribut jaringan, bukan bukti identitas atau otorisasi.

### 6.7 Audit

Perubahan penting harus dapat ditelusuri: aktor, konteks organisasi/unit, waktu, objek, perubahan, dan alasan jika diperlukan. Audit utama dilakukan backend.

## 7. Shared Business Services

### 7.1 Inventory

Inventory generik mengelola persediaan dan pergerakan:

- Stock overview, lokasi, dan hierarki lokasi.
- Goods receiving, stock in/out, movement ledger.
- Lot/batch, serial, expiry.
- Transfer antar lokasi/unit sesuai policy.
- Stock adjustment dan stock opname.
- Stock valuation.
- Inventory policy dan tracking settings.

Metode costing yang harus didukung desain ACN: **FIFO, FEFO, dan Average**. Metode tracking: **none, lot/batch, serial**.

Pemisahan wajib:
- Inventory umum: `modules/inventory`.
- Tampilan/workflow stok khusus farmasi: `modules/pharmacy/inventory`.
- Pharmacy tidak menjadi pemilik inventory generik.
- Backend adalah sumber kebenaran saldo, movement, dan costing.

Jangan membuat ledger atau sumber saldo kedua yang bertentangan.

### 7.2 Procurement

Alur konseptual:

```text
Purchase Request (jika digunakan)
          -> Purchase Order
          -> Approval
          -> Goods Receipt
          -> Purchase Invoice
          -> Supplier Payment / Allocation
          -> Accounting Journal
          -> Purchase Return (jika terjadi)
```

PO, approval, receipt, invoice, payment, allocation, journal, dan return adalah dokumen/peristiwa berbeda. Penerimaan dan pembayaran parsial harus dapat direpresentasikan. Status posting dan integritas transaksi wajib ditentukan backend.

### 7.3 Sales dan POS

Sales menangani transaksi lintas channel: order, customer, pricing, discount, charge/tax sesuai policy, payment, return, fulfillment, receipt, dan reporting.

POS adalah workspace retail/cashier di dalam domain sales, bukan sistem penjualan yang berdiri sendiri. Cakupan POS:
- Terminal dan identitas cashier.
- Shift, opening/closing balance.
- Cash in/out dan expense sesuai permission.
- Barcode/search, cart, payment.
- Hold/resume, cancel/void sesuai policy.
- Offline queue/sync jika tersedia.
- Receipt, riwayat per cashier/shift, dan laporan.

Riwayat cashier aktif harus dibedakan dari riwayat umum. Backend wajib memvalidasi scope dan izin.

### 7.4 Finance

Finance umum berada di **`modules/finance`**, bukan di dalam pharmacy. Cakupan: cash transaction, cash transfer, expense, customer payment, supplier payment, allocation, dan cashflow report.

Finance menangani keuangan operasional. Accounting menangani pencatatan akuntansi formal. Keduanya terintegrasi, tetapi bukan domain yang sama.

### 7.5 Accounting

Accounting mengelola chart of accounts, account mapping, accounting period, journal entry/lines, posting, locking, financial reports, reconciliation, dan audit.

Transaksi dari sales, procurement, inventory, finance, dan domain lain dapat menghasilkan peristiwa akuntansi melalui mapping backend. Jangan membuat jurnal final hanya dengan logika frontend.

### 7.6 Reporting

Reporting menyajikan informasi dari domain sumber. Laporan harus menjelaskan periode, organisasi, unit, filter, status posting, dan asal data. Reporting bukan pemilik transaksi.

### 7.7 Fulfillment dan Distribution

Mengelola picking, packing, pengiriman, delivery, dan status pemenuhan order. Dapat digunakan lintas perdagangan, distributor, retail, dan pharmacy dengan workflow khusus bila diperlukan.

## 8. Business Domains / Vertical Modules

### 8.1 Pharmacy

Pharmacy adalah domain vertikal khusus farmasi dengan dua kelompok proses:

**Patient service / prescription**
- Pasien dan layanan.
- Resep dan validasi resep.
- Dispensing dan penyerahan obat.
- Prescription timeline/events.
- Informasi dan aturan obat.
- Integrasi transaksi dan pembayaran.

**Wholesale / distribution**
- Pengadaan dan penerimaan produk farmasi.
- Batch dan expiry.
- Stok farmasi.
- Distribution order, picking, delivery.
- Return, recall, dan pelaporan distribusi.

Resep, pasien, dispensing, interaksi obat, dan recall adalah aturan pharmacy. Jangan memindahkannya ke inventory atau sales generik.

### 8.2 Agribusiness / Agriculture

Dapat mencakup komoditas pertanian/peternakan, budidaya, produksi, panen, grade, kualitas, penerimaan hasil, traceability, penyimpanan, pembelian produsen, dan penjualan.

### 8.3 Commodity Trading / Aggregator

Dapat mencakup sourcing, supplier/produsen, penawaran/permintaan, kontrak, pembelian/penjualan komoditas, grade, volume, satuan, pricing/rentang harga, settlement, delivery, margin, dan analisis perdagangan.

Domain ini memakai procurement, sales, inventory, finance, accounting, dan reporting sesuai kontrak. Aturan kontrak dan harga komoditas tetap milik domain trading.

### 8.4 Wholesale dan Distribution

Dapat mencakup reseller/customer, price tier, quotation, order, alokasi stok, pengiriman, retur, piutang/pembayaran, dan analisis distribusi.

### 8.5 Retail dan Store Operations

Menggunakan POS, inventory, sales, finance, dan reporting untuk toko/outlet/warung. Outlet dapat direpresentasikan sebagai unit atau struktur lain sesuai model organisasi backend.

### 8.6 Production, Processing, Packaging

Dapat mencakup BOM/formula, kebutuhan bahan baku, work order, pemakaian bahan, hasil produksi, waste/loss, quality control, packaging, label, dan traceability. Produksi bukan stock adjustment; ia membutuhkan domain dan workflow sendiri.

## 9. Contoh aliran lintas domain

### 9.1 Rantai komoditas

```text
Producer / Farmer / Supplier
          -> Sourcing / Trading
          -> Procurement
          -> Goods Receiving
          -> Inventory
          -> Processing / Packaging
          -> Inventory
          -> Wholesale / Distribution
          -> Sales / Order
          -> Fulfillment
          -> Customer / Reseller
          -> Finance + Accounting
          -> Reporting
```

### 9.2 Retail

```text
Procurement -> Goods Receipt -> Inventory
                                  |
                               POS/Sales
                                  |
                         Payment / Cashier Shift
                                  |
                          Finance / Accounting
                                  |
                               Reports
```

### 9.3 Pharmacy

```text
Supplier -> Pharmacy Procurement -> Goods Receipt
                                      |
                              Pharmacy Inventory
                                      |
                 +--------------------+-------------------+
                 |                                        |
          Patient / Prescription                  Distribution Order
                 |                                        |
         Prescription Validation                       Picking
                 |                                        |
             Dispensing                                  Delivery
                 |                                        |
          Patient Handover                           Customer/Outlet
                 +--------------------+-------------------+
                                      |
                              Finance / Accounting
```

### 9.4 Pembelian sampai pembayaran supplier

```text
PO -> Approval -> Goods Receipt -> Purchase Invoice
                                      |
                              Supplier Liability
                                      |
                              Supplier Payment
                                      |
                              Payment Allocation
                                      |
                               Journal Posting
```

Diagram adalah alur konseptual. Detail status, partial receipt/payment, retur, dan syarat posting mengikuti kontrak backend.

## 10. Model konteks dan isolasi data

Request operasional secara konseptual melewati:

```text
Authenticated User
       -> Membership / Permission
       -> Active Organization
       -> Active Organization Unit
       -> Module / Business Policy
       -> Business Resource / Transaction
```

Tidak semua resource harus mempunyai scope organisasi/unit yang sama. Setiap domain harus mendefinisikan ownership dan sharing secara eksplisit.

Aturan:
- Query list/detail dibatasi pada scope sah.
- ID dari URL bukan bukti hak akses.
- Backend memvalidasi organization/unit.
- Pergantian konteks memicu refresh state.
- Cache key mempertimbangkan konteks jika data berbeda.
- Data shared memiliki aturan akses eksplisit.

Bedakan konsep:
- User = aktor.
- Role/group = kumpulan kewenangan.
- Permission = izin resource/action.
- Organization = konteks entitas.
- Unit = konteks operasional.
- Device = terminal/perangkat.

## 11. Arsitektur frontend

Repository `frontend-final` mengimplementasikan experience layer:

- `app/`: bootstrap, router, layouts, plugins, global UI.
- `core/`: environment, API primitives, storage, utilities.
- `shared/`: komponen, composables, services, stores, types lintas domain.
- `modules/`: UI, service/adapter, composables, dan types per domain.
- `assets/`: stylesheet dan design tokens.
- `public/`: aset statis.
- `docs/`: dokumentasi.

| Modul frontend | Tanggung jawab |
|---|---|
| `modules/auth` | Login, sesi, pemilihan organisasi |
| `modules/navigation` | Menu, navigasi, route dinamis |
| `modules/core` | Organisasi, unit, device, settings inti |
| `modules/backend` | Administrasi menu/navigation dan settings backend |
| `modules/dashboard` | Ringkasan dashboard lintas domain |
| `modules/master` | Master data umum |
| `modules/inventory` | Inventory generik |
| `modules/sales` | Sales dan POS |
| `modules/finance` | Keuangan operasional |
| `modules/accounting` | Akuntansi |
| `modules/pharmacy` | Workflow khusus farmasi |
| `modules/templates` | Template, label, receipt, printer |
| `modules/system` | Utilitas sistem |

### 11.1 Aturan penempatan kode

Sebelum membuat fitur:
1. Tentukan domain pemilik proses.
2. Tentukan apakah fitur shared atau domain-specific.
3. Cari implementasi yang sudah ada.
4. Tempatkan view, service, type, dan composable pada domain pemilik.
5. Gunakan shared UI untuk kebutuhan lintas domain.
6. Jangan membuat duplikasi hanya karena perbedaan tampilan.

### 11.2 Routing dan navigation

Static route menangani route inti. Dynamic route dapat dibentuk dari navigation backend. Guard menangani sesi, active organization/unit, permission UI, dan kesiapan route. Route tersembunyi bukan keamanan; backend tetap memvalidasi request.

## 12. API dan tanggung jawab frontend/backend

### Frontend bertanggung jawab atas
- Rendering dan interaksi.
- Form state dan UX validation.
- Loading, empty, success, error state.
- Request orchestration.
- Navigasi dan presentasi permission.
- Integrasi browser/perangkat.

### Backend bertanggung jawab atas
- Authentication dan authorization final.
- Tenant/org/unit scope.
- Validasi aturan bisnis.
- Database transaction dan concurrency.
- Idempotency.
- Inventory balance dan costing.
- Payment allocation.
- Journal posting.
- Audit event dan integritas data.

Gunakan HTTP client bersama di `core/api/client.ts` dan service/adapter domain. Jangan membuat Axios instance baru per halaman tanpa alasan.

Backend menggunakan error response terstruktur (termasuk Problem Details). Frontend harus memetakan error ke feedback aman, mempertahankan informasi validasi dan request identifier yang berguna, serta tidak menampilkan stack trace.

### 12.1 Transaksi kritis

Untuk stok, uang, hutang/piutang, dan jurnal:
- Disable button bukan perlindungan duplikasi yang cukup.
- Backend perlu transaction, lock, unique constraint, idempotency, atau kontrol concurrency yang sesuai.
- Frontend menangani double click, timeout, refresh, dan response terlambat.
- Jika hasil request ambigu, periksa status/reconciliation sebelum mengulang.
- Status dokumen berasal dari response backend.

## 13. Keamanan dan audit

- HTTPS pada production.
- Session cookie HttpOnly sesuai konfigurasi backend.
- CSRF untuk request mutasi.
- Permission diperiksa backend.
- Jangan menyimpan secret backend dalam bundle frontend.
- Jangan menaruh token rahasia pada URL, log, atau toast.
- Validasi file upload di backend.
- Device registration tidak sama dengan device authorization.
- Cegah kebocoran data organisasi melalui list, detail, export, cache, dan autocomplete.
- Audit penting dilakukan backend.
- Error UI tidak membocorkan detail internal.

## 14. Perangkat operasional

ACN dapat dipakai pada server/laptop utama, komputer kasir, laptop admin, tablet, dan ponsel.

### 14.1 Device identity

Identitas terminal menghubungkan browser/perangkat dengan pendaftaran dan konfigurasi lokal. Storage dapat dihapus atau gagal. Tangani identity null, storage unavailable, data corrupt, dan registrasi ulang. Device name bukan identitas unik; gunakan stable device key sesuai kontrak backend.

### 14.2 IP address

Bedakan IP yang diamati backend, IP assignment admin, loopback, dan IP di balik reverse proxy. IP bukan autentikasi. Jika request berasal dari server sendiri, backend mungkin melihat 127.0.0.1/::1; trusted proxy memengaruhi interpretasi IP.

### 14.3 Printer dan scanner

Printer dikonfigurasi per terminal dan kebutuhan cetak (receipt, label, invoice, report, document). Printer kasir A tidak otomatis printer kasir B. Scanner dapat memakai kamera atau keyboard-wedge. Barcode berhasil dibaca belum tentu produk yang cocok; cocokkan dengan master/backend. Kamera membutuhkan HTTPS atau localhost dan izin browser.

## 15. Dashboard, menu, dan feature availability

Menu aktual dipengaruhi permission, organization/unit, modul yang diaktifkan, policy, dan navigation backend. Route yang ada di frontend bukan bukti fitur aktif. Jangan menampilkan placeholder sebagai fitur produksi. Dashboard mengambil data dari domain sumber, bukan angka statis yang menyerupai data nyata.

## 16. Roadmap arsitektural

Urutan yang disarankan (status harus diverifikasi, bukan diasumsikan):

**Foundation — Enterprise Core**
- Authentication, RBAC, organization/unit.
- Navigation, master data.
- Settings, policy, device registry, audit.

**Shared Operations**
- Inventory, procurement, sales/POS, return.
- Finance dan reporting.

**Financial Integrity**
- Accounting mapping dan journal integration.
- Posting lock, idempotency, reconciliation.
- Period closing, audit, backfill sesuai kebutuhan.

**Vertical Domains**
- Pharmacy patient service dan distribution.
- Agribusiness/production.
- Commodity trading/aggregator.
- Wholesale/distribution.
- Processing/packaging.

**Advanced Capabilities**
- Fulfillment, external integrations, analytics, automation, multi-channel, supply-chain traceability.

Halaman frontend saja tidak menjadikan fitur selesai. Kesiapan perlu mencakup backend, database, permission, validasi, transaksi, test, dan UX.

## 17. Cara mengambil keputusan arsitektur

Untuk setiap kebutuhan baru, jawab:
1. Siapa pemilik proses?
2. Apakah lintas bidang atau domain-specific?
3. Apa ownership data dan scope organisasi/unit?
4. Apakah sudah ada shared service?
5. Apa kontrak API dan permission?
6. Apakah menyentuh stok, uang, hutang/piutang, atau jurnal?
7. Bagaimana concurrency, idempotency, dan audit dijaga?
8. Bagaimana UX desktop/mobile/perangkat?
9. Bagaimana test dan validasi dilakukan?
10. Apakah perubahan memengaruhi modul lain?

| Kebutuhan | Domain yang tepat | Jangan |
|---|---|---|
| Stok generik | Inventory | Membuat ledger kedua di Sales |
| Resep pasien | Pharmacy | Menaruh resep di master umum |
| Pembayaran supplier | Finance/Procurement | Menaruh finance umum di Pharmacy |
| Jurnal | Accounting | Membuat jurnal final hanya di frontend |
| POS | Sales | Membuat sales terpisah tanpa integrasi |
| Printer per terminal | Templates/Device | Satu konfigurasi global untuk semua kasir |
| Organization settings | Core Settings/Policy | Mencampur dengan global settings |
| Harga/kontrak komoditas | Commodity Trading | Memaksakan semua aturan pada form produk generik |

## 18. Instruksi untuk AI coding agent

Bagian ini wajib dibaca AI yang mengerjakan repository ACN.

### 18.1 Sebelum mengubah kode

1. Baca `README.md` dan dokumen ini.
2. Periksa branch dan struktur repository aktual.
3. Baca implementasi file yang relevan, jangan menyimpulkan dari nama file.
4. Periksa service, type, route, store, shared component, dan test terkait.
5. Untuk dependensi backend, periksa kontrak API dan migration aktual.
6. Bedakan fitur yang sudah berjalan dari rencana.
7. Jangan mengarang endpoint, field, tabel, permission, atau fitur.

### 18.2 Aturan domain wajib

- ACN adalah multi-business platform, bukan aplikasi satu bidang.
- Inventory umum ada di `modules/inventory`.
- Finance umum ada di `modules/finance`, bukan pharmacy.
- Sales/POS ada di `modules/sales`.
- Accounting ada di `modules/accounting`.
- Workflow farmasi ada di `modules/pharmacy`.
- Pharmacy tidak mengambil alih inventory generik.
- Shared component ada di `shared` jika digunakan lintas domain.
- Core auth, organization, unit, device, settings tidak boleh diduplikasi sembarangan.

### 18.3 Larangan

- Jangan hardcode organization_id, unit_id, user_id, permission, atau policy.
- Jangan menganggap semua data milik satu unit.
- Jangan menjadikan localStorage database transaksi.
- Jangan menghitung saldo stok final di frontend.
- Jangan menganggap barcode valid berarti produk cocok.
- Jangan menganggap IP sebagai autentikasi.
- Jangan membuat aksi UI tanpa integrasi yang nyata.
- Jangan menghapus typecheck/test untuk menutupi error.
- Jangan mengklaim test/build lulus tanpa menjalankannya.
- Jangan mengubah schema/API yang tidak diperlukan.
- Jangan membuat mock data terlihat seperti transaksi production.
- Jangan membuat duplicate API client atau shared component tanpa alasan.

### 18.4 Standar implementasi

- Vue 3 Composition API dan TypeScript.
- Gunakan shared HTTP client dan service domain.
- Gunakan shared UI jika tersedia.
- Gunakan `@lucide/vue` sesuai dependency repository.
- Tangani null/undefined dari API dan browser storage.
- Bersihkan timer, listener, observer, dan resource saat unmount.
- Cegah race condition dan stale response saat konteks berubah.
- Pertahankan kontrak props/events shared component.
- Sediakan loading, empty, error, success, responsive, dan accessibility state.
- Tambahkan test relevan.
- Jalankan typecheck, lint, unit test, build sesuai dampak.

### 18.5 Laporan hasil kerja AI

AI harus menyampaikan:
1. Tujuan dan masalah.
2. Root cause.
3. File yang diubah dan alasan.
4. Perubahan API/database jika ada.
5. Test/build yang benar-benar dijalankan dan hasilnya.
6. Risiko atau hal yang belum diverifikasi.
7. Commit/branch jika sudah di-commit.

Jangan menyebut pekerjaan selesai jika user meminta implementasi tetapi yang dilakukan hanya laporan atau rekomendasi.

## 19. Glossary

| Istilah | Arti |
|---|---|
| Enterprise Core | Fondasi identitas, akses, organisasi, master, policy, audit |
| Business Domain | Area proses dengan aturan dan ownership sendiri |
| Shared Service | Kemampuan lintas domain melalui kontrak |
| Organization | Entitas organisasi pemilik konteks bisnis/data |
| Organization Unit | Unit operasional dalam organisasi |
| Active Context | Organization/unit aktif user |
| RBAC | Role-based access control |
| Permission | Izin terhadap resource/action |
| Device | Terminal/browser/perangkat operasional |
| POS | Workspace transaksi retail/kasir |
| Inventory | Persediaan dan pergerakannya |
| Procurement | Pengadaan |
| Fulfillment | Pemenuhan order dan pengiriman |
| Finance | Keuangan operasional |
| Accounting | Pencatatan dan pelaporan akuntansi |
| Pharmacy | Domain layanan dan distribusi farmasi |
| Policy | Aturan operasional yang dikonfigurasi dan divalidasi |
| Idempotency | Perlindungan agar pengulangan request tidak menggandakan efek |
| Reconciliation | Pencocokan status/data antar proses atau sumber |

## 20. Penutup

ACN dibangun sebagai platform terpadu untuk menghubungkan berbagai kegiatan usaha dalam satu fondasi enterprise. Keberhasilan desain bergantung pada keseimbangan antara layanan bersama dan otonomi domain.

Setiap perubahan harus menjaga:
- Core yang konsisten.
- Batas domain yang jelas.
- Isolasi dan traceability data.
- Kontrak integrasi yang eksplisit.
- Transaksi penting yang dijaga backend.
- UX konsisten lintas perangkat.
- Kemampuan menambah bidang usaha tanpa merusak domain yang sudah berjalan.

Untuk detail implementasi, selalu verifikasi repository, API contract, migration, konfigurasi, dan test aktual.
