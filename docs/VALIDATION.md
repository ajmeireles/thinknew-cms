# Validation

Record the tested revision, environment, command or procedure, outcome, evidence location and limitations. Distinguish PASS, FAIL, BLOCKED and NOT TESTED. Never claim execution from a plan or from an agent's assertion alone.

For application changes use relevant type checks, lint, build and targeted tests; add integration and end-to-end coverage when behavior requires it. Security and permission checks are mandatory where affected. For documentation changes check consistency, references, scope and confidentiality. CI requirements will be defined with the actual application.

## Baseline

The README records the upstream/core Git ref preservation comparison. Local core lint, selective build and unit test results were reported during preparation; durable raw logs have not yet been attached here, so do not treat them as independently reproducible evidence in this repository. Product application, integration tests, production readiness: NOT TESTED. See the preliminary continuity results below.

## AI engineering

Reference the existing [Payload eval harness](https://github.com/ajmeireles/thinknew-cms-core/blob/c3bb921197a77055b2870b1f63206c935adb3893/test/evals/README.md). It evaluates application/config generation and MCP operations; cross-session continuity is a separate proposed test. Compare equivalent tasks and objective checks, record model/agent/version, usage when measurable, diff size and human intervention. Do not run paid evaluations without approval.

Continuity acceptance: a fresh agent without the previous conversation must recover the correct revision, scope, constraints, evidence and next action, then complete a bounded task under the same checks. The preliminary report-based exercise below does not establish technical memory isolation.

## Preliminary continuity exercise — 2026-12-27

- Foundation revision: `61400fea17e1017514edd25e97b7e15918567a95`.
- Agents: ChatGPT and GitHub Copilot; exact model versions and usage not recorded. Evidence: user-supplied reports reviewed in the coordinating conversation; original reports and tool traces are not archived here.
- Procedure: each agent was asked to recover project context from GitHub without prior conversations or memory, in read-only mode. In the resulting sessions each was asked to recommend a stable Payload release and official template under repository rules, without installation or modifications.
- Report-based assessment: context recovery, bounded research task, agreement on recommendation and reported scope compliance: PASS (preliminary). Both recommended Payload 3.97.0 and Blank, conditional on compatibility and functional scope. ChatGPT additionally inspected version-pinned manifests and recommended Website as a reuse reference. Copilot relied partly on main and older documentation; version-specific compatibility remained open.
- Supporting references: [release v3.97.0](https://github.com/payloadcms/payload/releases/tag/v3.97.0), [Blank manifest](https://github.com/payloadcms/payload/blob/v3.97.0/templates/blank/package.json), [Website template](https://github.com/payloadcms/payload/tree/v3.97.0/templates/website). Coordinator inspected the Blank manifests at v3.97.0 and main; they differ, and the tagged source uses workspace dependencies. Verify the official generator and published dependencies before scaffolding.
- Technical memory isolation, independent reproduction of tool traces, code modification, installation, build and runtime tests: NOT TESTED. This is not a full continuity qualification or an approval of the product baseline.
