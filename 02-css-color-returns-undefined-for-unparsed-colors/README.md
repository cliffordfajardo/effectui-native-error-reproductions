# 02 · `Css.color` Silently Returns `undefined` for Unparsed CSS Colors

**Owner:** `@effect/ui-native` (`packages/ui-native/src/kit/Css.ts:140-141,172-174` & `packages/ui-native/src/kit/internal/processColor.ts:1`)  
**Issue:** [Effect-TS/effect#11080](https://github.com/Effect-TS/effect/issues/11080)

## Summary

`Css.color` delegates directly to `react-native/Libraries/StyleSheet/processColor` (`processColor.ts:1`), which only parses legacy sRGB syntax (`#hex`, `rgb()`, `rgba()`, `hsl()`, `hsla()`, named colors):

1. Passing CSS Color Level 4 strings such as `oklch(0.6204 0.195 253.83)` or `color-mix(in oklab, #000 50%, #fff)` returns `undefined` at runtime without throwing.
2. `Css.color` is typed as `(color: Native.Color) => Native.ProcessedColor` (`Css.ts:140-141`), so TypeScript does not warn that `undefined` can be returned.
3. Downstream CSS helpers such as `Css.boxShadow("0 2px 8px oklch(0.6204 0.195 253.83)")` (`Css.ts:172-174`) silently drop the shadow rather than preserving or surfacing the invalid color.

## Reproduce

```bash
pnpm vitest run 02-css-color-returns-undefined-for-unparsed-colors/repro.test.ts
```

> The baseline `it(...)` verifies hex and `rgba()` strings return numeric processed colors. The buggy assertions are marked with `it.fails(...)`, so Vitest exits `0` while confirming both behaviors reproduce.

## Expected vs Actual

- **Expected:** Either `Css.color` / `Css.boxShadow` parse modern CSS colors into valid `Native.ProcessedColor` values, or the return type and error contract explicitly reflect parse failure instead of silently returning `undefined` typed as `Native.ProcessedColor` and dropping shadows.
- **Actual:** `Css.color("oklch(0.6204 0.195 253.83)")` and `Css.color("color-mix(in oklab, #000 50%, #fff)")` both evaluate to `undefined` at runtime while typed as `Native.ProcessedColor`, and `Css.boxShadow("0 2px 8px oklch(0.6204 0.195 253.83)")` returns an empty array `[]`.

## Environment

- **OS:** macOS (Apple Silicon) · Node `v26.13.1`
- **`@effect/ui` & `@effect/ui-native`:** `Effect-TS/ui` `main` (`77391ee50ae3d3175d670facbf675e9a819ba6a6`)
- **`effect`:** `4.1.7`
- **`react-native`:** `0.88.1`
- **`vitest` / `vite` / `typescript`:** `5.1.2` / `8.4.0` / `5.9.3`
