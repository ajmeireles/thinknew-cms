# AI agent instructions

- Before Payload-related work, read `.agents/skills/payload/SKILL.md` and consult its references as needed. This unmodified official skill is sourced from `tools/claude-plugin/skills/payload/` in the upstream Payload tag `v3.97.0`. Keep the skill aligned with the installed Payload version.
- Read existing implementation and tests before proposing changes. Do not copy upstream packages into this repository.
- Prefer existing extension points. Change only what a defined requirement needs; do not generate speculative abstractions, unrelated refactors, or duplicate functionality.
- If a core change appears necessary, document the failing use case and alternatives before implementation. Keep proprietary changes private.
- Do not use Payload Local API with elevated access accidentally: explicitly use `overrideAccess: false` for operations that must enforce a caller's permissions, with the appropriate user/request context.
- Verify changes with targeted tests, lint and type checks available in the project; report any unrun checks and limitations. No automatic production deployment or real-data migrations without explicit approval.
- Never commit secrets, customer data or proprietary code to either public repository.

## Shared engineering and continuity

- Follow [CONTRIBUTING.md](CONTRIBUTING.md) and recover [docs/STATUS.md](docs/STATUS.md) before starting work. Verify the actual Git revision and task scope.
- Consult [ThinkNew Infrastructure](https://github.com/ajmeireles/thinknew-infrastructure) for relevant infrastructure capabilities and [ThinkNew Connectors](https://github.com/ajmeireles/thinknew-connectors) for relevant integration capabilities. These are transverse repositories; other ThinkNew repositories are historical consultation sources, not active work targets. Reuse verified evidence and contribute reusable findings to the responsible repository within existing authority; do not duplicate canonical records. GitHub is authoritative, not chat memory.
- Use the handoff procedure in [docs/STATUS.md](docs/STATUS.md) at the end of each session.
