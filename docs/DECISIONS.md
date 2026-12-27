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

Open decisions: product license, stable Payload version, application template, database, hosting and first functional scope. No production approval is implied.
