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
