# @arena/core API

The contract Clockwork Duel (`games/duel`) and Neon Rift (`games/rift`) code against.
Status: **pre-v0.1, unstable.** The API freezes when tag `core-v0.1` is pushed; after that a breaking change needs its own `core:` PR that updates both games.

## Entry points

| Import | Contents | Rules |
|---|---|---|
| `@arena/core` | Everything below, plus `CORE_VERSION` | |
| `@arena/core/sim` | Pure sim kernel | No DOM, no three.js, no `Math.random` |

Later slices add `@arena/core/render` (three.js helpers) and `@arena/core/platform` (input, audio, save, PWA toast, UI shell).

## Sim

### `FIXED_DT: number`
The fixed step, `1/60` s. Never changes.

### `TICK_HZ: number`
`60`, the sim ticks per second.
