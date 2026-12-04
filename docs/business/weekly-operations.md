# Weekly operating record

Use Japan time, Monday–Sunday. Record sources, period and missing data. Unknown is not zero. Do not collect new personal data for this report.

| Metric | Definition | Source | Baseline |
|---|---|---|---|
| Active users | Distinct users in period, only if privacy-approved measurement exists | Approved aggregate analytics | Not measured |
| Feature usage | Completed tool actions, by feature | Existing approved aggregate counters | Not measured |
| AI cost | Actual provider billed cost plus attributable infrastructure | Billing exports | Not measured |
| Incidents | Confirmed user-facing defects by severity | Issue tracker | Not measured |
| Paid members | Active paying subscriptions excluding refunds | Future payment ledger | Not launched/verified |
| Net revenue | Receipts less refunds and applicable consumption tax | Accounting ledger | Not measured |

## Release checklist
- Record commit, CI results, applicable case count and known limitations.
- Investigate failed or flaky tests; no weakening of assertions to pass.
- Check privacy, licensing, fair play and rollback before release.
- Verify deployed Pages and Worker versions; smoke-test mobile and desktop.
- Log incidents, user impact, mitigation, correction and follow-up.

Baseline evidence: PR #24 at e1391ac: dedicated dex CI 46257582773 succeeded; other three checks not yet confirmed at review. Prior 64ecce7 had four successful checks. README documents Pages, Workers, D1 and Firebase; runtime configuration and actual usage are not verified.

## Weekly record
Period:
Sources:
Metrics:
Incidents:
Three highest-priority actions:
Release decision:


## Verified source inventory — 2026-11-29
Source: `src/js/25-admin.js`, `quotaHTML(j)`, fetched from this branch. UI consumes authenticated `/api/admin/quota`; runtime response has not been accessed.
- `days[today].visit`, `view`: visit and view counters, NOT verified unique active users.
- `days[today].req`: UI describes sampled server-request estimate (1 in 20); not exact billing usage.
- `days[today].ai`, `ai_ng`: disjoint recorded AI outcomes. `worker/src/hits.js` uses `aiTick(env,st)` to record 429/503 in `_ai_ng` and all other statuses in `_ai`. The recorded rejection share is `ai_ng / (ai + ai_ng)` for complete valid periods with positive total. Neither counter measures successful conversations, tokens or billed provider calls. The two rejection statuses cannot be separated from these aggregates.
- `users`, `notes`, `opp_reads`, `replay_reads`: existing displayed counters; confirm server definitions and time windows before reporting.
- `db_bytes`, `media`: existing storage indicators; not invoice amounts.
- Seven-day table: daily requests, calls, rejected calls and visits.

Next operational record: obtain authorized aggregate admin response and provider billing export for matching dates. Record absent data as unknown. Do not infer retention from visit counts or AI unit cost from call counts alone. No additional tracking or credentials committed.

## Verified product audit baseline (2026-11-30)
PR #24 ab1ab83, CI 46337500642: 123/346 single forms evaluated, 223 excluded; doubles 91/346, 37 with candidates, 4051 attempts. Spikes single: Glalie 360 attempts, 3 candidates, 156 ms; Orthworm 360 attempts, 3 candidates, 583 ms. Doubles Spikes coverage empty. These are CI fixture results, not production latency or device verification. Other release checks not yet confirmed. Runtime visits, billing and retention remain unknown.

## Verified product and brand baseline — 2026-11-30 12:43 JST
- PR #24 2234e19, CI 46347854243: single 127/346 evaluated; double 101/346 evaluated, 39 with candidates, 4503 attempts. Not production or device verification.
- PR #25 58d1e3d, CI 46348037403: dedicated business audit passed, including consecutive calendar dates and safe aggregate totals. Earlier cd14060, CI 46347177890: all ten Chromium brand preview configurations passed. No public brand rollout authorized by these tests.
- Public homepage was retrievable, but deployed asset identity remains unverified. Do not report PR CI as production deployment evidence.
- For the next operating record, use seven completed JST calendar days; exclude today's partial data. Preserve counter definitions and invoice scope. Actual billing, demand and retention remain unknown.

## Verified audit update — 2026-11-30 13:42 JST
- PR #24 a81dbb3753c0d16d6f89262d22decb4146c94b38: four PR workflows passed. Dedicated audit 46352026965, job 141627525937: integrated coverage 127/346 evaluated, 219 excluded; primary reasons unsupported attack 93, unsupported status move 64, post-stage ability 26, no benchmark 17, status eligibility 10, setup state 5, other 4. These are fixture coverage metrics, not all-game support or device validation. Prioritize shared move mechanics, and retain conservative exclusions until verified.
- PR #25 a3d8a1f83da5874c67668efecc1c82540ce4d0f2: business audit 46352989262, job 141630510133, confirmed pricing, weekly aggregate, observation, metadata, and ten browser preview checks passed in the actual logs. Three general workflows were still running when checked. No deployment or billing authorization.
- Brand clearance: JPO search guidance https://www.jpo.go.jp/support/startup/shohyo_search.html and INPIT https://faq.inpit.go.jp/FAQ/2024/03/000288.html require checking registered/pending marks and relevant goods/services; exact text web searches alone are insufficient. J-PlatPat results and legal clearance remain unverified. Keep subtitle preview private.
- Actual billing, user retention, demand and production deployment remain unverified. No new tracking or private data collection.

## Product presentation acceptance criteria — 2026-11-30
Review proposal, not implemented UI or release authorization. Source: PR #24 a81dbb3 and current monGuide in src/js/39-guide-mons.js. For the Pokédex overview, show concise form-specific role and selected evidence, distinguish ability choices and format conditions, and use actual stat values with a consistent scale. Avoid invented scores and unsupported superiority claims. For integrated build comparisons, show actual per-opponent damage ranges, remaining HP, same-priority order, search scope and exclusions; do not claim global optimality. Clearly label independent conditions (hazards, status, taunt, encore, double focus fire). Validate representative physical, special, support, weather, defensive and Mega forms against source data and real rendered mobile/desktop UI. Business: measure existing approved aggregate counters only; paid demand and actual costs remain unknown. Brand: retain private English-only subtitle preview until clearance and approval. PR #25 ac7c053 dedicated audit 46355267262 passed, three general checks still running at inspection. PR #16 has an empty changed-file listing against its current base; reconcile history before assuming new deliverables remain in that PR.

## Verified expansion baseline — 2026-11-30
PR #24 4da8fce, dedicated CI 46360349650: doubles 104/346 joint evaluations, 40 with candidates, 4637 attempts; single 127/346. Poison Jab and Leaf Blade yielded evaluated Ariados (2 candidates), Hisuian Decidueye and Sirfetch'd (no dominating candidate). Beedrill, Mega Beedrill and Leafeon still had other excluded attacks. Fixture evidence only, not live/device verification. Subsequent 8bbc371 extends five physical attacks; results pending.
PR #25 ea8a95b, dedicated CI 46360682565: pricing (including 36 exact membership thresholds), weekly aggregates, observation validation, brand metadata and browser preview passed. Actual billing and demand remain unknown. Logo selection remains on hold; no new branding, paid entitlements, tracking or production deployment authorized.

## Verified coverage milestone — 2026-11-30 14:47 JST
PR #24 8bbc371, dedicated CI 46361240356: doubles 112/346 evaluated, 43 with candidates, 4944 attempts; single 127/346. Eight additional evaluated forms: Beedrill, Farfetch'd, Flareon, Skarmory, Serperior, Furfrou, Mega Beedrill and Mega Skarmory. These are restricted fixed-fixture evaluations; not device verification, live usage or complete turn simulation. Subsequent 95179ef expands seven special attacks; new results pending. PR #25 336cc99, dedicated CI 46361282318: pricing, weekly metrics, observation validation and private brand browser preview passed; actual billing and demand unavailable. Logo selection on hold; no release or monetization approval implied.

## Verified coverage and cost-planning update — 2026-11-30
PR #24 95179ef / CI 46361993520: 125/346 double joint evaluations, 48 with candidates, 5499 attempts. PR #24 e75c8f5 / CI 46362758647: 131/346 double evaluations, 52 with candidates, 5783 attempts; single remains 127/346. New Discharge limited eligibility at 7ef6e9d is unverified; secondary paralysis, absorption benefits and sequential battle state not evaluated. PR #25 55320bf / CI 46362371560: pricing including AI ceiling boundary regressions, weekly metrics, observation validation and brand preview passed. Actual costs and demand remain unknown. PR #16 main comparison had no file differences and matching guide source blob; production asset identity and deployment remain unverified. Preserve logo selection hold and existing free entitlements.

## Verified Discharge and reporting cutoff milestone — 2026-11-30
PR #24 7ef6e9d, dedicated CI 46364666695: 143/346 double joint evaluations, 58 with candidates, 6359 attempts. Single remains 127/346. Discharge removed the unsupported attack restriction for 15 fixture forms; 12 now have joint evaluations, two have unavailable baselines and Emolga still has another unsupported attack. This does not imply full paralysis, absorption benefit or turn-sequence support. Subsequent b9cbc90 adds seven reviewed physical moves with explicit contact metadata, results pending.
PR #25 083de2d, dedicated CI 46365032344: pricing, weekly metrics, observations (including explicit JST cutoff), brand metadata and browser preview passed. The cutoff is optional for backward compatibility; a future reporting UI must supply the authoritative date. Actual costs, demand and production asset identity remain unverified. Logo selection remains on hold.

## Verified physical expansion milestone — 2026-11-30
PR #24 b9cbc90, dedicated CI 46365569030: doubles 158/346 evaluated, 71 with candidates, 6975 attempts; single 127/346. Fifteen additional evaluated forms after seven physical attacks. This is fixed-fixture coverage, not complete battle mechanics or deployment verification. Subsequent e1922fe extends Sludge Wave, Scald and Tri Attack under restricted neutral-field conditions; CI pending. PR #25 e3cc863, dedicated CI 46365615789: pricing, weekly metrics, observation validation, brand metadata and 10 browser configurations passed. Actual billing and demand remain unavailable; logo selection remains on hold.

## Release checkpoint — 2026-11-30
Verified product PR #24 f073cae / CI 46412310333: single 147/346, double 184/346, 5880 post-stage cases with zero failures. Subsequent c7b4b25 adds four restricted single-target physical attacks to doubles; verification pending. Business PR #25 4f47b14 / CI 46413220985: offline dashboard browser checks 8/8 and brand 10/10, aggregate and pricing tests passed. Offline preview is not an authenticated production dashboard. Actual billing and demand are unknown. Do not publish the dashboard as an admin endpoint without authorization checks and production verification. Logo decision remains on hold. PR #16 has zero changed files; verify delivered asset identity instead of merging an empty PR. Separate release readiness from full mechanics coverage; do not claim unverified deployment.
