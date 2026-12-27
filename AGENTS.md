# AI agent instructions

- Before Payload-related work, read the skill shipped with the installed Payload version (if available) at `node_modules/payload/skills/payload/SKILL.md`. Otherwise consult the documentation for that exact version.
- Read existing implementation and tests before proposing changes. Do not copy upstream packages into this repository.
- Prefer existing extension points. Change only what a defined requirement needs; do not generate speculative abstractions, unrelated refactors, or duplicate functionality.
- If a core change appears necessary, document the failing use case and alternatives before implementation. Keep proprietary changes private.
- Do not use Payload Local API with elevated access accidentally: explicitly use `overrideAccess: false` for operations that must enforce a caller's permissions, with the appropriate user/request context.
- Verify changes with targeted tests, lint and type checks available in the project; report any unrun checks and limitations. No automatic production deployment or real-data migrations without explicit approval.
- Never commit secrets, customer data or proprietary code to either public repository.

## Shared engineering and continuity

- Follow [CONTRIBUTING.md](CONTRIBUTING.md) and recover [docs/STATUS.md](docs/STATUS.md) before starting work. Verify the actual Git revision and task scope.
- Keep canonical rules independent of model, agent and provider. Tool-specific configuration must reference these rules rather than duplicate them.
- Before ending a session, persist the checkpoint and evidence links as described in STATUS.md. Do not rely on conversation history or claim unverified results.
