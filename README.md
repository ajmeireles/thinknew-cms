# ThinkNew CMS

Public repository for CMS applications and reusable, non-confidential ThinkNew extensions built on Payload CMS.

## Repositories

| Repository | Purpose |
| --- | --- |
| [Payload CMS](https://github.com/payloadcms/payload) | Canonical upstream |
| [thinknew-cms-core](https://github.com/ajmeireles/thinknew-cms-core) | Public, native GitHub fork for tracking upstream and, only when justified, upstream-compatible core changes |
| [thinknew-cms](https://github.com/ajmeireles/thinknew-cms) | Public product foundation and reusable, non-confidential extensions |

## Preservation checkpoint — 2026-12-27

Compared GitHub Git matching refs of the upstream and the new core: **955 branch refs and 1,214 tag refs** in each, with no missing, extra or differing SHA values. Default branch: `main`, commit `c3bb921197a77055b2870b1f63206c935adb3893`. Both repositories reported 16,627 commits on main. This verifies Git references as of the comparison, not every separate GitHub service or external binary.

The native fork retains its connection to the upstream. Original issues, pull request discussions/reviews, releases and assets, discussions, security advisories, workflow runs, projects and wiki (if present) remain authoritative at the upstream. The fork does not independently archive all of them. Do not equate tags with release objects. For independent preservation, assess publicly accessible metadata, pagination, assets, LFS, retention and any access restrictions separately.

- [Upstream issues](https://github.com/payloadcms/payload/issues)
- [Upstream pull requests](https://github.com/payloadcms/payload/pulls)
- [Upstream discussions](https://github.com/payloadcms/payload/discussions)
- [Upstream releases](https://github.com/payloadcms/payload/releases)
- [Upstream security](https://github.com/payloadcms/payload/security)
- [Upstream actions](https://github.com/payloadcms/payload/actions)
- [Upstream documentation (main; select the matching release for implementation)](https://github.com/payloadcms/payload/tree/main/docs)

## Extension and upgrade policy

1. Prefer official, version-pinned Payload packages and supported hooks, plugins, custom fields, components, endpoints and configuration.
2. Keep confidential features, credentials, production configuration and customer data out of both public repositories. Use a separate private repository if a confidential extension is needed.
3. Modify the core only for a documented need that cannot be met through supported extension points. Keep any generic core change on a separate branch, traceable to an upstream version. Keep proprietary core changes private if ever required.
4. Keep core `main` aligned with upstream. Review incoming releases and security notices; synchronize deliberately and compare refs. Do not automatically deploy upstream commits.
5. Upgrade the product separately: review changes and migration notes, pin compatible package versions, test on a non-production environment, validate database migration/backup and rollback before promotion.
6. The preserved core baseline contains Payload v4.0.0-beta.15; this is not a production approval. Select a supported stable release when implementing the product.

## Repository governance

- Product `main`: pull requests required, conversations resolved, branch deletion and force pushes blocked. Independent approval count is currently zero because the project has a single owner; add independent review and required CI checks when available.
- Core `main`: deletion and force pushes blocked; preserve fast-forward synchronization with upstream. Do not merge routine automated dependency changes directly into the mirror.
- Keep inherited upstream publishing and deployment workflows inactive unless individually audited. Do not enable paid features or AI-credit-consuming automation without explicit approval.
- Both repositories use GitHub vulnerability alerts and secret protection. Configuration is not evidence that the first scan has finished.

## Current status

Official Website application baseline installed and locally tested with PostgreSQL 17. Phase 13 [CI #19](https://github.com/ajmeireles/thinknew-cms/actions/runs/52261756761/job/161617125578) passed strict global ESLint, TypeScript, 20 integration and 15 Chromium E2E tests (35 total), build and disposable seed/media checks. Phase 14 independent audit reports PARTIAL conformity; findings remain under triage. Optional standalone packaging passed the isolated Linux CI seed/media smoke test. Docker and production packaging remain unqualified. The inherited Dockerfile and `docker-compose.yml` are not qualified; use the documented `compose.local.yml` for local PostgreSQL. No production deployment or paid services approved.

For engineering instructions, see [AGENTS.md](AGENTS.md) and [CONTRIBUTING.md](CONTRIBUTING.md). For the current checkpoint, see [docs/STATUS.md](docs/STATUS.md), which links to the project records.

## Local development

Prerequisites: compatible Node.js (tested with 24.24.0), Corepack and Docker.

1. Copy `.env.example` to `.env`.
2. Replace all secret placeholders with independently generated secrets.
   Use the same database password in POSTGRES_PASSWORD and DATABASE_URL.
3. Start PostgreSQL:
   `docker compose -p thinknew-cms -f compose.local.yml up -d`
4. Install dependencies:
   `corepack pnpm@11.28.6 install --frozen-lockfile`
5. Start the application:
   `corepack pnpm@11.28.6 dev --hostname 127.0.0.1`
6. Open http://localhost:3000/admin and create the first administrator.

The public frontend is available at http://localhost:3000.
Demo seeding is disabled by default. To seed a disposable local database only, set `THINKNEW_ALLOW_DEMO_SEED=true` in `.env`, restart the application, sign in and use the dashboard seed action. Seeding deletes existing content; disable the flag and restart after use. Never enable it for real data.

Never commit `.env` or expose the local development services publicly.
See [validation results](docs/VALIDATION.md) for known limitations.
