# Minimum tenancy qualification — Milestone D

Use the official Payload 3.97.0 multi-tenant plugin in a disposable configuration first. Preserve the existing Website application and database. No real data, external deployment or new paid services.

## First increment

Two synthetic tenants A/B, one editor per tenant, one explicitly privileged platform administrator. Minimal tenant-scoped content and settings collections; no inherited forms, search, media or preview routes exposed in this initial fixture. Use native access hooks and membership; disable automatic tenant deletion cleanup. Generate dependency lockfile and types with pinned tooling, not manual edits. Keep the existing baseline CI gates.

| ID | Scenario | Expected |
| --- | --- | --- |
| D01 | Editor A reads own content | Allowed |
| D02 | Editor A reads B by ID or list | Denied or absent |
| D03 | Editor A creates or moves content into B | Denied, including draft writes |
| D04 | Editor A updates/deletes B | Denied; B unchanged |
| D05 | Editor A changes own tenant membership or platform role | Denied; privileges unchanged |
| D06 | Anonymous content request with missing/unknown tenant | Fail closed |
| D07 | Public tenant A request | Only published A content, never drafts or B |
| D08 | Two independent frontend processes configured for A/B | Each displays only its configured tenant content |
| D09 | Tenant-specific settings | A/B independent; cross-tenant edits denied |
| D10 | Platform administrator | Explicitly authorized cross-tenant operations |

Use trusted server-side tenant resolution for the public delivery boundary; a client query filter is not authorization. Public content is not confidential once published, but draft/private data and editor privileges must be isolated. Repeat symmetric cases for B where applicable. Before integrating Website features, qualify versions, relationships, media, forms/submissions, search, redirects, preview and global-like navigation. F01/F05/F10 block expanded access until applicable controls pass. Same-slug uniqueness per tenant and production hosting remain separate qualification requirements.

All scenarios initially NOT TESTED. Record exact revision, raw CI evidence and limitations in VALIDATION.md. No claim of production isolation from this fixture.
