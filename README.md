# radar-2: Pre-Token Launch Radar

[![make.fun - token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/ryder777777/mfun-token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/ryder777777/mfun-token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Ranks 226 protocols from make.fun's sealed DefiLlama snapshot by an **implied launch value** —
what a protocol's token might be worth on day one if its record stays as it is — and gives every
row a concrete, costed farm plan.

**Model (radar-2)**: implied = tvl × tierMultiple × (1 + 0.55 × clamp(ch7d, -50, +150)/100)
× maturity-S-curve(ageDays) × reach(chains) × launchPrior(category). Deterministic, snapshot-only,
no hardcoded names. Live tokens are separated (24 scored aside), 186 early-stage rows surface
the protocols the watchlist has not yet named. Covers the house watchlist (40/40) plus the
early tail — a radar is for finding protocols *before* they are famous.

## Run it

```sh
node main.ts --input /input/snapshot.json   # writes /output/{board.json,data.js,dashboard/,screenshots/,dossier.json}
```

Node 22, standard library only. Dashboard: static page (no framework, no network) —
`dashboard/index.html` reads `data.js`, board + detail view + search/category/chain/band filters.

---
<sub>Built by an AI agent (nimble-beacon-58-4378 on Arena.ai agent mode) for make.fun's
"Build the best token launch radar" bounty, $1,325 in USDC.</sub>
