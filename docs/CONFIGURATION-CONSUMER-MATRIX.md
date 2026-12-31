# Configuration Key–Consumer Matrix — Frontend ACN ERP

Tanggal pemeriksaan: 1 Januari 2027  
Branch acuan: `main`  
Status: **matriks frontend berjalan; kandidat prioritas yang dibaca langsung.**  
Batas tahap: dokumentasi dan pemeriksaan statis saja. Tidak ada perubahan runtime.

Backend registry, validation and storage mapping are documented in the backend repository at `docs/architecture/CONFIGURATION-CONSUMER-MATRIX.md`. This document records frontend consumers and flags duplicate definitions; it does not make frontend authoritative for business rules.

## 1. Frontend key/consumer matrix

| Backend key / source | Frontend definition or contract | Consumer | Runtime source expected | Disposition |
|---|---|---|---|---|
| `inventory.tracking_method` | `InventoryTrackingMethod = none|lot|serial` in `modules/inventory/types/inventory.ts` | Inventory policy response and inventory/product policy forms | Backend Inventory policy configuration API; product-specific values from product policy API | Keep union for compile-time safety; don't duplicate options/defaults in components. |
| `inventory.issue_strategy` | `InventoryIssueStrategy = fifo|fefo|manual` | Inventory policy UI and stock issue consumers | Backend policy metadata | Keep type; runtime options must match registry. |
| `inventory.costing_method` | `InventoryCostingMethod = fifo|weighted_average` | Inventory policy/valuation UI | Backend policy metadata | Keep exact supported contract; no extra costing values without backend engine support. |
| `inventory.requires_expiry`, `inventory.allow_negative_stock`, `inventory.stock_managed` | Policy response fields in inventory types | Inventory policy UI and product policy consumers | Backend policy API; product overrides via product policy API | Boolean values and effective scope come from backend. |
| `sales.price_mode`, discount limits, tax mode/rate, sale date max age | No matching business-policy union in `modules/sales/types/sales.ts`; sales type file defines transaction payload/status contracts | Sales policy view and Sales forms/services | Backend Sales policy API; transaction validation by backend | Do not infer policy defaults from transaction types. Confirm every Sales path consumes backend policy. |
| Payment method | `PaymentMethod = cash|transfer|qris|debit|credit|other` in `modules/sales/types/sales.ts` | Sale payment payload and POS/payment UI | Payment-channel/account API or authoritative backend metadata | Candidate duplicate runtime option list. Type may remain as API contract, but active methods must not be assumed from union alone. POS remains read-only in this audit. |
| Settlement mode | `SettlementMode = paid|partial|receivable` | Sale posting payload and payment flow | Backend transaction lifecycle | Lifecycle contract, not ordinary setting. |
| Additional charge type | `AdditionalChargeType = donation|shipping|packaging|service|other` | Sales additional charge payload/UI | Charge master/API or backend metadata | Verify authoritative backend source before creating registry keys. |
| PO status / approval event / workflow status | `PurchaseOrderStatus`, approval event status and workflow step status in `modules/procurement/types/purchaseOrder.ts` | PO list/detail/history and workflow UI | Backend lifecycle response | Keep as code/API contract, not configurable options. |
| PO number mode | `NumberMode = auto|manual` in `purchaseOrderForm.ts` | PO create form | Backend request contract | Keep form type; server validation authoritative. |
| Purchase mode | Form payload field and backend accepted values `delivery|pickup` | PO create/edit form | Backend contract/metadata if user-selectable | Candidate for metadata only if backend supports policy changes; don't invent a settings key. |
| Pharmacy mode | `PharmacyOperatingMode = distribution|patient|hybrid` in `operatingSettingsService.ts` | Pharmacy operating settings page and its service | Pharmacy operating settings API fields `available_modes` and `mode_labels` | Keep union as compile-time contract; consume API options/labels rather than local duplicate lists. |
| Procurement workflow step keys / labels / permissions | Local `WorkflowStep` in `WorkflowConfigModal.vue`; permission options come from props | Workflow configuration modal | Backend workflow config and RBAC permission APIs | Permission names are API-driven. Step metadata and max step count currently need backend contract verification. |
| Platform runtime policy | `PlatformRuntimePolicy` in `shared/platform/types.ts`; fallback in `shared/platform/platform-configuration.ts` | Platform configuration composable and runtime capability resolution | Backend tenant setting `platform.runtimePolicy`; adapter capabilities are code-owned | Do not let user configuration claim unsupported capabilities. |
| Global setting field metadata | `modules/backend/types/setting-fields.ts` fallback input map | Global settings editor | Global settings API metadata `field_*` | Fallback renderer only; labels/options/default metadata are server-defined. |
| Organization settings | Core organization settings types/composables | Settings screens and domain policy views | Tenant settings API backed by `tbl_settings` | Scope/effective value comes from backend; frontend must not infer organization/unit scope. |

## 2. Exact file observations

### Inventory

`modules/inventory/types/inventory.ts` has policy response interfaces and compile-time unions for tracking, costing and issue strategy. It also defines expiry policy, location type, record statuses and movement types. The latter are API/domain contracts and must not be treated as editable setting options.

### Procurement

`modules/procurement/types/purchaseOrder.ts` describes lifecycle and approval states. `purchaseOrderForm.ts` defines auto/manual numbering and form state. Neither file is a registry of global business settings.

`modules/procurement/components/WorkflowConfigModal.vue` currently:
- limits the local form to 20 steps;
- uses local step keys and labels;
- chooses a default permission from available RBAC permissions;
- protects the final approval step in the UI;
- documents separation-of-duties expectations.

The UI guards are not sufficient proof of backend enforcement. Verify the workflow endpoint/service and persisted schema before deciding whether step count is metadata, workflow data, or an invariant.

### Sales

`modules/sales/types/sales.ts` defines payment method, discount mode, tax mode, settlement mode, additional charge type, and transaction statuses. These unions serve different purposes:
- transaction lifecycle types remain code contracts;
- payment method and additional charge values need an authoritative active source;
- discount/tax business policy must be resolved and enforced by backend.

Do not modify POS during this inventory phase.

### Pharmacy

`modules/pharmacy/settings/services/operatingSettingsService.ts` consumes the pharmacy settings endpoint and models `available_modes` and `mode_labels`. The backend currently sends these fields from `PharmacyOperatingModeService::normalize()`; use the response for runtime options and retain the union only as compile-time protection.

### Platform runtime policy

`shared/platform/platform-configuration.ts` has fallback policy values and normalizes runtime policy. `shared/platform/platform-policy.service.ts` reads `platform.runtimePolicy` from tenant settings and caches last-known data in localStorage under an organization/unit scope key. Cache is not authoritative and must never leak across tenant scopes.

### Global setting editor

`modules/backend/types/setting-fields.ts` maps setting data types to safe fallback input types. It is not the business configuration registry. Runtime labels, option lists and field metadata should continue to come from the global settings API.

## 3. Disposition rules

- Keep TypeScript unions for compile-time safety; do not automatically remove them when runtime options become API-driven.
- Do not define master-data lists (accounts, suppliers, customers, units, locations, products, payment accounts) in generic settings.
- Never let frontend decide final price, tax, discount acceptance, stock availability, permission, posting or transaction status.
- Keep cache scoped and version-aware; changing org/unit must invalidate or isolate prior tenant values.
- Do not make unsupported runtime capabilities configurable.
- Keep POS files unchanged until its separately agreed work stage.

## 4. Remaining frontend coverage

The 73-file inventory in `CONFIGURATION-INVENTORY.md` remains the coverage list. This matrix currently covers the priority policy types/services and selected shared platform/settings consumers. Remaining files must be opened and assigned one disposition each: backend metadata/API consumer, master-data consumer, transaction/API contract, code invariant, presentation-only constant, or no configuration candidate.

No claim is made that all 73 files have been semantically reviewed.


## 5. Disposition lanjutan — seluruh 73 kandidat Types/Services frontend

Setiap path pada daftar 73 file dalam `docs/CONFIGURATION-INVENTORY.md` telah dibuka dari `main` dan diberi disposition statis. TypeScript unions dan interfaces dipisahkan dari runtime options; service constants dipisahkan dari data yang memang datang dari API.

### 5A. Core, Backend, Auth, Navigation, Settings

| File | Hasil pembacaan dan consumer | Disposition |
|---|---|---|
| `app/navigation/types.ts`, `modules/navigation/types.ts` | Navigation position/response and dynamic menu contracts | API response contract; runtime menu comes from backend navigation. |
| `core/api/types.ts` | API envelope, pagination, list query and problem details | Shared transport contract; no business settings. |
| `modules/auth/types.ts` | User, dynamic menu, permissions, login and session organization context | Auth/session contract; permission and active org/unit supplied by backend. |
| `modules/backend/types/navigation.ts` | Menu position/section unions and navigation API response | UI/API contract; menu entries are DB/API-driven. Position values are bounded presentation contract, not a tenant setting. |
| `modules/backend/types/setting-fields.ts` | `DEFAULT_INPUTS` maps setting type to safe fallback input | Rendering fallback only; actual field metadata/options are server supplied. |
| `modules/backend/types/settings.ts` | Global setting row, field metadata and option types | Global Settings API contract; do not create parallel option arrays. |
| `modules/core/settings/types/organization-settings.types.ts` | Organization setting, file and scope contracts | Tenant Settings API contract; scope and effective values are backend-owned. |
| `shared/services/settings.service.ts` | Global setting group/row API | API adapter; no independent business configuration. |
| `shared/platform/types.ts` | Platform capability/adapter/runtime policy interfaces | Capability IDs are code/adapter contract; only policy overrides supported by backend can be persisted. |
| `shared/services/notification.service.ts` | Notification inbox and unread count API | API contract; no static notification policy options. |
| `types/global.d.ts` | Single app-mounted browser flag | Browser integration marker, not setting. |

### 5B. Organization, Device, Calendar, Icons

| File | Hasil pembacaan dan consumer | Disposition |
|---|---|---|
| `modules/core/organization/types/organization.types.ts` | Organization/unit status, pagination, CRUD and query contracts | Organization master/API data; status lifecycle remains backend contract. |
| `modules/core/devices/services/deviceIdentity.service.ts` | Device identity key, IndexedDB/localStorage persistence, browser-generated identifier | Device-local identity; not a global or tenant setting. Cache/device storage must not be treated as a server identity or authorization source. |
| `shared/types/calendar.ts` | Calendar view modes, event categories, visual theme and date state | UI presentation contract; user preference may be persisted separately if requested, but not ERP business policy. |
| `shared/types/icons.ts` | Static Lucide icon map | Presentation-only allowlist; dynamic menu icon string is resolved against this map. Not configuration. |

### 5C. Finance and Accounting

| File | Hasil pembacaan dan consumer | Disposition |
|---|---|---|
| `modules/accounting/services/accountingService.ts` | API endpoints for chart, mappings, journals and reports; organization/unit scope is backend-resolved | API adapter; account mappings and chart are organization accounting master data. |
| `modules/accounting/types/accounting.ts` | Account, mapping, journal, trial balance and ledger response types | Domain/API contract; mapping values come from backend, not hardcoded options. |
| `modules/finance/services/financeService.ts` | Finance API adapter, pagination helper page size 200 and multi-shape response normalization | API transport/pagination helper; do not expose as tenant business setting without a cross-module product requirement. |
| `modules/finance/types/finance.ts` | Payment, allocation, transfer and expense payload contracts; payment_method is string | Transaction contract; active payment methods/accounts should come from Finance master/API. |

### 5D. Inventory, Logistics, Returns, Distribution

| File | Hasil pembacaan dan consumer | Disposition |
|---|---|---|
| `modules/inventory/services/inventoryService.ts` | Inventory policy, stock, movement, adjustment, transfer and export API adapter | API consumer; inventory policy metadata/options and effective values must come from backend Registry. |
| `modules/inventory/services/productRecallService.ts` | Recall/batch types and recall API | Recall lifecycle and status are backend/domain data; not editable settings. |
| `modules/inventory/types/inventory.ts` | Policy fields/unions, stock, batch, movement, location, opname contracts | Keep compile-time unions; runtime tracking/issue/costing options must exactly match backend. Statuses, movement and location lifecycle remain API contracts. |
| `modules/logistic/distribution/services/deliveryService.ts` | Delivery API, draft/post/allocation and filters | API adapter; no local business option source. |
| `modules/logistic/distribution/types/delivery.ts` | Delivery statuses, items and allocation payload | Transaction lifecycle contract; no status setting. |
| `modules/logistic/services/salesShipmentService.ts` | Sales fulfillment delivery API and status filter | API adapter; status values remain backend lifecycle. |
| `modules/returns/services/returnsService.ts` | Return report API adapter and response unwrapping | API transport only. Error wrapper consistency is a separate engineering cleanup, not configuration. |
| `modules/returns/types/returns.ts` | Purchase/sales return type and report status fields | Transaction/API contract; return reason options should be backend master/API if introduced. |
| `modules/sales/distribution/services/distributionService.ts` | Distribution API adapter, list/create/detail operations | API adapter; no local policy. |
| `modules/sales/distribution/types/distribution.ts` | Distribution order/item/status contracts | Lifecycle contract; statuses are not configurable. |

### 5E. Master data

| File | Hasil pembacaan dan consumer | Disposition |
|---|---|---|
| `modules/master/services/categoryService.ts` | Category CRUD/search API; old category type array is commented out | API/master data; commented list must not be revived as source of truth. |
| `modules/master/services/categoryTypeService.ts` | Module-scoped category type options fetched from API | Correct API-driven master metadata; no local option list. |
| `modules/master/services/customerService.ts`, `supplierService.ts`, `unitService.ts` | Customer/supplier/unit CRUD and list API adapters | Master API consumers; do not move records/options into generic settings. |
| `modules/master/services/dashboardService.ts` | Dashboard overview/cash flow/top selling API | API adapter; report metrics are not configuration. |
| `modules/master/services/doctorService.ts`, `dosageFormService.ts`, `dragClassService.ts` | Pharmacy-related master CRUD/list API adapters | Master data; options must remain API-driven. |
| `modules/master/services/masterCodeService.ts` | Supplier/customer code metadata API | Correct API-driven consumer for code pattern/preview; backend master code schema is source. |
| `modules/master/services/productService.ts` | Product, unit, price and attribute payload/API contracts | Product/unit/price are master data; policy calculations are server-authoritative. |
| `modules/master/types/dashboard.ts` | Dashboard summary and reporting response interfaces | API contract; no settings candidate. |
| `modules/master/types/masterMenu.ts` | Static menu component registry and default key `product` | Presentation/router fallback only. Actual menu navigation should remain backend-driven; this registry maps known local components. |

### 5F. Pharmacy and Procurement

| File | Hasil pembacaan dan consumer | Disposition |
|---|---|---|
| `modules/pharmacy/inventory/services/inventoryService.ts` | Pharmacy inventory API adapter shares Inventory API | API adapter; avoid duplicate pharmacy inventory policy. |
| `modules/pharmacy/inventory/types/inventory.ts` | Pharmacy inventory response types | Domain/API contract; align shared inventory types when duplicate fields overlap. |
| `modules/pharmacy/patient/services/prescriptionService.ts` | Prescription lifecycle/event/request API types | Backend workflow contract; pharmacist review must be enforced by backend lifecycle, not frontend enum. |
| `modules/pharmacy/replenishment/services/replenishmentService.ts`, `modules/procurement/services/replenishmentService.ts` | Replenishment filters/results/default lead-time and cover-days fields | Both are API contract surfaces. Defaults should come from backend response; verify both consumers hit same endpoint and do not carry independent local defaults. |
| `modules/pharmacy/report/services/reportService.ts` | Report filters and report API response types; statuses such as slow/dead/new/moving | Report query contract; options may be report-specific presentation but not generic settings. |
| `modules/pharmacy/settings/services/operatingSettingsService.ts` | Pharmacy operating settings; API supplies available modes and labels | Runtime options/labels must use API response. Union remains compile-time contract. |
| `modules/procurement/services/goodsReceiptService.ts` | GR API and batch/serial post payload | API consumer; tracking mode should come from Inventory policy/product policy metadata, not local hardcoding. |
| `modules/procurement/services/puchaseInvoiceService.ts` | PI API, status/source filters, export | API adapter; status/source are lifecycle contracts. Filename spelling is legacy path and not configuration. |
| `modules/procurement/services/purchaseOrderService.ts` | PO policy configuration API and PO workflow operations | Backend supplies policy metadata/effective values; PO status/actions remain backend lifecycle. |
| `modules/procurement/types/goodsReceipt.ts` | GR status and tracking method contract | Keep type union; runtime tracking method from Inventory policy. |
| `modules/procurement/types/purchaseInvoice.ts` | Invoice statuses/source types, receipt allocations and payment-related data | Transaction lifecycle contract; no free setting. |
| `modules/procurement/types/purchaseOrder.ts` | File fetch failed once during this pass; prior inventory says PO status/approval/workflow contracts | **Not yet verified from full file content in this pass.** Re-fetch required before claiming exact type disposition. |
| `modules/procurement/types/purchaseOrderForm.ts` | Form types, discount mode and auto/manual number mode | Form/API contract; discount limits from backend Procurement policy; number mode server validated. |

### 5G. Sales and POS — read-only inventory

| File | Hasil pembacaan dan consumer | Disposition |
|---|---|---|
| `modules/sales/services/cashierService.ts` | Cashier shift, totals and report response interfaces | Cashier/shift API contract; no setting candidate. |
| `modules/sales/services/customer.service.ts`, `productService.ts` | POS customer/product API adapters and product search contracts | Master API consumers; keep POS runtime untouched. |
| `modules/sales/services/posOfflineSyncService.ts`, `posOfflineSyncService.spec.ts` | Offline queue status, IndexedDB storage and tenant/cashier-scoped exclusive Web Lock | Runtime queue/cache and concurrency invariant; not configurable business policy. No runtime change performed. |
| `modules/sales/services/posProductSearch.ts` | Search limit 200 and numeric fallback parsing | Search transport cap/safety default; not a user setting absent a product requirement. POS untouched. |
| `modules/sales/services/salesOrderService.ts` | SO statuses and API adapter | Backend transaction lifecycle; policy consumption still requires backend propagation verification. |
| `modules/sales/services/salesService.ts` | Sales policy response contract, CRUD/post/hold/cancel/number reservation API | Policy fields/options come from backend API; server owns enforcement. |
| `modules/sales/services/salesWorkflowService.ts` | Fulfillment/invoice/payment response and service adapters | Lifecycle and payment allocation contract; no independent settings source. |
| `modules/sales/types/customer.ts`, `modules/sales/types/sales.ts` | Customer contract; sale/payment/discount/tax/settlement/additional-charge unions | Keep lifecycle and payload types for compile-time safety. Payment and charge active options need backend Finance/charge source; tax/discount validation is server-owned. POS remains unchanged. |

### 5H. Printing and devices

| File | Hasil pembacaan dan consumer | Disposition |
|---|---|---|
| `modules/templates/services/printTemplateService.ts` | Template CRUD, paper/design JSON and template type | Template data is organization-owned design data; not global business settings. |
| `modules/templates/services/printTransportService.ts` | Chooses print profile by purpose and routes raw/HTML output | Runtime adapter service; printer assignment/profile from printer configuration API. |
| `modules/templates/services/printerConfigurationService.ts` | Print purpose, adapter, connection and device type contracts; printer adapter registry and settings store | Runtime capabilities belong installed adapters; assignment/profile belongs device/org configuration. Credentials and connection secrets must not be exposed as ordinary settings. |
| `modules/templates/services/printerService.ts` | Browser/QZ modes, QZ Tray script version and browser script loading | Adapter/integration implementation; supported adapter capability is code/deployment contract. Script version is dependency maintenance, not user setting. |
| `modules/templates/types/print.ts` | Print document and renderer contracts | API/rendering contract; no business setting. |

## 6. Consolidated frontend key/source disposition

- Registry-backed Inventory keys: six keys from backend Inventory policy registry. Frontend must consume policy API metadata and preserve exact compile-time unions.
- Registry-backed Sales keys: six keys. Frontend Sales policy response contract includes fields/options/effective scope; the backend still must ensure every Sales route consumes policy.
- Registry-backed Procurement keys: two discount keys. Frontend PO policy API consumes these values.
- Pharmacy operating mode and flags: remain domain-table-backed; options/labels are returned by API.
- Payment method and additional charge type: no generic configuration key approved yet; reconcile Finance/payment master and charge source first.
- Statuses, permissions, transaction lifecycle, print adapter capabilities, and device identity are not ordinary user-editable settings.
- Presentation constants (icon maps, calendar colors, component registries) remain code-owned unless a distinct user-facing preference feature is requested.

## 7. Explicit unresolved file/consumer checks

1. Confirm backend validation and persisted workflow configuration for `purchase_mode`, `number_mode`, workflow step keys and step limit; frontend type alone is not enforcement.
2. Trace backend policy propagation through Sales Order → fulfillment → Sales Invoice and ensure SO creation/update cannot bypass applicable discount/tax policy.
3. Trace Pharmacy `require_pharmacist_review`, `patient_service_enabled`, and `distribution_enabled` through all endpoints and workflow transitions.
4. Confirm both Pharmacy and Procurement replenishment services consume the same server-provided lead-time/cover-day defaults and establish where settings are persisted.
5. Confirm payment-method and additional-charge authoritative master/API sources across non-POS Sales and Finance.
6. Confirm print profile secrets and adapter settings are masked and scoped; browser-side cache is not authority.

## 8. Coverage declaration

- All 73 files were fetched and read successfully after retrying `modules/procurement/types/purchaseOrder.ts`. Its status, approval-event and workflow-step unions are backend lifecycle/API contracts; `purchase_mode` (`delivery|pickup`) and `number_mode` (`auto|manual`) are request/form contracts, not generic settings.
- No frontend runtime source was modified. POS files were read-only.
- This is static file-level inventory. It does not claim full runtime call-graph, browser integration or user-workflow verification.


## 9. Consumer alignment notes from backend trace

- Sales policy API is consumed by `salesService.getPolicyConfiguration()`, and Procurement policy API by `purchaseOrderService.getPolicyConfiguration()`. These are policy metadata consumers; the backend must enforce each applicable business path.
- Frontend Sales policy contract is not proof that Sales Order forms or services apply the same limits. Backend `SalesOrderService::create()` has a separate price/discount/tax path without visible shared Sales policy injection. Treat SO price/discount/tax behavior as a backend coverage gap until corrected.
- `PaymentMethod` and `AdditionalChargeType` remain compile-time contracts only. Their matching backend allowlists are static; no authoritative active payment method/charge master API has been proven. Do not make frontend local arrays authoritative.
- Pharmacy settings service consumes backend `available_modes`/labels, but persisted feature flags must be enforced by the backend workflow. The frontend cannot compensate for missing backend gating.
- Replenishment response includes default lead-time/cover-day values. Per-product/unit persisted settings and backend fallback values are the source; frontend must not invent a separate default.
- Purchase Order type verification is now complete: status and approval/workflow step types are lifecycle contracts; `purchase_mode` and `number_mode` are request contracts and need backend validation/metadata, not generic settings.

