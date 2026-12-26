# Module Boundary: Procurement and Pharmacy

## Architectural decision

Procurement is a first-class ERP module. It is not a child of Pharmacy and must not depend on Pharmacy domain code.

- Frontend generic purchasing workflows live in `modules/procurement/`.
- Backend purchasing APIs and business services live in `modules/Procurement/`.
- Finance owns supplier payment execution and financial controls; Procurement consumes those capabilities for invoice settlement visibility and allocation workflows.
- Inventory owns stock balances, batches, locations, movements, and valuation. Goods Receipt in Procurement calls the Inventory domain to receive posted goods.
- Accounting owns journal generation, posting controls, and reconciliation.

## Pharmacy boundary

Pharmacy remains responsible for pharmacy-specific workflows such as prescriptions, dispensing, patient services, recalls, and pharmacy replenishment recommendations.

The pharmacy replenishment screen remains under `modules/pharmacy/replenishment/` because its recommendation API and policies are pharmacy-specific. When an operator creates a Purchase Order from those recommendations, it calls the public Procurement UI/service module through `@/modules/procurement/*`. This is an allowed one-way integration: Pharmacy may consume Procurement; Procurement must not import Pharmacy.

## Compatibility

Existing database menu records may still contain component keys from the former `pharmacy/procurement/*` location. `app/router/views.ts` maps those legacy keys to the new Procurement module while retaining a special mapping for the pharmacy-only Replenishment view.

Do not remove the compatibility mapping until existing organization menu records have been migrated and verified.

## Ownership map

| Capability | Owning module |
|---|---|
| Purchase requisition / purchase order / approvals | Procurement |
| Goods receipt document and receipt workflow | Procurement |
| Purchase invoice validation and posting orchestration | Procurement |
| Supplier payment execution and payment void | Finance |
| Stock receipt, batch, movement, and valuation | Inventory |
| Journal entries and accounting period controls | Accounting |
| Pharmacy replenishment recommendation policy | Pharmacy |

## Dependency rules

1. Procurement may depend on Core, Master, Inventory, Finance, and Accounting public services.
2. Pharmacy may depend on Procurement public services to create and inspect purchase orders.
3. Procurement must not import from `modules/pharmacy/**`.
4. Pharmacy-specific endpoints remain under the Pharmacy backend namespace; generic purchasing endpoints remain under Procurement.
5. Database menu paths and RBAC permissions are configuration data. Preserve legacy component-key resolution during rollout and migrate menu ownership/paths separately with tenant-aware SQL and verification.
