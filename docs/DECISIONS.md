# Decision log

Record durable decisions once, with rationale and links to supporting evidence or pull requests. Supersede rather than silently rewrite accepted decisions.

| ID | Decision | Rationale / reference |
| --- | --- | --- |
| D001 | Separate product and upstream core fork | Preserve upstream updates and extension freedom; see [README.md](../README.md) and [PR #1](https://github.com/ajmeireles/thinknew-cms/pull/1). |
| D002 | Prefer official pinned packages and native extension points | Minimize maintenance and avoid unnecessary core changes; see README.md. |
| D003 | Both repositories are public; confidential work stays separate | Public reusable engineering without exposing private data; see [PR #1](https://github.com/ajmeireles/thinknew-cms/pull/1). |
| D004 | Engineering knowledge must be independent of model, agent and provider | Enable replacement and cross-session continuity; see [CONTRIBUTING.md](../CONTRIBUTING.md). |
| D005 | Adopt Payload engineering conventions incrementally | Reuse existing skills, checks and documentation rather than duplicate infrastructure; see [CONTRIBUTING.md](../CONTRIBUTING.md). |
| D006 | Use repository-based continuity initially | Avoid dependence on chat history and speculative persistence infrastructure. |

| D007 | Payload CMS 3.97.0 and official Website template | Establish a functional baseline using official components without functional customization. |
| D008 | Integrated backend, admin panel and frontend initially | Validate the native architecture before considering separation. |
| D009 | PostgreSQL 17 in local Docker | Use the official PostgreSQL adapter without additional infrastructure services. |
| D010 | Pin pnpm 11.28.6 and preserve the lockfile | Ensure reproducible dependency installation. |

| D011 | Use a deterministic server snapshot for browser theme preference | Phase 7; avoid hydration mismatch using native React subscription; see [STATUS.md](STATUS.md). |
| D012 | Demo seed is fail-closed and disposable-only | Phase 8; explicit environment opt-in and authenticated operator; never real data. |
| D013 | Standalone packaging is opt-in | Phase 10; isolated package smoke qualified, production deployment remains unqualified. |
| D014 | Serialize destructive seed collection and version deletion | Phase 13; real PostgreSQL deadlock in CI #17, deterministic RED in #18, GREEN in [CI #19](https://github.com/ajmeireles/thinknew-cms/actions/runs/52261756761/job/161617125578). Cross-request concurrency remains unqualified. |

Open decisions: product license, business-specific requirements, production database and storage, hosting and deployment architecture. No production approval is implied.

- D015 — PO strategic reorientation: close bounded technology qualification and prioritize functional product milestones A–E under SSBT. Risk-based audit triage in STATUS.md; roadmap in PROJECT.md. Local single-operator synthetic demonstration first, no public exposure or production approval. Deferred findings must be reassessed at scope transitions. Existing gates and authorization boundaries remain intact.

- D016 — Select native REST for independent public frontend and official version-pinned multi-tenant plugin as D qualification candidate. C design/local demonstration closed; external hosting NOT TESTED. See ARCHITECTURE.md and VALIDATION.md. Shared database is a PoC choice, not production approval.

- D017 — PO prefers shared online DEV, with local installation optional. Cloudflare is the first hosting candidate, not a mandatory runtime. Preserve native Payload backend/admin and independent frontends; retain version-pinned extension points. No additional cost, production deployment or expanded tenant access authorized. Consolidate reusable infrastructure knowledge incrementally in [ThinkNew Infrastructure PR #6](https://github.com/ajmeireles/thinknew-infrastructure/pull/6); keep product-specific deployment configuration here. Qualify runtime, database, storage and access before deployment.
