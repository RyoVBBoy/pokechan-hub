# Party Check — Stage 4 shared core (foundation)

`src/js/88-party-core.js` + `tests/party-core.mjs`. This is the shared battle-state /
tactical-scenario layer the upcoming Party Check redesign builds on. It is **dormant**:
nothing in the live app calls it yet, so existing teams, coverage floors and features are
untouched. No damage or decision formula is duplicated — every adapter delegates to a reviewed
engine and only normalises the output and tags it. **No UI work here** (that is the next stage).

## 1. Result-status taxonomy (the spine)

Every producer returns a `PcResult`:

```
{ status, value, reason, evidence, ok }
```

`status` ∈ `PC_STATUS`:

| status | meaning |
|---|---|
| `verified` | computed by a reviewed engine, no unresolved assumption |
| `estimated` | computed, but a key input was assumed (opponent set/ability/EVs, data source) |
| `partial` | aggregate where some parts are ok and ≥1 part is unsupported |
| `unsupported` | a required mechanic is outside the reviewed engines (documented exclusion) |
| `invalid` | inputs break a rule (illegal build, lock on a missing slot, bad args) |
| `failed` | an engine threw or returned a malformed value |

`ok` is true for verified/estimated/partial. `reason` is a **machine code**, never UI prose —
the redesign UI maps codes (and `evidence.refs`) to localized text.

### Aggregation — `pcCombine` / `pcCombineStatus`
Deterministic rules (order matters): any `failed`→`failed`; any `invalid`→`invalid`; any
`unsupported`→`partial` if any child is ok else `unsupported`; any `partial`→`partial`;
all `verified`→`verified`; otherwise→`estimated`. Empty→`unsupported`.
This is how a whole-team result honestly reflects one unevaluable opponent instead of hiding it.

### Reproducible evidence — `pcEvidence`
`{ engine, inputs, assumptions[], refs[], device:false }`. `device` defaults to **false**:
every value is reference-model (champions-mod-derived), never device-verified. `inputs` +
`assumptions` are enough to re-run and to explain the result.

### Guards
`pcTry(engine, fn, reason)` wraps an adapter so a throw becomes a `failed` result (never
propagates) — one broken matchup cannot abort a party evaluation. `pcResult` coerces an unknown
status to `failed`.

## 2. Battle-state & tactical-scenario adapters (implemented + tested)

| API | delegates to | status | value |
|---|---|---|---|
| `pcVersus(me, opp, opt)` | `dgMatch` | estimated (verified if `opt.oppSetConfirmed`) | `{outcome,first,spd,switchIn,me,opp}` |
| `pcOpponentPool(n)` | `metaOpps` | verified (live usage) / estimated (species fallback) | `[{no}]`, deterministic & invariant |
| `pcSynergy(cand, team, opt)` | `prScore` | estimated | `{score,tags}`, `opt.weather` recorded as assumption |
| `pcRole(entry)` | `bdMon` | verified (EVs) / estimated (base-stat fallback) | offence/defence split |
| `pcStrategies(entries)` | `teamArch` | estimated | detected archetypes (weather/TR/Tailwind/matchup/cycle/setup) |
| `pcWinConditions(entries)` | `REVIEWED_SETUP` / `REVIEWED_DIRECT_HEAL` | verified / unsupported (no registered sets) | `[{kind,carriers,status}]` |
| `pcSelection(entries)` | `dgSelect` | estimated | best selection + per-selection scores |
| `pcObjectiveVector(team, pool, opt)` | `dgMatch` × pool | combined (partial if an opponent can't be built) | `{vector:[{key,weight,score}],opponents}` — the shared scoring primitive a multi-objective optimiser searches against |

`outcome` values come straight from `dgMatch.k`: `ko_fast / switch / tank / wall / shaky / cond / lose`.

## 3. Input contracts (validators; the redesign UI produces these)

- `pcValidateIntent(intent)` → `{archetype,winCon,weight}` or `invalid`. User intent / priorities.
- `pcValidateLocks(entries, locks)` → `{slots,moves,items,mega}` or `invalid` when a lock
  references a missing slot/move or an illegal `mega`. Hard locks the optimiser must honour.

Typedefs: `PcMon {no,set?}`, `PcHardLocks {slots?,moves?,items?,mega?}`,
`PcIntent {archetype?,winCon?,weight?}`, `PcWinCondition {kind,carriers,status}`,
`PcObjective {key,weight}`.

## 4. Validation

`tests/party-core.mjs` (37 assertions, in `run.mjs` before `dexpage.mjs`): taxonomy freeze +
rank, all aggregation rules, result/evidence shape, `pcTry` throw/malformed guards, intent/lock
validators (including out-of-bounds), and every adapter against the live engines (matchup,
invariant pool, synergy incl. conditional context, role, strategy, win-conditions, selection,
objective vector incl. the partial-on-unbuildable-opponent path). Dex coverage floors
(Single 199 / Double 226) are unaffected — the module adds no behaviour.

## 5. Remaining dependencies for the Party Check redesign

These belong to the next (UI + optimiser) stage and are intentionally **not** done here:

1. **Multi-objective search.** `pcObjectiveVector` is the scoring primitive; the optimiser
   (build/EV/item/move search under `pcValidateLocks` constraints, weighted by `pcValidateIntent`)
   should reuse `mvpSwaps` / `dgImprove` and score candidates with it, so search and display agree.
2. **Opponent `buildOpp`.** `pcObjectiveVector` takes a `buildOpp(no)` → built mon. The redesign
   should supply the reviewed set builder (`detSet`/`savedToCalc`) and mark opponents it cannot
   build as `unsupported` (already handled → `partial`).
3. **Verified vs estimated matchups.** Pass `opt.oppSetConfirmed` when the opponent's set comes
   from confirmed usage/top-team data, so the UI can distinguish verified from estimated results.
4. **Scored tactical scenarios still open** (from the dex-coverage work, unchanged here):
   Protect/field-order/delayed/multi-hit-doubles need reviewed scorers before they can feed
   `pcVersus`/objectives as `verified` rather than `unsupported`.
5. **Win-condition depth.** `pcWinConditions` currently reads setup/recovery carriers from the
   reviewed tables; richer win-cons (speed control, hazard stack, specific sweep lines) can be
   added as new `kind`s without changing the result shape.
6. **Localization.** Map every `reason` code and `evidence.refs` entry to `97-dict-en.js` text
   when the UI is built; the core deliberately emits none.
