# Dashboard Registry

Semua halaman dashboard ditempatkan di `modules/dashboard/views/`. Service, composable, type, dan domain API tetap berada di modul pemilik datanya; pemindahan view tidak memindahkan kepemilikan data bisnis.

## Daftar dashboard dan component key

| Menu | component_key | File dashboard |
|---|---|---|
| Dashboard utama | `dashboard/DashboardView` | `modules/dashboard/views/DashboardView.vue` |
| Master Data | `dashboard/MasterDataDashboardView` | `modules/dashboard/views/MasterDataDashboardView.vue` |
| Inventory | `dashboard/InventoryDashboardView` | `modules/dashboard/views/InventoryDashboardView.vue` |
| Procurement | `dashboard/ProcurementDashboardView` | `modules/dashboard/views/ProcurementDashboardView.vue` |
| Distribution | `dashboard/DistributionDashboardView` | `modules/dashboard/views/DistributionDashboardView.vue` |
| Sales / POS | `dashboard/SalesDashboardView` | `modules/dashboard/views/SalesDashboardView.vue` |
| Finance | `dashboard/FinanceDashboardView` | `modules/dashboard/views/FinanceDashboardView.vue` |
| Accounting | `dashboard/AccountingDashboardView` | `modules/dashboard/views/AccountingDashboardView.vue` |
| Pharmacy | `dashboard/PharmacyDashboardView` | `modules/dashboard/views/PharmacyDashboardView.vue` |

## Aturan menu dinamis

URL menu tetap dapat diatur dari database. `path` menentukan URL, sedangkan `component_key` menentukan view. Jangan memasukkan URL ke dalam komponen dashboard.

Contoh:

```json
{
  "title": "Dashboard Inventory",
  "path": "/url-inventory-yang-anda-tentukan",
  "component_key": "dashboard/InventoryDashboardView"
}
```

Resolver pada `app/router/views.ts` sudah mencari komponen melalui glob `modules/**/views/**/*.vue`, sehingga semua dashboard terpusat ini tetap dapat dipanggil dengan component key dinamis.

## Batas tanggung jawab

- Semua file halaman dashboard berada di folder ini.
- Service dan tipe data tetap memakai modul domain masing-masing, misalnya `modules/finance/services`, `modules/inventory/services`, dan `modules/sales/services`.
- Dashboard utama mengambil ringkasan lintas operasional.
- Finance tetap dashboard Finance tersendiri; bukan bagian Pharmacy.
- Pharmacy tetap dashboard Pharmacy tersendiri.
- Angka dashboard harus berasal dari API. Jangan menampilkan angka contoh atau nilai statis sebagai data operasional.
- URL tidak boleh di-hardcode pada dashboard.
