# Project scope

Build a reusable CMS product foundation and non-confidential extensions on Payload CMS, benefiting from upstream updates while retaining the ability to extend or, when justified, modify the core.

Use this real product to improve AI-assisted engineering, especially context recovery, minimal code changes and objective validation. Models, agents and providers must remain replaceable; project knowledge belongs to the repository.

Initial scope: establish the engineering foundation, select a supported stable Payload release, scaffold a minimal application from an official template and validate it. The initial local baseline uses Payload 3.97.0, the official Website template and PostgreSQL 17. Business-specific features and production infrastructure remain open.

See the [repository policy](../README.md), [architecture](ARCHITECTURE.md), [decisions](DECISIONS.md) and [current status](STATUS.md).


## Product roadmap — PO direction, 2026-12-28

The objective is a reusable ThinkNew content management platform, not an improved fork of Payload. Apply Start Small, Think Big (SSBT): native capabilities first, complexity only for demonstrated product needs. Preserve validated evidence and all applicable ThinkNew/ACMA gates.

| Milestone | Outcome | Acceptance / boundary |
| --- | --- | --- |
| A — Technology baseline | Qualified foundation for controlled local demonstration | CI #24, audit triage in STATUS.md, residual risks recorded; not production certification |
| B — Functional demonstration | PO can use frontend and admin, create, edit and publish synthetic content | Existing local PostgreSQL and official Website app; verify draft/publication and seed disabled during normal use; no public exposure |
| C — ThinkNew architecture | ThinkNew-managed backend and independent client frontends | Compare native Payload extensions, APIs, tenancy/isolation and independent hosting; no speculative implementation |
| D — Minimum multi-tenant PoC | Two independent synthetic clients | Negative isolation tests for data, settings, permissions and independent frontend access; no real data |
| E — First business use case | ThinkNew Services candidate | Recover authorized requirements from GitHub; keep confidential requirements private; implement reusable capabilities incrementally |

Sequence A through E. Progress reporting distinguishes product functionality, technical qualification, technology research, documentation/governance, security/audit, and PO blockers/decisions. Each increment states product benefit rather than treating test or commit counts as progress.

Shortest path to B: reuse README local development instructions and compose.local.yml, current qualified task branch and pinned dependencies. Use a fresh disposable database and synthetic credentials; bind locally only. Seed optionally once, then disable the flag and restart. Demonstrate authenticated admin access, draft creation, edit, publish, public frontend visibility and seed denial. PO local access and manual editorial acceptance confirmed on 2026-12-28; B closed. C closed within design and local HTTP demonstration scope; D active for disposable synthetic qualification. External hosting NOT TESTED; see STATUS.md and VALIDATION.md. No remote execution, public exposure, deployment, merge, permission changes, paid resources or model/browser changes without applicable approval.
