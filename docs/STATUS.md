# Current checkpoint

Date: 2026-12-27. Scope: documentation foundation only.

- Product baseline before this increment: main at f20694187ce8346348b4ce526f2053e3b9d949b6 (PR #1).
- Core preservation reference: c3bb921197a77055b2870b1f63206c935adb3893. See README.md; do not assume the live upstream head is unchanged.
- Engineering foundation merged in [PR #2](https://github.com/ajmeireles/thinknew-cms/pull/2) at 61400fea17e1017514edd25e97b7e15918567a95. Verify the current Git revision before resuming.
- Context recovery: PASS on review of user-supplied ChatGPT and Copilot reports against the foundation revision. Both recovered scope, architecture, decisions, restrictions and next action. Reports are not independently reproduced here; technical memory isolation remains NOT TESTED.
- No application scaffold or product CI qualification yet. No production deployment approved.
- Existing local clone of the old product repository may still point to the reused product URL while containing core history. Verify and correct its remote to thinknew-cms-core before any push; use a separate product checkout.
- Bounded read-only research task: preliminary PASS on review of both agents' reports; see [VALIDATION.md](VALIDATION.md). Payload 3.97.0 and Blank are recommendations, not approved product choices.
- Next action: inspect and align local Git checkouts before any push. Then confirm first functional scope, database choice, official generator and version-specific compatibility before scaffolding.
- Pending: product license, first functional requirements, database/hosting selection, durable test evidence and full continuity qualification.

## Handoff procedure

At session start read [AGENTS.md](../AGENTS.md), this checkpoint and the relevant [project scope](PROJECT.md), [architecture](ARCHITECTURE.md), [decisions](DECISIONS.md) and [validation](VALIDATION.md) records. Verify Git state and open tasks/PRs. At session end update this checkpoint with actual work, references, unresolved blockers, authorization limits and next action. Persist any unfinished code safely on its task branch; never include secrets or confidential data. Use the Git history and PR head as the authoritative revision rather than attempting to embed a commit's own SHA in itself.
