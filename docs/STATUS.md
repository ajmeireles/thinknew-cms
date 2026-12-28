# Current checkpoint

Date: 2026-12-28.
Scope: official Website application baseline, global lint remediation and bounded demo seed safety.

- Previous merged baseline: 51359d75971e6a881f7e3ec6072403cd12de93cc (PR #3).
- Task branch: feat/official-website-baseline; [Draft PR #4](https://github.com/ajmeireles/thinknew-cms/pull/4).
- Payload 3.97.0 Website template, Next.js 16.4.6, PostgreSQL 17; backend, admin panel and frontend previously operational locally.
- Clickable-card ref correction: 1b19d80; Header regression baseline: 8eb6e23.
- Phase 6: reviewed OpenHands seed image patch persisted at e53775b. Four committed WebP images replace mutable upstream URLs; seven regression tests added.
- Standard free GitHub Actions runner validation added at 35cb142baa6da9621897c2e99f39920e1be426d4. [Run 52249188774](https://github.com/ajmeireles/thinknew-cms/actions/runs/52249188774) PASS: 9/9 integration, 9/9 E2E, TypeScript, targeted lint, production build and actual authenticated seed/image smoke test using only disposable PostgreSQL. Logs inspected.
- Phase 7 diagnostic: run 52250315216 at 6cf49cd PASS 18/18 functional tests; global ESLint FAIL (3 errors, 2 warnings), logs inspected. Two unused bindings removed at 017a32d; [run 52251190812](https://github.com/ajmeireles/thinknew-cms/actions/runs/52251190812) PASS 18/18 functional tests, global lint FAIL (3 errors, 0 warnings), raw logs inspected.
- Phase 6 bounded implementation and verification complete; no merge or deployment. No new OpenHands conversation during Phase 6.
- Phase 7 candidate: remove redundant header state and preserve the last explicit header theme in its provider; use React's browser-store subscription with a deterministic server snapshot for site theme and selector. Add browser regression for explicit and automatic preference persistence; global ESLint is now a strict zero-warning gate. [Run 52251748478](https://github.com/ajmeireles/thinknew-cms/actions/runs/52251748478) at 67b7735 PASS: strict global lint (0 errors, 0 warnings), TypeScript, 9/9 integration, 10/10 Chromium E2E (including new preference regression), build and production-mode seed smoke; raw logs inspected. Phase 7 complete.
- Phase 8 candidate: fail-closed demo seed opt-in, dashboard action hidden unless explicitly enabled, random demo author password, and negative route tests. Enable the flag only in the CI smoke step using disposable PostgreSQL. [Run 52252331772](https://github.com/ajmeireles/thinknew-cms/actions/runs/52252331772) at 7b1f0a4 PASS: 15/15 integration (six new route cases), 10/10 Chromium, strict lint, TypeScript, build and disposable production smoke including former fixed demo credential rejection. Raw logs inspected. Phase 8 complete.
- Phase 9 candidate: preflight all four seed media reads and WebP container signatures and lengths before destructive operations. Add negative mocked tests for missing, invalid and truncated assets, asserting no database mutation. First [run 52252842804](https://github.com/ajmeireles/thinknew-cms/actions/runs/52252842804) FAIL (test mock initialization; 15 existing integration cases passed, lint and TypeScript PASS; remaining steps skipped). Corrected mock; requalification PENDING.
- Next: verify Phase 9 CI and raw logs; then assess standalone packaging without choosing production infrastructure or deploying. Other seed atomicity risks remain open. Production packaging, production security, product license, business requirements and full continuity qualification remain pending.
- No production deployment or paid services approved. Never seed a real database.

## Handoff procedure

At session start read [AGENTS.md](../AGENTS.md), this checkpoint and the relevant [project scope](PROJECT.md), [architecture](ARCHITECTURE.md), [decisions](DECISIONS.md) and [validation](VALIDATION.md) records. Verify Git state and open tasks/PRs. At session end update this checkpoint with actual work, references, unresolved blockers, authorization limits and next action. Persist any unfinished code safely on its task branch; never include secrets or confidential data. Use the Git history and PR head as the authoritative revision rather than attempting to embed a commit's own SHA in itself.
