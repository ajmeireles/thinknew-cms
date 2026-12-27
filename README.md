# ThinkNew CMS

Private product repository for CMS applications and ThinkNew-specific extensions built on Payload CMS.

## Repositories

| Repository | Purpose |
| --- | --- |
| [Payload CMS](https://github.com/payloadcms/payload) | Canonical upstream |
| [thinknew-cms-core](https://github.com/ajmeireles/thinknew-cms-core) | Public, native GitHub fork for tracking upstream and, only when justified, upstream-compatible core changes |
| [thinknew-cms-backup](https://github.com/ajmeireles/thinknew-cms-backup) | Private, archived initial clone; retains its original repository ID, existing PR and history |
| [thinknew-cms](https://github.com/ajmeireles/thinknew-cms) | Private product, application configuration and proprietary capabilities |

## Preservation checkpoint — 2026-12-27

Compared GitHub Git matching refs of the upstream and the new core: **955 branch refs and 1,214 tag refs** in each, with no missing, extra or differing SHA values. Default branch: `main`, commit `c3bb921197a77055b2870b1f63206c935adb3893`. Both repositories reported 16,627 commits on main. This verifies Git references as of the comparison, not every separate GitHub service or external binary.

The native fork retains its connection to the upstream. Original issues, pull request discussions/reviews, releases and assets, discussions, security advisories, workflow runs, projects and wiki (if present) remain authoritative at the upstream. The fork does not independently archive all of them. Do not equate tags with release objects. For independent preservation, assess publicly accessible metadata, pagination, assets, LFS, retention and any access restrictions separately.

- [Upstream issues](https://github.com/payloadcms/payload/issues)
- [Upstream pull requests](https://github.com/payloadcms/payload/pulls)
- [Upstream discussions](https://github.com/payloadcms/payload/discussions)
- [Upstream releases](https://github.com/payloadcms/payload/releases)
- [Upstream security](https://github.com/payloadcms/payload/security)
- [Upstream actions](https://github.com/payloadcms/payload/actions)
- [Version-matched documentation and skills](https://github.com/payloadcms/payload/tree/main/docs)

## Extension and upgrade policy

1. Prefer official, version-pinned Payload packages and supported hooks, plugins, custom fields, components, endpoints and configuration.
2. Keep private product features here; do not put proprietary code, credentials or customer data in the public core.
3. Modify the core only for a documented need that cannot be met through supported extension points. Keep any generic core change on a separate branch, traceable to an upstream version. Keep proprietary core changes private if ever required.
4. Keep core `main` aligned with upstream. Review incoming releases and security notices; synchronize deliberately and compare refs. Do not automatically deploy upstream commits.
5. Upgrade the product separately: review changes and migration notes, pin compatible package versions, test on a non-production environment, validate database migration/backup and rollback before promotion.
6. The preserved core baseline contains Payload v4.0.0-beta.15; this is not a production approval. Select a supported stable release when implementing the product.

## Current status

Repository and documentation only. No application scaffold, database, infrastructure, production deployment, or new paid services have been chosen. Add the minimum real application structure once the first use case and deployment target are defined.

For coding-agent instructions, see [AGENTS.md](AGENTS.md).
