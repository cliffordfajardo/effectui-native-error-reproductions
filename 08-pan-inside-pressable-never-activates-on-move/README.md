# 08 · `Pan` Nested Inside a Pressable Ancestor Never Activates on Move

**Owner:** `@effect/ui-native` (`packages/ui-native/src/kit/Pan.ts:296-300`)

## Summary

In `packages/ui-native/src/kit/Pan.ts:296-300`:

```ts
if (phase === 0) {
  const press = pressed(n)
  from = press ?? n
  ask(n, press, payload)
} else if (owner === undefined) ask(from, undefined, payload)
```

When a view with a `Pan` recognizer (configured with `threshold > 0` or `axis: "x" | "y"`) is rendered as a descendant of any view with a `press` handler (e.g., a draggable thumb inside a tap-to-seek track, or a swipe handle inside a pressable row):

1. On `phase === 0` (`topTouchStart`), `pressed(n)` returns the ancestor pressable node `press`, so `from` is assigned `press` instead of the actual touch target `n`.
2. `ask(n, press, payload)` checks `n`, but because `dx = 0, dy = 0` has not yet crossed `threshold` / `axis`, `ready()` returns `false` and `owner` remains `undefined`.
3. On subsequent `phase === 1` (`topTouchMove`) events, `Pan` calls `ask(from, undefined, payload)`, which walks **upward** starting from `press` (`press` -> `press.parent` -> ...) and **never visits the descendant `n` again**.
4. As a result, the nested `Pan` never activates and emits zero `pan` or `panEnd` events.

## Reproduce

```bash
pnpm vitest run 08-pan-inside-pressable-never-activates-on-move/repro.test.ts
```

> The baseline `it(...)` verifies that the exact same `Pan` node activates when its parent is not pressable. The buggy expectation is marked with `it.fails(...)`, so Vitest exits `0` while confirming `Pan` emits `0` events once the parent has a `press` handler.

## Expected vs Actual

- **Expected:** Dragging 24 px horizontally on the child `Pan` activates it and emits `pan` + `panEnd` (`dx = 24`) even when an ancestor has a `press` handler.
- **Actual:** `panMoves` and `panEnds` are both empty (`length === 0`); `Pan` never activates.

## Environment

- **OS:** macOS (Apple Silicon) · Node `v26.13.1`
- **`@effect/ui` & `@effect/ui-native`:** `Effect-TS/ui` `main` (`77391ee50ae3d3175d670facbf675e9a819ba6a6`)
- **`effect`:** `4.1.7`
- **`react-native`:** `0.88.1`
- **`vitest` / `vite` / `typescript`:** `5.1.2` / `8.4.0` / `5.9.3`
