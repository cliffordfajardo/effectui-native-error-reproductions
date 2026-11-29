# 05 · `Pan` Fires Stale Velocity on `panEnd` After User Pauses Still Before Lifting

**Owner:** `@effect/ui-native` (`packages/ui-native/src/kit/Pan.ts:283-314`)

## Summary

`Pan` computes `g.vx` and `g.vy` as a single-sample delta `(x - g.moveX) / (now - t)` exclusively during `phase === 1` (`topTouchMove`) when `now > t` (`Pan.ts:283-295`).

On `phase === 2` (`topTouchEnd`, `Pan.ts:307-314`), `Pan` never checks the elapsed time between the last move timestamp (`t`) and the touch-end timestamp (`changedTouches[0].timestamp` or `Date.now()`). As a result:

1. A user drags a swipeable or draggable view quickly (`vx ≈ 1.25 px/ms`).
2. The user stops moving and holds their finger still for 500 ms (no further move events).
3. The user lifts their finger (`topTouchEnd`).
4. `onEnd` still receives the stale `vx = 1.25 px/ms` from 500 ms earlier instead of `0`, causing flick-velocity snap logic and spring handoffs (`Animation.spring({ velocity })`) to treat a deliberate stationary hold-and-release as a fast flick.

## Reproduce

```bash
pnpm vitest run 05-pan-stale-velocity-on-end-after-pause/repro.test.ts
```

> The baseline `it(...)` verifies that an immediate lift after a fast drag reports positive flick velocity (`vx > 0.5`). The buggy expectation is marked with `it.fails(...)`, so Vitest exits `0` while confirming `vx` remains `1.25` even after a 500 ms stationary pause before `topTouchEnd`.

## Expected vs Actual

- **Expected:** After dragging and holding still for 500 ms before lifting, `panEnd` reports near-zero velocity (`Math.abs(vx) < 0.05`).
- **Actual:** `panEnd` reports the stale `vx = 1.25` from the last `topTouchMove` 500 ms earlier.

## Environment

- **OS:** macOS (Apple Silicon) · Node `v26.13.1`
- **`@effect/ui` & `@effect/ui-native`:** `Effect-TS/ui` `main` (`77391ee50ae3d3175d670facbf675e9a819ba6a6`)
- **`effect`:** `4.1.7`
- **`react-native`:** `0.88.1`
- **`vitest` / `vite` / `typescript`:** `5.1.2` / `8.4.0` / `5.9.3`
