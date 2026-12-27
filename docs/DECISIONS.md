# Decision log

Record durable decisions once, with rationale and links to supporting evidence or pull requests. Supersede rather than silently rewrite accepted decisions.

| ID | Decision | Rationale / reference |
| --- | --- | --- |
| D001 | Separate product and upstream core fork | Preserve upstream updates and extension freedom; see README.md and PR #1. |
| D002 | Prefer official pinned packages and native extension points | Minimize maintenance and avoid unnecessary core changes; see README.md. |
| D003 | Both repositories are public; confidential work stays separate | Public reusable engineering without exposing private data; see PR #1. |
| D004 | Engineering knowledge must be independent of model, agent and provider | Enable replacement and cross-session continuity; canonical instructions in AGENTS.md and CONTRIBUTING.md. |
| D005 | Adopt Payload engineering conventions incrementally | Reuse existing skills, checks and documentation rather than duplicate infrastructure. |
| D006 | Use repository-based continuity initially | Avoid dependence on chat history and speculative persistence infrastructure. |

Open decisions: product license, stable Payload version, application template, database, hosting and first functional scope. No production approval is implied.
