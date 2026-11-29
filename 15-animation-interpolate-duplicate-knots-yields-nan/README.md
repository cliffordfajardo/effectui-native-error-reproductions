# 15 · `Animation.interpolate` With Duplicate `inputRange` Knots Evaluates to `NaN`

**Owner:** `@effect/ui-native` (`packages/ui-native/src/kit/Animation.ts:1251-1264`)

## Summary

`Animation.ts`'s `evaluate()` helper computes the initial style values committed to Fabric on **both** the native-driver path (`show()` -> `resolve(..., true)` at line 1009) and the no-driver fallback path (`setSpec()` -> `resolve(..., true)` at line 960).

For `"Interpolate"` expressions, `evaluate()` divides by `at[k] - at[k - 1]` without guarding against duplicate consecutive knots (`at[k] === at[k - 1]`):

```ts
case "Interpolate": {
  const x = evaluate(v.input)
  const at = v.inputRange
  const to = v.outputRange
  const last = at.length - 1
  if (v.extrapolate === "identity" && (x < at[0]! || x > at[last]!)) {
    return x
  }
  let k = 1
  while (k < last && x > at[k]!) k++
  let t = (x - at[k - 1]!) / (at[k]! - at[k - 1]!)
  if (v.extrapolate === "clamp") t = Math.min(Math.max(t, 0), 1)
  return to[k - 1]! + t * (to[k]! - to[k - 1]!)
}
```

Duplicate consecutive knots in `inputRange` (e.g., `[0, 0, 100]` -> `[0, 0.5, 1]`) are a standard, valid way to express piecewise step discontinuities in React Native's `Animated.Interpolation` (where native guards `inMin === inMax` by returning `x <= inMin ? outMin : outMax`). In `evaluate()`, `x = 0` hits `(0 - 0) / (0 - 0)` and commits **`NaN`** (e.g., `opacity: NaN` or `translateY: NaN`) to Fabric.

## Reproduce

```bash
pnpm vitest run 15-animation-interpolate-duplicate-knots-yields-nan/repro.test.ts
```

> The baseline `it(...)` verifies that a strictly increasing `inputRange` (`[0, 50, 100]`) evaluates to `0` at scroll offset `0`. The buggy expectation is marked with `it.fails(...)`, so Vitest exits `0` while confirming that `[0, 0, 100]` commits `opacity: NaN`.

## Expected vs Actual

- **Expected:** When `at[k] === at[k - 1]`, `evaluate()` guards against division by zero and returns `x <= at[k - 1]! ? to[k - 1]! : to[k]!` (matching React Native's `Animated.Interpolation`), committing `opacity: 0`.
- **Actual:** `evaluate()` computes `0 / 0 = NaN` and commits `opacity: NaN` to Fabric.

## Environment

- **OS:** macOS (Apple Silicon) · Node `v26.13.1`
- **`@effect/ui` & `@effect/ui-native`:** `Effect-TS/ui` `main` (`77391ee50ae3d3175d670facbf675e9a819ba6a6`)
- **`effect`:** `4.1.7`
- **`react-native`:** `0.88.1`
- **`vitest` / `vite` / `typescript`:** `5.1.2` / `8.4.0` / `5.9.3`
