# Engineering workflow

Use the [Payload contribution guide](https://github.com/payloadcms/payload/blob/c3bb921197a77055b2870b1f63206c935adb3893/CONTRIBUTING.md) and [upstream agent instructions](https://github.com/payloadcms/payload/blob/c3bb921197a77055b2870b1f63206c935adb3893/AGENTS.md) as references, not as automatic authorization to execute upstream workflows.

1. Read AGENTS.md and docs/STATUS.md; verify the actual branch, commit and working tree.
2. Identify the requirement, acceptance criteria, scope and relevant existing implementation. Use version-matched documentation and skills.
3. Prefer native capabilities and supported extensions. Ask before significant tradeoffs or scope expansion.
4. Implement the smallest sufficient change on a separate branch.
5. Run relevant available checks. For bug fixes, demonstrate regression coverage where practical. Record actual results and omitted checks.
6. Review the diff, including confidentiality, access control, unnecessary complexity and compatibility.
7. Persist meaningful increments, decisions, test results and blockers in their existing canonical locations as work progresses; update the continuity checkpoint when state or next action changes and before handoff. Submit a pull request. Do not treat submission as approval.

GitHub issues and pull requests track tasks and changes; link them instead of duplicating their contents. Human and AI contributors follow the same acceptance criteria. No provider-specific instructions should duplicate canonical rules. Add tool-specific adapters only when needed. No paid automation or production deployment without approval.

See [validation](docs/VALIDATION.md) for evidence requirements and [architecture](docs/ARCHITECTURE.md) for upstream boundaries.

## Research and publication conventions

Prefer Payload CMS as the first research reference for product functionality, architecture, extensibility and engineering practices. Consult its version-matched documentation, source code, skills, tests, examples and community knowledge as appropriate. Other sources may be consulted directly when the nature of the question warrants it, when Payload sources are insufficient, or when independent verification is needed. Investigate existing solutions before creating new ones and justify new implementations.

Publish all repository documentation, issues, pull requests, commit messages and other project communications on GitHub in English. This convention does not restrict application localization or private conversations.
