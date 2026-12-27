# Architecture

## Repository boundaries

- [Payload upstream](https://github.com/payloadcms/payload): original framework and authoritative upstream history.
- [Core fork](https://github.com/ajmeireles/thinknew-cms-core): preserve upstream main; investigate and isolate justified core changes.
- Product repository: application configuration and reusable extensions; consume official version-pinned packages by default, not a copied core.

Follow the extension and upgrade policy in [README.md](../README.md). Select a supported stable release before scaffolding. The preserved core beta is not the selected product version.

## Engineering architecture

Canonical instructions live in AGENTS.md and CONTRIBUTING.md; project knowledge and continuity live in docs/. Use standard Git, CLI and compatible skills/MCP interfaces. Provider-specific settings are thin adapters, not separate policy sources. Introduce them only when needed and validate portability.

Prefer existing Payload adapters and extension points. Do not introduce additional abstraction layers solely for hypothetical technology replacement. Database, storage, frontend deployment and hosting selections are pending.
