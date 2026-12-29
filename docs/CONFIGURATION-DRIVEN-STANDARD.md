# Frontend Configuration-Driven Standard

Status: architecture baseline / implementation not yet complete  
Backend authority: backend-final Configuration Management contract  
Related: backend-final `docs/architecture/CONFIGURATION-DRIVEN-ARCHITECTURE.md`

## 1. Objective

Frontend business behavior must be driven by backend-owned configuration and metadata wherever it legitimately varies by organization, unit, workflow or business policy. Frontend must not become a second source of truth.

## 2. Existing foundations observed

- `core/config/env.ts` centralizes Vite environment access.
- `modules/core/settings` provides organization settings APIs and UI.
- `modules/backend/types/setting-fields.ts` contains source-defined setting field/option metadata.
- `docs/PLATFORM-CONFIGURATION.md` describes runtime and capability policy.
- Module boundaries are documented in `docs/ARCHITECTURE-MODULE-BOUNDARIES.md`.

These are initial observations, not a full line-by-line audit of all frontend files.

## 3. What must move out of business UI source

Move to backend metadata/configuration when values are business-variable:
- payment methods and allowed payment channels;
- document prefixes, numbering patterns and reset periods;
- workflow stages, labels, allowed actions and approval thresholds;
- discount, price and tolerance policies;
- inventory costing/tracking choices and expiry rules;
- return reasons, delivery methods and business classifications;
- configurable table/form options, default values and field requirements;
- organization-specific labels, visibility and dashboard composition.

Keep in code:
- component structure and stable machine identifiers;
- TypeScript interfaces and API contracts;
- safe client-side UX constraints that mirror (but never replace) backend validation;
- design tokens and accessible interaction behavior;
- security-sensitive algorithms and transaction invariants.

## 4. Target shared frontend layer

```text
core/configuration/
├── api/
├── types/
├── registry/
├── stores/
├── composables/
├── validation/
└── utils/
```

Responsibilities:
- typed retrieval of effective configuration and metadata;
- organization/unit context-aware loading;
- stale request cancellation or response version checks;
- cache invalidation by configuration version;
- metadata-driven select/radio/switch/number/JSON controls;
- explicit loading, unavailable and invalid states;
- no arbitrary expression or executable configuration evaluation.

## 5. Module integration rules

1. A module asks for a typed configuration key through a shared service.
2. Backend returns effective value, schema, provenance, version and editability.
3. Frontend renders options and UX from metadata.
4. Frontend may prevalidate for usability; backend validates every write and transaction.
5. On tenant/unit switch, old responses cannot overwrite the new context.
6. If required policy is missing or invalid, disable the affected operation and explain the reason; do not silently invent a permissive default.
7. Do not cache tenant-specific values across contexts without scope-aware keys.

## 6. Migration rules

- Keep existing `SETTING_FIELDS` for visual-only or technical controls until an equivalent metadata definition exists.
- Migrate business option arrays to backend definitions or master-data APIs.
- Remove duplicate frontend business constants only after all consumers use the shared contract.
- Preserve legacy API response support during rollout; do not break unrelated modules.
- Never put credentials, secrets, server private keys or authorization decisions in `VITE_*` variables.

## 7. Required frontend audit inventory

For each occurrence capture file, line, symbol, literal/rule, domain, classification, consumers, proposed backend key, fallback, migration risk and tests.

Scan:
- numeric thresholds and default business values;
- option arrays, status labels and transition/action maps;
- document formats, date/currency formatting and prefixes;
- feature flags, permission strings and menu visibility;
- validation rules duplicated from backend;
- API base URLs and runtime-specific assumptions;
- error messages and envelope/HTTP error handling;
- hardcoded dashboard/table/form columns where tenant configurability is required.

Do not mechanically convert every string or number to settings. Stable technical identifiers and security constraints remain code-owned.

## 8. Acceptance gates

- Changing a supported business option in backend configuration updates UI without a frontend deployment.
- Tenant/unit switch reloads configuration and prevents stale cross-tenant data.
- Backend remains authoritative for permissions and business validation.
- Missing or invalid configuration fails safely.
- Dynamic forms remain typed and accessible.
- No executable configuration is evaluated.
- Typecheck, lint, unit tests, production build and browser workflows pass.
- Existing screens and stored configuration remain compatible throughout migration.

## 9. Current status

This document is a binding design baseline, not proof that all frontend hardcoding has been inventoried or refactored. The next implementation step is a repository-wide categorized inventory and call-site mapping, followed by a shared configuration client only after the backend API contract is agreed.
