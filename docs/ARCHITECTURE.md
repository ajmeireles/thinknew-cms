# Architecture

## Repository boundaries

- [Payload upstream](https://github.com/payloadcms/payload): original framework and authoritative upstream history.
- [Core fork](https://github.com/ajmeireles/thinknew-cms-core): preserve upstream main; investigate and isolate justified core changes.
- Product repository: application configuration and reusable extensions; consume official version-pinned packages by default, not a copied core.

Follow the extension and upgrade policy in [README.md](../README.md). Select a supported stable release before scaffolding. The preserved core beta is not the selected product version.

## Engineering architecture

Canonical instructions live in AGENTS.md and CONTRIBUTING.md; project knowledge and continuity live in docs/. Use standard Git, CLI and compatible skills/MCP interfaces. Provider-specific settings are thin adapters, not separate policy sources. Introduce them only when needed and validate portability.

Prefer existing Payload adapters and extension points. Do not introduce additional abstraction layers solely for hypothetical technology replacement. Production database, storage, frontend deployment and hosting selections remain pending.

## Local application baseline

- Payload CMS 3.97.0, official Website template.
- Next.js 16.4.6 and React 19.2.9.
- Integrated backend, admin panel and public frontend.
- PostgreSQL 17 in Docker, bound to localhost.
- Application running locally on macOS with Node.js 24.24.0.
- pnpm 11.28.6 with a committed dependency lockfile.
- The original scaffold had no functional customization. Subsequent application-level safety, theme, navigation, seed and rendering corrections are tracked in [STATUS.md](STATUS.md); no core modifications.
- No production infrastructure or deployment approved.

## Milestone C — tenancy architecture evaluation

Version-matched upstream [documentation](https://github.com/payloadcms/payload/blob/v3.97.0/docs/plugins/multi-tenant.mdx), [plugin implementation](https://github.com/payloadcms/payload/blob/v3.97.0/packages/plugin-multi-tenant/src/index.ts) and [access wrapper](https://github.com/payloadcms/payload/blob/v3.97.0/packages/plugin-multi-tenant/src/utilities/withTenantAccess.ts) reviewed. Native plugin is the preferred candidate for D, not yet qualified. It adds tenant fields, membership, admin filters and write checks; global-like collections can represent per-tenant navigation. Disable automatic tenant deletion cleanup in the PoC. Critical boundary: the access wrapper only adds membership constraints for authenticated users of the managed auth collection; anonymous reads retain original access results. Frontend query filtering alone is not authorization. Public content must be explicitly scoped by trusted server-side tenant resolution; private/draft data must never leak. Other auth collections and privileged Local API calls require explicit review. F01/F05/F10 are prerequisites for expanded access. Test cross-tenant read/write, draft/version access, membership escalation, relationships, same slug across tenants, media and per-tenant configuration. Preserve existing local database; use disposable CI database for schema experiments.

Alternatives: shared application/database with logical isolation (lowest operational duplication, common blast radius); separate application/database per tenant (stronger infrastructure separation, higher operational duplication); shared code with dedicated deployments for selected tenants (future option, NOT TESTED). Prefer shared native plugin for bounded synthetic D experiment; do not commit to production topology or implement hybrid orchestration now. Independent hosting is architecturally possible through HTTP but external deployment remains NOT TESTED and unauthorized. No plugin installation or schema changes in this documentary increment.

## Cloudflare DEV candidate (2026-12-28)

The [upstream Cloudflare template at v3.97.0](https://github.com/payloadcms/payload/tree/v3.97.0/templates/with-cloudflare-d1) uses OpenNext 1.20.1, Wrangler ~4.116.0, D1 and R2, but its package manifest pins Payload 3.96.0. Do not copy those pins into the 3.97.0 Website baseline. Its README identifies unsupported Sharp image resizing and incomplete GraphQL support. Its paid-plan size rationale predates the documented 64 MiB uncompressed limit; Free CPU and runtime compatibility remain NOT_TESTED. Preserve native REST and existing PostgreSQL baseline. Evaluate an isolated no-deployment OpenNext build and local runtime qualification before choosing D1 or external PostgreSQL. Do not change database adapters or media semantics without evidence. See [infrastructure PR #6](https://github.com/ajmeireles/thinknew-infrastructure/pull/6). No remote bindings, migrations, secrets or paid resources in disposable tests.


## DEV readiness after local runtime qualification

CI #20 (52314986169) establishes a bounded local functional baseline with Payload 3.97.0, OpenNext 1.20.17, Wrangler 4.164.0, pg 8.20.0 and storage-r2 3.97.0. Preserve the PostgreSQL adapter for the next candidate; no D1 migration is justified by the observed results. Sharp resizing and cropping are unavailable in this candidate. Explicit driver injection and maxUses: 1 are qualified only for the tested local lifecycle. The runner-only R2 proxy is not a production contract.

Before hosted DEV: commit reproducible application configuration and frozen dependencies; qualify native migrations on a fresh synthetic database; select a verified zero-cost PostgreSQL origin and assess Hyperdrive; verify account limits and private access including alternate hostname bypass; use separate DEV resources and secrets managed outside Git. Keep seed disabled and restrict access to the PO and authorized operators. Hosted CPU, concurrency, migration and access checks remain NOT TESTED. No deployment, resource creation or billing changes are authorized by this document.
