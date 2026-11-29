# `@effect/ui-native` Error Reproductions

Minimal, standalone Vitest reproductions for bugs encountered while porting custom native components to `@effect/ui-native` and `@effect/ui/testing`.

## Environment

- `effect`: `4.1.x`
- `@effect/ui`: `Effect-TS/ui` `main` at `77391ee50ae3d3175d670facbf675e9a819ba6a6`
- `@effect/ui-native`: `Effect-TS/ui` `main` at `77391ee50ae3d3175d670facbf675e9a819ba6a6`
- `react-native`: `0.88.1`
- `vitest`: `5.1.x` with `@effect/ui-native/node` (`NativeVitest.plugin()`)

## Running the Reproductions

```bash
pnpm install
pnpm typecheck
pnpm test
```

Each reproduction marks the buggy expectation with Vitest's `it.fails(...)` (paired with a passing baseline `it(...)`), so `pnpm test` exits `0` while verifying that every bug reproduces against current `main`. Once fixed upstream, the `it.fails(...)` tests will fail with "Unexpected pass" and can be switched to `it(...)` as regression tests.

## Repro Index

| # | Directory | Summary | Issue |
| --- | --- | --- | --- |
| 01 | [`01-locator-testid-misses-native-props-testid`](./01-locator-testid-misses-native-props-testid) | `Locator.testId` only checks HTML `attrs["data-testid"]` and cannot locate React Native `.prop("testID", ...)` | [Effect-TS/effect#11079](https://github.com/Effect-TS/effect/issues/11079) |
| 02 | [`02-css-color-returns-undefined-for-unparsed-colors`](./02-css-color-returns-undefined-for-unparsed-colors) | `Css.color` silently returns `undefined` at runtime for unparsed CSS colors (e.g. `oklch()` / `color-mix()`), violating its `Native.ProcessedColor` return type | [Effect-TS/effect#11080](https://github.com/Effect-TS/effect/issues/11080) |
| 03 | [`03-nativehost-color-cache-misses-on-undefined`](./03-nativehost-color-cache-misses-on-undefined) | `NativeHost` color cache checks `out === undefined` instead of `!colors.has(value)`, missing the cache on every lookup when `device.color` returns `undefined` | [Effect-TS/effect#11081](https://github.com/Effect-TS/effect/issues/11081) |
| 04 | [`04-scroll-deceleration-rate-string-not-converted`](./04-scroll-deceleration-rate-string-not-converted) | `scroll` `ViewKind` forwards string `decelerationRate` (`"fast"` / `"normal"`) unconverted to Fabric `RCTScrollView` instead of platform floats (`0.99`/`0.998` iOS, `0.9`/`0.985` Android) | [Effect-TS/effect#11090](https://github.com/Effect-TS/effect/issues/11090) |
| 05 | [`05-pan-stale-velocity-on-end-after-pause`](./05-pan-stale-velocity-on-end-after-pause) | `kit/Pan` emits stale non-zero `vx`/`vy` in `onEnd` after the user drags, pauses stationary, and releases without further movement | [Effect-TS/effect#11091](https://github.com/Effect-TS/effect/issues/11091) |
| 06 | [`06-native-host-missing-in-testing-layer`](./06-native-host-missing-in-testing-layer) | `Native.Host` is declared in `Command.FrameworkServices` (`R = never`), but neither `TestHost.layer()` nor `TestDevice.layer()` provides it, causing runtime `Service not found` in tests | [Effect-TS/effect#11092](https://github.com/Effect-TS/effect/issues/11092) |
| 07 | [`07-native-host-measure-excludes-transforms`](./07-native-host-measure-excludes-transforms) | `Native.Host.measure(node)` hardcodes `rectOf(n, false)` (`includeTransform = false`), omitting Fabric `ScrollView` scroll offsets and ancestor transforms | [Effect-TS/effect#11093](https://github.com/Effect-TS/effect/issues/11093) |
