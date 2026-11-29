# 03 · `NativeHost` Color Cache Misses on Every Lookup When `device.color` Returns `undefined`

**Owner:** `@effect/ui-native` (`packages/ui-native/src/NativeHost.ts:205-214`)  
**Issue:** [Effect-TS/effect#11081](https://github.com/Effect-TS/effect/issues/11081)

## Summary

`NativeHost.make` caches string color conversions in `const colors = new Map<string, unknown>()` (`NativeHost.ts:205-214`), but detects cache misses with `if (out === undefined)` instead of `!colors.has(value)`:

```ts
let out = colors.get(value)
if (out === undefined) {
  if (colors.size > 255) colors.clear()
  colors.set(value, out = processColor(value))
}
```

1. When `device.color(value)` returns `undefined` (for example, an unparsed CSS color string), `colors.set(value, undefined)` stores the key, yet every subsequent lookup still evaluates `out === undefined` as `true`.
2. Every node using that color string re-invokes `device.color(value)` instead of hitting the cache, and repeated misses can unnecessarily trigger `colors.clear()` once the map grows past 255 entries.

## Reproduce

```bash
pnpm vitest run 03-nativehost-color-cache-misses-on-undefined/repro.test.ts
```

> The baseline `it(...)` verifies that a resolved hex string (`"#3b82f6"`) calls `device.color` once across 3 nodes. The buggy expectation is marked with `it.fails(...)`, so Vitest exits `0` while confirming `device.color` is called 3 times for an `undefined`-returning string.

## Expected vs Actual

- **Expected:** Applying the same color string across 3 nodes calls `device.color` once (the cached `undefined` result is reused via `colors.has(value)`).
- **Actual:** `device.color` is called 3 times — once per node — because `colors.get(value) === undefined` cannot distinguish a cache miss from a cached `undefined` value.

## Environment

- **OS:** macOS (Apple Silicon) · Node `v26.13.1`
- **`@effect/ui` & `@effect/ui-native`:** `Effect-TS/ui` `main` (`77391ee50ae3d3175d670facbf675e9a819ba6a6`)
- **`effect`:** `4.1.7`
- **`react-native`:** `0.88.1`
- **`vitest` / `vite` / `typescript`:** `5.1.2` / `8.4.0` / `5.9.3`
