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
