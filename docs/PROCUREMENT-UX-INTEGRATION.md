# Procurement-to-Payment UX and Integration Contract

Status: **Baseline and UX execution contract**  
Work branch: `release/production-procurement-payments`  
Base branch: `main`  
Related backend specification: `backend-final/docs/PROCUREMENT-PRODUCTION-PLAYBOOK.md`

## 1. Product objective

The procurement experience must guide real operators from purchase order to settlement. It is not a collection of disconnected CRUD screens. The interface must communicate what happened, what is allowed next, who owns the next step, and the financial/stock impact.

## 2. Initial frontend baseline

Verified repository manifest:
- Vue 3 Composition API, TypeScript, Vue Router, Pinia, Axios.
- Tailwind CSS 4 and `@lucide/vue`.
- Vite; Vitest and Vue Test Utils.
- Scripts: `npm run typecheck`, `npm run lint`, `npm run build`, `npm test`.

Verified initial navigation/module inventory:
- `dashboard/views/ProcurementDashboardView.vue` exists.
- `finance/views/SupplierPaymentView.vue` and `finance/views/SupplierPaymentFormModal.vue` exist.
- `finance/services/financeService.ts` exists.
- No top-level `modules/procurement` directory appeared in the initial module listing. Do not assume the PO, GR and invoice screens are absent: locate their actual ownership, including nested pharmacy/procurement areas and route registration, before changing structure.
- Frontend README documents the app as an operational multi-organization ERP and states that final business validation and data integrity belong to the backend API.

This inventory is not a functional audit and does not establish that routes, buttons or API calls work.

## 3. User journey and screen contract

### Procurement workbench
- Show actionable queues: drafts, awaiting review, awaiting approval, ordered, partially received, awaiting invoice, invoice exceptions, outstanding payable and overdue items.
- Every count must come from authoritative API data and respect active organization/unit and permission scope.
- Filters and counters must link to the corresponding filtered work queue.

### Purchase order
- List: PO number, supplier, unit, order date, expected date, status, ordered/received/invoiced totals, requester and pending owner.
- Detail: line-level quantities/prices, approval history, notes/attachments, linked receipts, invoices, payments and returns.
- Actions are state- and permission-aware: edit draft, submit, review, approve/reject, issue, cancel, revise.
- Approval/rejection requires clear confirmation and reason where policy requires it.

### Goods receipt
- Open from the PO context and retain PO/supplier/unit references.
- Show ordered, previously received, currently received, accepted, rejected and remaining quantities per line.
- Support partial receipts and multiple receipts; enforce tracking/expiry/serial requirements from product policy.
- Clearly distinguish accepted stock from rejected/damaged goods.
- Show posting outcome and link to resulting stock movements.

### Supplier invoice
- Create from PO/receipt context where required by policy.
- Show PO, receipt and invoice variance side-by-side.
- Detect likely duplicate supplier invoice number within supplier/organization scope.
- Distinguish draft, validated, posted, partially paid, paid, disputed and reversed states where supported by backend state model.
- Do not let UI invent status transitions not supported by API.

### Supplier payment
- Show supplier, selected invoices, invoice outstanding, payment amount, allocation amount, unallocated amount, method, cash/bank account, date and reference.
- Support partial and multi-invoice allocation only when backend supports it.
- Prevent accidental allocation above outstanding; explain valid advance/credit flows if supported.
- Payment confirmation must summarize exact allocations and irreversible effects.
- Payment history must link back to invoice and journal/cash transaction where authorized.

### Returns and adjustments
- Start from the source receipt/invoice and prefill traceable items.
- Display quantity and value impact before confirmation.
- Never silently edit posted source documents.

## 4. Navigation and action rules

- Every route, breadcrumb, table row action, dashboard card, tab and deep link must resolve to a valid destination.
- A visible button must invoke a real API/business operation. If unsupported, remove it or render a disabled state with a reason; do not leave placeholder handlers.
- Use the shared modal, input, offcanvas, date and pagination components already established in the application. Do not introduce parallel primitives without a documented reason.
- Preserve current table context after returning from detail/edit: filters, page, sort, active row and scroll where feasible.
- Use consistent action placement and wording across PO, GR, invoice and payment.
- Destructive/irreversible actions require a confirmation that names the document and explains downstream impact.
- Do not show an action solely because a user can see the screen; check permission and current state.
- Backend remains authoritative. Frontend checks improve usability but are not security controls.

## 5. Interaction and visual quality

Every async action must:
1. disable duplicate submission and expose progress;
2. validate required fields and show field-level errors;
3. handle conflict, permission, validation, server and network errors distinctly;
4. refresh or reconcile the authoritative record after success;
5. preserve user-entered values when a recoverable request fails;
6. announce success only after server confirmation.

Every screen must have intentional loading, empty, error, no-permission, conflict and partial-data states. Avoid raw JSON errors, silent failures, dead links, fake success toasts and stale totals.

Use responsive, accessible hierarchy: readable status labels, clear primary action, restrained secondary actions, keyboard-operable dialogs, visible focus, adequate contrast, and consistent spacing/typography. Premium means predictable, coherent and fast—not decorative complexity.

## 6. API integration contract

Before UI changes, record for each screen:
- route name/path and permission;
- API method/path and request/response shape;
- active organization/unit source;
- server-side state transition and allowed roles;
- error codes and conflict behavior;
- list/detail refresh strategy;
- related document links.

Do not duplicate backend business rules in ad-hoc frontend calculations. Derived display totals must be clearly distinguished from authoritative server totals.

## 7. Regression checklist

- Direct navigation and refresh work for every procurement route.
- Breadcrumbs, dashboard cards, row actions, tabs and linked-document links resolve.
- User with no permission cannot execute actions by direct API or direct URL.
- Requester/reviewer/approver/warehouse/finance roles see correct queues and actions.
- Partial receipt and multiple receipt totals remain correct after refresh.
- Invoice variance and duplicate errors are actionable and preserve form input.
- Partial and multi-invoice payment allocations reconcile with server balances.
- Double-click and retry do not duplicate operations.
- Switching organization/unit does not leak previous tenant data or stale selections.
- Empty, loading, error, conflict, mobile/tablet and long-data states remain usable.

## 8. Work log

### 2026-12-25 — Workstream initialized
- Confirmed paired branch `release/production-procurement-payments` exists from `main`.
- Inspected frontend package manifest, README and module directory inventory.
- Recorded procurement dashboard and supplier payment entry points.
- No frontend source code, route, API integration, visual component or automated test has yet been changed or executed in this initialization entry.
- Next: trace actual PO/GR/invoice views, route definitions, API service functions and shared UI patterns; then map each screen to the backend contract before coordinated implementation.

## 9. Release gate

Do not mark procurement UX ready until all links/actions are verified against real API behavior, role-specific journeys are exercised, direct navigation is safe, totals reconcile, async failures are recoverable, and the complete operator journey has been accepted. Record exact tests and manual evidence in this document and the backend playbook.

### 2026-12-25 — Source mapping and UX workflow review
- Located actual PO, GR and invoice screens under `modules/pharmacy/procurement`, with supplier payment UI under `modules/finance`.
- Confirmed service clients expose PO submit/approve/reject/cancel, GR post/void, invoice verify/post/void and payment allocation operations.
- Confirmed PO view includes workflow configuration and permission-aware submit/approve/reject/cancel actions; invoice view includes verify/post/void and invoice-originated payment actions.
- Architectural caution: the procurement UI's pharmacy namespace may reflect existing module/menu ownership. Do not rename or move it as a cosmetic cleanup; establish generic procurement vs pharmacy procurement requirements and route/menu dependencies first.
- Source inspection does not verify every button, route, loading state, permission, or API result at runtime. No browser workflow or build/typecheck was executed.
- Next: inspect full handlers, supplier payment modal/API contract, route registration and shared modal/pagination patterns; then make targeted changes only where backend contracts are confirmed.

### 2026-12-25 — Workflow duty-separation guidance
- Updated the workflow configuration modal guidance to match backend enforcement.
- Explicitly configured workflows require different actors: the PO requester cannot approve/reject their own PO, and a previous stage actor cannot process a later stage in the same workflow round.
- The default workflow without an explicit configuration remains the backward-compatible single-operator route.
- No frontend build, typecheck, lint, browser test or role-based manual acceptance was executed in this environment.

### 2026-12-25 — CI result and UAT handoff
- Frontend GitHub Actions run `51779726446` completed successfully: Vue/TypeScript typecheck, production build, production dependency audit, and unit tests all passed.
- Backend GitHub Actions run `51779723666` completed successfully, including PHP syntax scan, MySQL 8.4 migration/integrity checks, and PHPUnit.
- The detailed staging operator runbook is maintained in [backend-final/docs/PROCUREMENT-USER-ACCEPTANCE.md](https://github.com/superday-beetech/backend-final/blob/release/production-procurement-payments/docs/PROCUREMENT-USER-ACCEPTANCE.md).
- No browser-driven operator acceptance or live database transaction was performed by this work session. Do not mark production-ready until the UAT evidence is complete.
### 2026-12-25 — Supplier payment reversal UX
- Replaced the browser-native `window.prompt` reason input with a shared-design-system modal for supplier payment cancellation.
- The dialog explains the reversal effect, requires a non-empty reason (maximum 500 characters), and asks for a separate irreversible-action confirmation before calling the API.
- The payment remains unchanged if the user cancels either dialog; success is shown only after the backend confirms the reversal.
- Frontend typecheck/build/unit tests for this latest UI change are pending the latest PR CI run.
- Added a request-sequence guard to the supplier-payment list so an older in-flight response cannot overwrite a newer refresh after a save/void or overlapping request.