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

## Official Website baseline — 2026-12-27

Environment: macOS ARM64, Node.js 24.24.0, pnpm 11.28.6,
Payload 3.97.0, Next.js 16.4.6, React 19.2.9,
PostgreSQL 17 in Docker.

Base revision: 51359d75971e6a881f7e3ec6072403cd12de93cc.
Task branch: feat/official-website-baseline.

| Check | Result | Evidence |
| --- | --- | --- |
| Official Website generator | PASS | Version 3.97.0 |
| Frozen dependency installation | PASS | pnpm 11.28.6 |
| PostgreSQL readiness | PASS | pg_isready |
| Administrator creation | PASS | Local registration |
| Demo data seeding | PASS | Successful seed |
| TypeScript | PASS | tsc --noEmit |
| ESLint | FAIL | 5 errors, 4 warnings |
| Integration tests | PASS | 1 test |
| Frontend E2E | PASS | 1 test |
| Admin E2E | PASS | 3 tests |
| Test user cleanup | PASS | SQL count: 0 |
| Production build | PASS | next build and sitemap |
| Production-mode HTTP smoke test | PASS | /, /admin, /api/posts: HTTP 200 |
| Generated file exclusions | PASS | git check-ignore |
| Template comparison | PASS | No functional source changes identified |

ESLint configuration was adapted to native flat configuration.
Remaining findings concern React hooks and unused variables.
No lint rules were disabled.

Evidence: user-supplied local terminal outputs reviewed during
the coordinating session. Original logs are not archived here.

Limitations: tests used the local development database.
Independent clean-room reproduction, CI qualification,
production security, migrations, deployment and full continuity
qualification remain NOT TESTED.

## Issue #5 — Clickable-card ref correction

- Date: 2026-12-27
- Base revision: 055a39e7fd90a5fa54b22194cf338458964f3f77
- Implementation: GitHub Copilot Agent, bounded two-file change.
- Diff review: PASS.
- TypeScript: PASS.
- Targeted ESLint: PASS.
- Global ESLint: FAIL (3 errors, 4 warnings remaining).
- Manual card navigation, title click and Cmd-click: PASS.
- Existing frontend E2E: PASS (1/1).
- Diff whitespace check: PASS.
- Evidence: reviewed terminal output and user-confirmed manual tests.
- Automated card-specific regression tests: NOT TESTED.

## Seed images and cross-agent engineering — 2026-12-28 (Phase 6)

- Implementation: OpenHands Cloud, reviewed by the coordinating ChatGPT agent; the reviewed two-file patch was persisted as [e53775b](https://github.com/ajmeireles/thinknew-cms/commit/e53775bbfebbcd8f8b837d050fc889edcef7ecb0).
- Scope: use the four committed demo WebP files instead of mutable upstream network URLs, retain a filename allowlist and explicit WebP MIME type, and add seven integration regression cases. No changes to Payload core or unrelated product behavior.
- Tested revision: `35cb142baa6da9621897c2e99f39920e1be426d4` (includes the new CI workflow).
- Evidence: [GitHub Actions run 52249188774](https://github.com/ajmeireles/thinknew-cms/actions/runs/52249188774), [job 161576214203](https://github.com/ajmeireles/thinknew-cms/actions/runs/52249188774/job/161576214203). Job conclusion success and raw logs independently inspected by the coordinating agent.
- Environment: public repository, standard GitHub-hosted Ubuntu runner, Node 24.24.0, pnpm 11.28.6, PostgreSQL 17.12 disposable service, synthetic credentials, Chromium. Checkout and Node setup actions pinned by commit. No artifact/cache upload, paid runner, external database, production credential or deployment used.

| Check | Result | Evidence |
| --- | --- | --- |
| Frozen dependency installation | PASS | pnpm 11.28.6 |
| TypeScript | PASS | `pnpm exec tsc --noEmit` |
| Targeted ESLint | PASS | Seed implementation and regression spec |
| Seed regression suite | PASS | 7/7 |
| Header and API integration regression | PASS | 2/2; total Vitest 9/9 |
| Production build | PASS | Next.js compile, TypeScript, static pages and sitemap |
| Unauthenticated production-mode seed | PASS | HTTP 403 |
| Authenticated production-mode seed | PASS | Started built app; authenticated with synthetic first user; seed succeeded |
| Seeded media | PASS | Four media records, all four WebP HTTP responses checked for RIFF/WEBP signatures |
| E2E regression | PASS | 9/9 Chromium tests, 3 admin and 6 frontend; no retries, development server |
| Overall CI | PASS | 18/18 Vitest and Playwright tests plus production-mode smoke assertions |

Limitations: the seed smoke test used only the disposable CI database and a normal checkout with source assets available. Standalone/minimal deployment packaging, missing/corrupt assets during destructive seeding, production storage, real data and deployment are NOT TESTED. The seed clears data before reading images; use it only in disposable environments. Global ESLint was not rerun, and earlier React hook findings remain unresolved. The pipeline does not certify production security or independent full project recovery. The successful cross-agent implementation/verification workflow used an existing OpenHands conversation; no new conversation was created during Phase 6. OpenHands billing/model usage was not independently audited. CI execution contributes direct evidence of functional correctness, not a general certification of autonomous agent continuity.

Tracking: [Draft PR #4](https://github.com/ajmeireles/thinknew-cms/pull/4). No merge or deployment authorized or performed.

## Phase 7 global lint diagnostic

[Run 52250315216](https://github.com/ajmeireles/thinknew-cms/actions/runs/52250315216/job/161579833636) at `6cf49cd532b0d57b2337f4d28bf97a8cb38b9d42`: logs inspected, 9/9 integration and 9/9 E2E, TypeScript, targeted lint, build and seed smoke PASS. Global ESLint FAIL (exit 1, nonblocking diagnostic): Header/Component.client.tsx 28:47, providers/Theme/ThemeSelector/index.tsx 33:5, providers/Theme/index.tsx 51:5 (`react-hooks/set-state-in-effect`); collections/Posts/hooks/populateAuthors.ts 8:71 and tests/e2e/admin.e2e.spec.ts 8:38 (`@typescript-eslint/no-unused-vars`, warnings). Two unused bindings removed at `017a32d08b7f97cf5b01ceb59d02f8e8ca8af7ba`; new CI results pending. No rule suppression added. No merge or deployment.


[Run 52251190812](https://github.com/ajmeireles/thinknew-cms/actions/runs/52251190812/job/161582617357) at `017a32d08b7f97cf5b01ceb59d02f8e8ca8af7ba`: raw logs inspected; 9/9 integration, 9/9 E2E, TypeScript, targeted lint, production build and authenticated seed/image smoke PASS. Global ESLint FAIL with exactly 3 errors and 0 warnings; unused bindings corrected.

### Phase 7 candidate — React theme remediation

- Base: `a2504fb9d6c69f5aa62021dac7fb93db1619935c`. Consolidate header theme retention in its existing provider rather than copying context to local state; null retains the last explicit theme. Preserve the deterministic initial header markup. Use React's [useSyncExternalStore](https://react.dev/reference/react/useSyncExternalStore) to read site theme preferences from browser storage, with the same initial server/hydration snapshot. Synchronize the DOM attribute in an effect; selector derives its value from context. Automatic preference now follows media-query changes; persisted preference also follows storage events. No new dependency, core changes or lint rule suppression.
- Retain existing header hydration/navigation and retention coverage; add E2E coverage for explicit light/dark choice, reload persistence, automatic reset and system color scheme changes. Change global lint from diagnostic to a blocking zero-warning check. Candidate validation: [run 52251748478](https://github.com/ajmeireles/thinknew-cms/actions/runs/52251748478/job/161584406800) at `67b773575c1c105a5155a2cbd6451918547fdc90`, raw logs inspected. PASS: frozen install, TypeScript, targeted lint, global lint (`--max-warnings=0`), 9/9 Vitest, production build, authenticated seed/image smoke, unauthenticated seed denied, 10/10 Chromium E2E including new theme preference test (19/19 total). No retries. Standard public runner and disposable PostgreSQL. Cross-tab storage synchronization is implemented but not independently exercised in the browser suite. No merge or deployment.


## Phase 8 candidate — demo seed safety

- Base: `67b773575c1c105a5155a2cbd6451918547fdc90`. Review found that the template's authenticated seed route is destructive and was enabled by default; demo attribution account used a fixed password while authenticated users have broad access. Do not consider the baseline safe for real data.
- Require explicit server-side `THINKNEW_ALLOW_DEMO_SEED=true` before touching Payload; preserve authentication check; hide the dashboard action by default. Generate an unexposed random password for the demo author instead of a fixed credential. Existing seeded environments are not automatically remediated. No real credentials, data, permission changes or deployment.
- Add isolated negative route tests for absent/invalid flag and unauthenticated access, plus authenticated opt-in positive test without database mutation. Scope the CI opt-in to the production-mode disposable smoke step and verify the former demo credential is rejected. Qualification: [run 52252331772](https://github.com/ajmeireles/thinknew-cms/actions/runs/52252331772/job/161586296359) at `7b1f0a4d07ff72a3b173bbe8d8dfcbfb8095b30a`, raw logs inspected. PASS: TypeScript, targeted and strict global lint, 15/15 integration (six new route cases), production build, authenticated opt-in seed, unauthenticated seed denied, four WebP HTTP checks, former demo credential rejected, and 10/10 E2E (25/25 total). No retries. Default-disabled route tests are isolated mocks; the live smoke exercised enabled mode only. This does not certify tenant isolation, role authorization, real-data backup/rollback, CSRF, account recovery, seed atomicity or production readiness.


## Phase 9 candidate — seed media preflight

- Base: `7b1f0a4d07ff72a3b173bbe8d8dfcbfb8095b30a`. Existing seed read the four assets after destructive operations. Move all reads before the first database mutation and check RIFF/WEBP signatures and declared container length. Independently checked all four committed asset headers and lengths on GitHub (117606, 168786, 112146, 771366 bytes respectively): match.
- New isolated tests: missing final asset, invalid format, and truncated RIFF declaration fail before any mocked database write; retain all existing tests and live disposable seed smoke. Qualification PENDING. This is basic container validation, not full image decoding, transactional rollback, concurrent seed protection, real-data authorization or production deployment qualification. Never enable seeding for real data.

- [First candidate run 52252842804](https://github.com/ajmeireles/thinknew-cms/actions/runs/52252842804/job/161587918805) at `1ef1e26bbc28b1333ba96e8bed8ac28368c0a3fd`: raw logs inspected. TypeScript, targeted and strict global lint PASS. Integration FAIL during collection of the new suite due to missing default export on the `fs/promises` mock; other 15 tests PASS. Build, live smoke and Chromium NOT RUN. Correct the test mock by preserving real module exports and overriding both import forms; no implementation change. Requalification PENDING.

- [Second candidate run 52253139123](https://github.com/ajmeireles/thinknew-cms/actions/runs/52253139123/job/161588887330) at `f0d385ebcaca2edfbca6232f32e1399862f63438`: raw logs inspected. TypeScript and strict lint PASS; 17/18 integration tests PASS, including invalid and truncated preflight cases. Missing-asset case FAIL due to `actual.readFile is not a function` in the test fixture, not an observed seed database mutation. Replace the unneeded real-module lookup with a deterministic synthetic RIFF header for the other three reads (real WebP bytes remain covered separately). Build, live smoke and Chromium NOT RUN. Requalification PENDING.

- [Third candidate run 52253446525](https://github.com/ajmeireles/thinknew-cms/actions/runs/52253446525/job/161589878738) at `1777d2237716f33e78165547e3bd6496ef332c2e`: raw logs inspected. Strict global lint zero warnings, targeted lint, TypeScript, 18/18 integration (all three preflight negatives), production build, authenticated opt-in seed, unauthenticated seed denied, four WebP HTTP checks, fixed demo credential rejected and 10/10 Chromium E2E PASS (28/28 total, no retries). Phase 9 complete. No production deployment.

## Phase 10 candidate — standalone packaging qualification

- Base: `1777d2237716f33e78165547e3bd6496ef332c2e`. Read-only comparison: the inherited [Payload v3.97.0 Dockerfile](https://github.com/payloadcms/payload/blob/v3.97.0/templates/website/Dockerfile) expects `.next/standalone`; current Next config does not enable it. Inherited `docker-compose.yml` uses MongoDB and Yarn, unlike documented PostgreSQL/pnpm baseline. No `.dockerignore` is present; do not run the inherited container build with local secrets or generated media. Dockerfile/Compose are NOT QUALIFIED; documented `compose.local.yml` is the tested local database setup.
- [Next.js v16.4.6 output documentation](https://github.com/vercel/next.js/blob/v16.4.6/docs/01-app/03-api-reference/05-config/01-next-config-js/output.mdx) specifies opt-in standalone output and explicit public/static copies. Keep normal build and smoke checks unchanged. Add optional packaging build via a flag in the existing workflow, copy standalone output/public/static to temporary directory, temporarily hold checkout seed WebP files to prevent accidental source-asset fallback, bind to localhost on an alternate port, verify routes and authenticated opt-in seeding and four WebP responses; restore fixtures on exit. Reuse disposable CI PostgreSQL and synthetic account only. No Docker image build, external infrastructure, production architecture choice, deployment, paid runner or artifact upload.
- Qualification PENDING. Even if runtime smoke passes, real storage durability, isolation of media output paths, Docker build, migrations, production authorization and real-data readiness remain NOT TESTED.

- [First standalone candidate run 52254121269](https://github.com/ajmeireles/thinknew-cms/actions/runs/52254121269/job/161592054708) at `add8cf405559fc59082d57d90c9f0d1ddc85abcc`: raw logs inspected. All normal checks PASS (18/18 integration, 10/10 Chromium, strict lint, TypeScript, normal build and disposable seed smoke). Standalone build, isolated startup, route and authenticated login checks reached successfully; standalone seed FAIL HTTP 500, with ENOENT on the package-local `src/endpoints/seed/image-post1.webp`. Subsequent media assertions NOT RUN. The asset preflight now fails before destructive operations by design (live database state was not independently compared). Add route-scoped `outputFileTracingIncludes` for exactly the seed WebP glob, enabled only for the optional standalone build; requalification PENDING. No Docker or production deployment.

- [Corrected standalone run 52254798265](https://github.com/ajmeireles/thinknew-cms/actions/runs/52254798265/job/161594262486) at `b7c39ebf303d08277087fa4b6ceb950c7f45208c`: raw logs inspected. All normal checks PASS (18/18 integration, 10/10 Chromium, strict lint, TypeScript, normal build and disposable seed smoke). Additional standalone build and isolated runtime routes, unauthenticated denial, authenticated demo seeding, and four WebP HTTP signatures PASS with checkout seed assets held outside the checkout. Phase 10 complete for optional standalone output on the standard Linux runner with disposable PostgreSQL only. Dockerfile/Compose, media output path isolation/durability, deployment, production security and migrations remain NOT TESTED.

## Phase 11 candidate — clickable card regression (issue #5)

- Base `b7c39ebf303d08277087fa4b6ceb950c7f45208c`. [Issue #5](https://github.com/ajmeireles/thinknew-cms/issues/5) manual coverage previously passed; global lint and header/theme acceptance are qualified. Add two specific Chromium tests for clicking a card description and modifier-clicking its native title link, asserting popup URL and unchanged originating page. Existing title-navigation regression retained. No application behavior changes; automated qualification PENDING.
- The version-matched upstream [seed implementation](https://github.com/payloadcms/payload/blob/v3.97.0/templates/website/src/endpoints/seed/index.ts) has a nested array of category-creation promises in the outer Promise.all; it does not await those individual promises. Follow-up: add a deterministic barrier regression before a minimal correction. Do not treat this read-only finding as a tested runtime failure.

- [First Phase 11 run 52255390144](https://github.com/ajmeireles/thinknew-cms/actions/runs/52255390144/job/161596150034) at `5fc1112b1982a06c6a211ea59960f3210f5744f9`: logs inspected. Strict lint, TypeScript, 18/18 integration, normal build and disposable smoke PASS. Chromium 11/12 PASS, including card description navigation; modifier-click test FAIL waiting for page-scoped popup event (30s). Standalone revalidation skipped following E2E failure. This does not establish whether native new-tab behavior failed or the event observation missed it. Observe page creation at browser-context scope and wait for hydration before clicking; retain assertions for destination and unchanged originating page. Requalification PENDING.

- Corrected [CI #12 / run 52256152979](https://github.com/ajmeireles/thinknew-cms/actions/runs/52256152979/job/161598608576) at `4b403c809987aa10960943b82a829344e926cfc3`: raw logs inspected; strict global lint, targeted lint, TypeScript, 18/18 integration, 12/12 Chromium E2E (including native modifier-click), production build, disposable seed/media smoke and isolated standalone smoke PASS (30/30 functional tests). Next.js emitted image fill/parent position warnings; track separately. No application code change or production qualification. Phase 11 complete.

## Phase 12 — seed category completion barrier

- Phase 12 regression [CI #13](https://github.com/ajmeireles/thinknew-cms/actions/runs/52258807616/job/161607346223) at `45f4ed03edff1d1e13c4de183c250c0ceb7531d9`: raw logs inspected; TypeScript and strict lint PASS, 18/19 integration PASS; new barrier test FAIL at line 111:77 (posts started before category completion). Build, E2E and smoke skipped. Minimal correction spreads category promises into the existing Promise.all at [b877720](https://github.com/ajmeireles/thinknew-cms/commit/b87772018b243a280b8b7a40b828483f3ec99217). Requalification PENDING.

- Phase 12 complete. [CI #14](https://github.com/ajmeireles/thinknew-cms/actions/runs/52259306143/job/161608987420) at `b87772018b243a280b8b7a40b828483f3ec99217`: raw logs inspected; 19/19 integration, 12/12 Chromium E2E, TypeScript, strict lint, build, disposable seed/media and isolated standalone PASS (31/31). Category barrier regression passes. Existing Next.js image fill/static parent warnings remain. No production qualification.

## Phase 13 — post hero fill positioning

- RED: [CI #15](https://github.com/ajmeireles/thinknew-cms/actions/runs/52259947859/job/161611079086), regression commit `2c2d1870f42420e654797cc9fecab6d414f67eb6`; 12/13 E2E passed, new test failed at line 170 with computed position static. Standalone skipped.
- GREEN: [CI #16](https://github.com/ajmeireles/thinknew-cms/actions/runs/52260391393/job/161612548972), correction `d2fc43dfc073495873a262e77786214e814a1c83`; raw logs inspected: 19/19 integration, 13/13 Chromium E2E, strict lint, TypeScript, build, disposable seed/media and isolated standalone PASS. New positioning test passed; zero invalid-position warnings in retrieved logs. The test establishes visibility and parent positioning, not pixel equivalence or responsive geometry. Geometry qualification remains pending; no production qualification.

- Phase 13 complete within disposable Linux/PostgreSQL scope. [CI #19](https://github.com/ajmeireles/thinknew-cms/actions/runs/52261756761/job/161617125578) at `13e043dafe9457a8acd5d95ffc601504d400be21`: raw logs inspected; 20/20 integration, 15/15 Chromium E2E (390x844 and 1440x900 geometry), strict lint, TypeScript, build, seed/media and isolated standalone startup/authentication/reseed/four media responses PASS (35/35 functional tests). No deadlock or invalid-position warning in retrieved logs. CI #17 exposed pages/media deletion deadlock; CI #18 deterministic RED peak 7 expected 1; serialized collection/version deletion now GREEN. Concurrent independent seed requests, pixel equivalence, other browsers and production remain NOT TESTED. Next: review canonical scope and independent review requirements before selecting another justified increment.

## Phase 14 — audit evidence reconciliation

- Phase 13 missing direct evidence links: [CI #17](https://github.com/ajmeireles/thinknew-cms/actions/runs/52261017702/job/161614593558) at `f155ff9667a996872f2efe325bb73ede3849fe1d` (geometry PASS; standalone reseed deadlock FAIL); [CI #18](https://github.com/ajmeireles/thinknew-cms/actions/runs/52261576682/job/161616538593) at `ff8317167a3ef6c82a7ee2bc750996216caf4fa5` (mock serialization RED, peak 7 expected 1). CI #19 GREEN as above. Mock evidence does not establish database lock behavior independently.
- OpenHands audit at `ff6f88b0c94ec0742a0c95bcce7ed70b0c4da34a`: overall PARTIAL; see [STATUS.md](STATUS.md). Auditor output is not independent proof of each finding. Coordinator confirmed F10 missing explicit overrideAccess in public read utilities and search; actual unauthorized disclosure NOT TESTED. F12 already specifies depth: 0, contrary to part of auditor recommendation; avoid redundant changes. F15 server component flag exists; runtime UI visibility NOT TESTED. F14 documentation corrections do not change runtime code. No new CI executed for documentation-only changes. Product license remains a PO decision.

### Phase 14 — F04 isolated E2E identity

RED: [CI #20](https://github.com/ajmeireles/thinknew-cms/actions/runs/52264828531/job/161627213647), regression commit `9e5d3b315a60787c2a9b330bf4c05e45e70c8562`, 20/21 integration, expected fixed-email assertion failure. GREEN: [CI #21](https://github.com/ajmeireles/thinknew-cms/actions/runs/52265061336/job/161627952370), code `ff9d07ba10cc5c54c4b1bfff690ebb2cad38e2ec`, raw logs inspected: 21/21 integration, 15/15 Chromium E2E, TypeScript, strict lint, build, seed/media and isolated standalone PASS at 09:24:11 UTC. F04 fixed within disposable test scope; crash cleanup and real database use not qualified.

### Phase 14 — Shared PostgreSQL test isolation
CI #22 and #23 failed during concurrent schema initialization (existing indexes `_posts_v_rels_users_id_idx` and `forms_blocks_number_order_idx`); F02 regression passed both times. [CI #24](https://github.com/ajmeireles/thinknew-cms/actions/runs/52266294074/job/161632047955) at `02862c0e01dfa5abfe0ec8e067c23c5020e51004` with Vitest fileParallelism false: raw logs confirm 22/22 integration, 15/15 E2E, strict lint, TypeScript, build, seed/media and standalone PASS at 09:31:51 UTC. Test isolation qualified for this run; F02 early failure sentinel passes, RED not established, full atomicity NOT TESTED.

### Milestone B — Editorial acceptance evidence (2026-12-28)

CI #25 [run 52268524633](https://github.com/ajmeireles/thinknew-cms/actions/runs/52268524633), job 161639415928, code revision `afc734d5aa8ed846e184c7116bd6ac554b8ab5af`: all gates passed. Raw logs inspected: 22/22 integration, 16/16 Chromium E2E, editorial lifecycle passed in 9.0s, isolated standalone PASS at 09:46:02 UTC. Authenticated REST creation/edit/publication, anonymous frontend draft invisibility and published content, disabled seed dashboard action and route, fixture cleanup passed. F15 runtime absence qualified in disabled mode. Manual editor interaction and PO-accessible local instance remain pending; no production or multi-tenant qualification. Next: execute the README local demonstration on a disposable database with PO access; no further inherited-template fixes justified by this result.

## Milestone B closure — PO acceptance (2026-12-28)

PASS (PO-reported manual acceptance, not independently observed): local macOS ARM64, Node 24.24.0, pnpm 11.28.6, Docker PostgreSQL 17, revision `69d8f53f2d1a5a9bdbf4b02640f5388f52693dd6`. User terminal output confirmed fast-forward update and frozen install; PO confirmed frontend and admin working after restart and all six manual checks: admin login, synthetic page creation, draft not publicly visible, edit and publish, public content visible, dashboard seed action absent. Existing local database retained; seed explicitly disabled. No credentials or private content recorded. CI #25 provides separate automated evidence (38/38). Local manual results are PO attestation, not raw browser traces; production, external access and tenant isolation NOT TESTED. B closed within local demonstration scope. C active: compare native version-pinned REST/GraphQL and independent frontend options; select smallest read-only public-content PoC, no new hosting or core changes. Preserve existing working app.

### Milestone C — CI #27 GREEN

[Run 52272131610](https://github.com/ajmeireles/thinknew-cms/actions/runs/52272131610/job/161651655622), revision `061fd5b251c049dd20cc32701bc1a0a8c2375e98`: raw logs inspected; 22/22 integration, 16/16 Chromium E2E, extended editorial lifecycle PASS (12.0s), isolated standalone PASS at 10:09:39 UTC; all workflow gates successful. Separate Node frontend demonstrated published page visibility and initial draft absence through native REST. Backend outage, edited draft absence on independent frontend, pagination, full rendering, external hosting and tenant isolation remain unqualified. Next add bounded failure-path coverage without backend changes.

## Milestone C — Independent frontend local acceptance (2026-12-28)

[CI #30](https://github.com/ajmeireles/thinknew-cms/actions/runs/52273310819/job/161655369850), code `368c17d63b1808eb3840cdedda68fea93f2462ff`: all workflow gates successful; raw logs confirm 23/23 integration (including independent frontend failure-path test), 16/16 Chromium E2E (editorial lifecycle 11.5s). CI #29 failed on unused TypeScript suppression, removed before #30. Local revision `4f7139004c41c8203c5e36d9b76ccc1c8f2447c8`: PO terminal evidence shows separate loopback Node listener on 3300, HTTP 200 from frontend and CMS REST on 3000; screenshots show browser list, synthetic draft in admin, and new page visible in frontend. PO explicitly confirms absence while draft and visibility only after publication. Local draft absence is PO attestation, not independently captured. PASS for bounded independent public-content list PoC. No database changes by coordinator, no deployment or new dependencies. Full rendering, external hosting, tenant isolation and production security NOT TESTED. C remains active: evaluate native multi-tenant extension and isolated-instance alternatives before D; reclassify F01/F05/F10 at scope transition.

## D — initial native tenant membership qualification

2026-12-28: qualification branch revision `3a61c9b036dde20fac13c1211d699acffad1ec11`, [CI #3](https://github.com/ajmeireles/thinknew-cms/actions/runs/52280268863), job 161678556507 SUCCESS. Raw logs confirm D01/D02 own list and foreign exclusion, D03 foreign create/reassignment denial, D04 foreign update/delete denial and unchanged foreign title, D05 combined privilege change denial. Scope: one synthetic editor, two tenants, minimal articles, Local API overrideAccess false, disposable PostgreSQL 17. Dependency hashes match run #2. Symmetric editor B, drafts, separate role/membership attempts, REST, public delivery, settings and platform administrator operations remain NOT TESTED. Node DEP0169 warning observed in artifact action; no failure. Generated lockfile not yet committed. No production isolation claim.

## D — isolated two-tenant fixture qualification (2026-12-28)

[CI #9](https://github.com/ajmeireles/thinknew-cms/actions/runs/52287406274), job 161702238048, qualification revision `49ab2e344a3df6de7ed51e56914583f11cc4fe52`: SUCCESS. Raw logs confirm positive evidence for D01–D10 in the bounded fixture: bilateral membership, draft writes, separate escalation attempts, platform read/update, settings, anonymous denial, trusted published delivery, two independent frontend processes. CI #6 failed because anonymous denial returned 403 rather than an empty list; CI #7 failed because fixture articles were not explicitly published. Corrections `97d6a3c` and `a2bdfd3` passed CI #8 and #9. D08 uses two loopback tenant-bound HTTP adapters and the existing independent frontend; not production REST or domain routing. D10 read/update only; no comprehensive administrator qualification. Fixture is not integrated into Website; lockfile persistence, inherited surface access, versions/restore, media, forms, search, preview, same-slug behavior, real backoffice and PO acceptance remain outstanding. Next: prepare a reproducible isolated demonstration and qualify integration boundaries before enabling multi-tenant Website access. Preserve existing local database and baseline; no deployment or merge.

## Cloudflare online DEV qualification — 2026-12-28

- Build and dry-run: PASS, [run 52302434531](https://github.com/ajmeireles/thinknew-cms/actions/runs/52302434531), job 161752374591, revision 667697c23f31fbc5ea780fc948a512ddc4b67212. 23/23 integration tests; Worker upload 19313.91 KiB, gzip 4392.17 KiB, 155 assets. No deployment.
- Local runtime smoke: pending [run 52303364993](https://github.com/ajmeireles/thinknew-cms/actions/runs/52303364993), revision 9ce8c3c50a4028a7378f3669147a213fb4cfcdcb. Loopback-only frontend, admin login route and REST response shape, disposable PostgreSQL. This does not establish authenticated editorial operation, tenant isolation, hosted CPU limits or account entitlement.
