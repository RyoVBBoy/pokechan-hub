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
