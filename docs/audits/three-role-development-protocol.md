# Game Kid/s — three-role development protocol
Status: pilot; not a production release authorization.
## Roles and handoff
- Developer: implement product on PR 24 and operations, monetization and brand on PR 25. Select bounded batches from latest evidence. Add tests and record exact commit SHA and CI run IDs. Never count a status check as implementation.
- Auditor: read-only inspection of both PRs, changed files, CI logs, and coverage. Record findings as GitHub PR comments tagged [GK-AUDIT] with audited SHA, severity, reproduction, expected result, and proposed scope. Never approve an untested change.
- Repairer: read latest [GK-AUDIT] and failed CI evidence; fix on a separate repair branch, with regression tests and a PR targeting the affected development branch. Do not edit developer branches directly. Report exact SHA and CI status for re-audit.
## Concurrency and safety
Developer checks open repair PRs and audit comments before touching affected files. Defer overlapping files until repair review; choose a different work package. Before any write, re-fetch head and blob SHA; abort stale writes and retry from fresh content. No force push. This is cooperative coordination, not an atomic distributed lock.
## Outcome gates
Track code/test commits, tests passed/failed/pending, single and double coverage separately, and evidence links. If no progress, explicitly attempt the blocked operation and record actual error; do not invent errors. Distinguish pending CI from failure. Audit may legitimately find no issue. Repair may legitimately have no eligible finding.
## Release restrictions
No main merge, production deployment, paid services, new personal data collection, or claims of device verification without established authorization and release gates. Preserve existing coverage; never weaken a test to increase counts. No official image reuse without rights.
## Pilot acceptance
Three roles execute independently; developer produces a substantive change, auditor independently inspects exact SHA, repairer resolves a real finding if present, and re-audit verifies it. Scheduled task completion is not development completion. Hourly tasks are not immediate event-driven agents.

## Execution budget and stall recovery
- Developer: prioritize the known actionable task before broad inventory; retrieve only the relevant source, tests and current head. Reserve tool calls for writing and verification. While CI is pending, work on a nonoverlapping package in another domain.
- Auditor: skip repeat full-log inspection for an unchanged audited SHA without a new failure. Inspect changed files and failed jobs first; persist actionable findings before exhausting the execution budget.
- Repairer: concrete [GK-COORD] P0 findings are eligible even with green CI, if the development branch still lacks the change. Use a separate branch and targeted regression test; check for overlapping work first.
- Coordinator: distinguish actual tool-limit errors from runs that never attempted writes. Avoid duplicate findings. Track evidence of implemented changes, not the number of successful task runs.
- The execution budget is finite; do not claim guaranteed progress, automatic dispatch or immediate repair. If blocked, record the exact attempted operation and observed result, rather than repeating a full inventory.
