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
