# Dashboard Frontend Menu Mapping

Dashboard pages are resolved by the dynamic menu system. No URL or route entry is hard-coded for the module dashboards in this folder. Set the menu `path` to any URL you prefer and set `component_key` to one of the exact values below.

| Menu | component_key | View |
|---|---|---|
| Dashboard utama | `dashboard/DashboardView` | `modules/dashboard/views/DashboardView.vue` |
| Data Induk / Master Data | `dashboard/MasterDataDashboardView` | `modules/dashboard/views/MasterDataDashboardView.vue` |
| Inventory | `dashboard/InventoryDashboardView` | `modules/dashboard/views/InventoryDashboardView.vue` |
| Procurement | `dashboard/ProcurementDashboardView` | `modules/dashboard/views/ProcurementDashboardView.vue` |
| Distribution | `dashboard/DistributionDashboardView` | `modules/dashboard/views/DistributionDashboardView.vue` |
| Sales / POS | `sales/DashboardView` | `modules/sales/views/DashboardView.vue` |
| Finance | `finance/FinanceDashboardView` | `modules/finance/views/FinanceDashboardView.vue` (modul mandiri, bukan bagian Pharmacy) |
| Accounting | `dashboard/AccountingDashboardView` | `modules/dashboard/views/AccountingDashboardView.vue` |
| Pharmacy | `pharmacy/DashboardView` | `modules/pharmacy/views/DashboardView.vue` (wrapper ke dashboard farmasi yang saat ini masih berada di Master) |

Example menu configuration (adjust the URL path and menu identifiers to your own database):

```json
{
  "title": "Dashboard Inventory",
  "path": "/url-inventory-yang-anda-tentukan",
  "component_key": "dashboard/InventoryDashboardView"
}
```

Finance berdiri sendiri di `modules/finance`; tidak ada dependensi atau path `modules/pharmacy` untuk dashboard Finance. Dashboard Pharmacy saat ini menggunakan hook `usePharmacyDashboard` dan service Master lama; wrapper di `modules/pharmacy/views/DashboardView.vue` disediakan agar menu Pharmacy memakai component key sesuai domainnya.\n\nThe dashboard views call existing authenticated APIs. Organization and unit scope are resolved by the backend session; do not send tenant IDs from the browser. KPI values are only shown where an existing endpoint provides the underlying data. The Inventory page explicitly labels its first-page stock sample and does not present that sample as a whole-organization stock valuation.
