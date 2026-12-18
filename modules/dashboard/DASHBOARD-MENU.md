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
| Finance | `finance/FinanceDashboardView` | `modules/finance/views/FinanceDashboardView.vue` |
| Accounting | `dashboard/AccountingDashboardView` | `modules/dashboard/views/AccountingDashboardView.vue` |
| Pharmacy / Operasional | `master/DashboardView` | `modules/master/views/DashboardView.vue` |

Example menu configuration (adjust the URL path and menu identifiers to your own database):

```json
{
  "title": "Dashboard Inventory",
  "path": "/url-inventory-yang-anda-tentukan",
  "component_key": "dashboard/InventoryDashboardView"
}
```

The dashboard views call existing authenticated APIs. Organization and unit scope are resolved by the backend session; do not send tenant IDs from the browser. KPI values are only shown where an existing endpoint provides the underlying data. The Inventory page explicitly labels its first-page stock sample and does not present that sample as a whole-organization stock valuation.
