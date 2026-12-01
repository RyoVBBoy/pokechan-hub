# Stage 4-B — bounded tactical scenarios and their connection to the Party Check core

Status: dormant engine (no UI reads it). Party Check UI is unchanged until the redesign
specification is supplied.

## 1. Branches

- `feature/party-integration-4b-20261201` — origin/main + PR #29 (dex coverage, stage 3) + PR #31
  (Party Check shared core). Merged without conflicts; full suite green.
- `feature/party-scenarios-4b-20261201` — this work, on top of the integration branch.

## 2. Two metrics, never mixed

| Metric | What it measures | Where | Floor |
|---|---|---|---|
| Immediate action (single) | one use of a move, integrated objective | `tests/dexpage.mjs` | 199/346 |
| Immediate action (double) | one use, joint doubles objective | `tests/dexpage.mjs` | 236/346 (was 226) |
| Tactical scenario | bounded fixed-line 1v1 scenarios, up to 5 turns | `tests/scenarios.mjs` | 266/346 |

`PC_METRIC = {IMMEDIATE, TACTICAL}`. `pcTactical(entries)` returns `value.metric = 'tactical'`.

## 3. Engine (`src/js/89-battle-scenarios.js`)

`scScenario(me, op, line, opt)` plays a fixed line of our moves (last one repeats) against an
opponent that always picks its highest-damage reviewed attack, for both a pessimistic and an
optimistic **path** (rolls, speed ties, hit counts, sleep length, Protect chain, full paralysis).
These are paths, not global bounds: order-dependent effects (self-drops, Sitrus/Torrent
thresholds, wasted heals) can invert end HP; `inversions` counts them, `scPathConsistent` checks
the real invariants (HP range, single faint, outcome vs faint turns, horizon, probability).

Modelled state transitions (Showdown order; independent expected values in `tests/scenarios.mjs`):

- Order: priority, Prankster, Tailwind (4 turns incl. the turn of use), Trick Room (5, reuse ends it).
- Protect/Detect: +4, consecutive use fails in the pessimistic path; Unseen Fist → unsupported.
- Reflect / Light Screen (5, Light Clay 8), Brick Break / Psychic Fangs remove them.
- Future Sight: hits at the end of turn t+2 with the user's current stats; one per target.
- Wish: heals floor(max/2) at the end of t+1. Yawn: asleep at the end of t+1, sleep 1 vs 3 turns.
- Poltergeist: fails on an itemless target.
- Multi-hit: per-hit HP distribution (`hitRemainingDist`), contact punishment per hit → unsupported.
- Toxic/burn/poison, Leftovers, Sitrus Berry, recoil, drain, Life Orb, Steel Beam, stage changes.
- Encore (3, 4 if the target already moved), Taunt, hazards (bookkeeping only; no switching).
- **New in this batch:** Roost (round(max/2); loses Flying for the rest of the turn, pure Flying →
  Normal, fails at full HP), crash moves High Jump Kick / Supercell Slam (floor(max/2) on Protect or
  type immunity; Magic Guard exempt), Burn Up / Double Shock (fail without the type; the type
  becomes `???` after a connecting hit), Gigaton Hammer (a line using it twice in a row is
  `invalid`; a default line forced to repeat it is `unsupported`).

Assumptions recorded in every result: `no-switching`, `opp-max-damage-policy`, `all-actions-hit`
(accuracy kept as `hitProb`), `no-crit`, `no-secondary-chance`, `no-weather-terrain`,
`fixed-ev-spread`. This is not a full battle simulation.

## 4. Party Check core connection

`pcTactical(entries, opt)` (entries = `[{no, set}]`) runs `scTacticalEval` per member against the
reviewed benchmark opponents and aggregates with `pcCombine`: a member without a registered set is
`unsupported` (`no-registered-set`), an unknown form `invalid`, so the team becomes `partial`
instead of hiding gaps. Evidence: engine, members, turns, assumptions, `device:false`.

## 5. Remaining honest blockers (tactical)

Switching moves (Parting Shot, U-turn family), setup moves whose user ability is not in the
reviewed setup table, post-hit stage changes with unreviewed abilities, Future Sight from forms
with unimplemented damage abilities (Trace/Forecast), and damage moves blocked by
`CALC_UNIMPL` abilities. They stay `unsupported`/`partial`.

## 6. Independent-review fixes (PR #32, 2026-12-01)

| # | Finding | Fix | Regression test |
|---|---|---|---|
| 1 | Scenario recoil used the opposite roll of the hit | Recoil = round(dealt × ratio) of the damage dealt in the same path | `scenarios` 19 (`recoilPathOk`) |
| 2 | Impossible state paths | `scHitOutcome` carries the target's post-hit state (Focus Sash, resist berry, Air Balloon consumed; Disguise; Stamina/Weak Armor stages), equal-HP ties broken by rolled damage, ambiguous → unsupported. Showdown order: damage → drain → stat changes → contact chip → Sitrus → recoil → Steel Beam → Life Orb, nothing after the attacker faints. Faint check after each residual step; Sitrus after Future Sight and burn/poison ticks; Normal Gem consumed; multi-hit into Sitrus unsupported | `scenarios` 20–25 |
| 3 | Move ownership reported as a verified win condition | Ownership = candidate (`basis:'move-ownership'`). A setup win condition is demonstrated only when `[setup, attack]` wins the pessimistic path and `[attack]` alone does not; still `estimated`. Recovery stays ownership-only | `party-core` winCon* |
| 4 | Weather recorded as metadata on an unconditional score | `pcSynergy` with weather/terrain/field/context → `unsupported` (`conditional-context-not-evaluated`); unconditional score marked `conditional:false` | `party-core` synergy* |
| 5 | Hard locks covered slots/moves/mega only | `pcValidateLocks`: mons/form, moves (learnable, ≤4), abilities (holdable), items (in game or own Mega Stone, no duplicates), SP (0..32, ≤66), nature, mega, conflicts, unknown keys. `pcLockCheck` enforces on a candidate; `pcObjectiveVector` refuses a violating team before scoring | `party-core` lock* |
| 6 | Evidence lacked actual inputs/versions | Every evidence carries `versions` {core, scenario, data fingerprints of moves/species/megas/learnsets/abilities, usage snapshot, stats date}; scenario/versus/objective evidence carry full mon inputs (form, ability, item, moves, stats, stages, HP), opponent sets, line, turns and conditions | `party-core` ev* |
| 7 | Objective denominators excluded missing opponents | Denominator = whole pool; each axis is an interval [proven, proven+unknown]; `score` = lower bound; `pcObjectiveDelta` calls an axis improved only if the new lower bound beats the old upper bound, and refuses different pools | `party-core` objective* |
| 8 | Dex audit workflow skipped PR #32 | Branch filter and `if:` include `feature/party-integration-*` / `feature/party-scenarios-*` | CI |
| 9 | Playwright install failed (Ubuntu mirror timeout, apt exit 100) and tests then ran without build artifacts | `tools/ci-install-browser.sh` (3 attempts, apt refresh, binary-only fallback, must launch); later steps require a successful build; `tests/build-guard.mjs` refuses missing or stale `dist/` / `worker/dist/` | guard verified locally (missing → exit 2, stale → exit 2) |
