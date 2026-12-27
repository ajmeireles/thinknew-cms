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

Open decisions: product license, business-specific requirements, production database and storage, hosting and deployment architecture. No production approval is implied.
