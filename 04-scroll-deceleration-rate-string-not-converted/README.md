# 04 · `Scroll` ViewKind Forwards String `decelerationRate` (`"fast"` / `"normal"`) Unconverted to Fabric

**Owner:** `@effect/ui-native` (`packages/ui-native/src/internal/kinds.ts:68-91`)

## Summary

React Native's `ScrollView` accepts `decelerationRate: "fast" | "normal" | number` and converts the string presets to platform-specific floats before passing them to native `RCTScrollView` (`0.99` / `0.998` on iOS, `0.9` / `0.985` on Android via React Native's `processDecelerationRate`).

In `@effect/ui-native`, the `scroll` `ViewKind` (`packages/ui-native/src/internal/kinds.ts:68-91`) defines setters for `horizontal`, `contentContainerStyle`, and `scrollEnabled`, but has no setter for `decelerationRate`. Passing `.prop("decelerationRate", "fast")` forwards the raw string `"fast"` straight into Fabric `RCTScrollView`'s `createNode` / `cloneNodeWithNewProps` props instead of converting it to a float.

In addition, `ScrollElement` (`packages/ui-native/src/Native.ts:1560-1624`) does not yet expose typed helpers or a `ScrollProps` interface for common Fabric scroll props (`snapToInterval`, `snapToOffsets`, `decelerationRate`, `showsVerticalScrollIndicator`, `bounces`).

## Reproduce

```bash
pnpm vitest run 04-scroll-deceleration-rate-string-not-converted/repro.test.ts
```

> The baseline `it(...)` verifies that passing a numeric `decelerationRate` (`0.99`) reaches `RCTScrollView` as a number. The buggy expectation is marked with `it.fails(...)`, so Vitest exits `0` while confirming `"fast"` is forwarded unconverted as a string.

## Expected vs Actual

- **Expected:** Setting `decelerationRate: "fast"` on a `scroll` element converts the preset to the platform float (`0.99` on iOS, `0.9` on Android) before committing props to `RCTScrollView`.
- **Actual:** `RCTScrollView` receives the raw string `"fast"`.

## Environment

- **OS:** macOS (Apple Silicon) · Node `v26.13.1`
- **`@effect/ui` & `@effect/ui-native`:** `Effect-TS/ui` `main` (`77391ee50ae3d3175d670facbf675e9a819ba6a6`)
- **`effect`:** `4.1.7`
- **`react-native`:** `0.88.1`
- **`vitest` / `vite` / `typescript`:** `5.1.2` / `8.4.0` / `5.9.3`
