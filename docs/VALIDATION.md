# Validation

Record the tested revision, environment, command or procedure, outcome, evidence location and limitations. Distinguish PASS, FAIL, BLOCKED and NOT TESTED. Never claim execution from a plan or from an agent's assertion alone.

For application changes use relevant type checks, lint, build and targeted tests; add integration and end-to-end coverage when behavior requires it. Security and permission checks are mandatory where affected. For documentation changes check consistency, references, scope and confidentiality. CI requirements will be defined with the actual application.

## Baseline

The README records the upstream/core Git ref preservation comparison. Local core lint, selective build and unit test results were reported during preparation; durable raw logs have not yet been attached here, so do not treat them as independently reproducible evidence in this repository. Product application, integration tests, production readiness and cross-agent continuity: NOT TESTED.

## AI engineering

Reference the existing [Payload eval harness](https://github.com/ajmeireles/thinknew-cms-core/blob/c3bb921197a77055b2870b1f63206c935adb3893/test/evals/README.md). It evaluates application/config generation and MCP operations; cross-session continuity is a separate proposed test. Compare equivalent tasks and objective checks, record model/agent/version, usage when measurable, diff size and human intervention. Do not run paid evaluations without approval.

Continuity acceptance: a fresh agent without the previous conversation must recover the correct revision, scope, constraints, evidence and next action, then complete a bounded task under the same checks. This has not yet been tested.
