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
