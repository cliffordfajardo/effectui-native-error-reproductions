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
| 08 | [`08-pan-inside-pressable-never-activates-on-move`](./08-pan-inside-pressable-never-activates-on-move) | `kit/Pan` sets `from = press ?? n` on touch-down, so a child `Pan` with `threshold > 0` or `axis` inside a pressable ancestor is skipped on move and never activates | [Effect-TS/effect#11094](https://github.com/Effect-TS/effect/issues/11094) |
| 09 | [`09-focus-keyboard-misses-frame-change-dismiss`](./09-focus-keyboard-misses-frame-change-dismiss) | `internal/focus.ts` `trackKeyboard` ignores `keyboardWillChangeFrame` / `keyboardDidChangeFrame`, leaving `focus.keyboard` stuck after interactive iOS dismissal | [Effect-TS/effect#11095](https://github.com/Effect-TS/effect/issues/11095) |
| 10 | [`10-controlled-input-restore-misses-commit`](./10-controlled-input-restore-misses-commit) | Controlled `input` rejected-edit restore calls `setProp(handle, "value", handle.value)` inside `setTimeout` without calling `host.commit()`, leaving Fabric shadow props uncommitted | [Effect-TS/effect#11096](https://github.com/Effect-TS/effect/issues/11096) |
| 11 | [`11-virtuallist-part-leaks-any-requirements`](./11-virtuallist-part-leaks-any-requirements) | `kit/VirtualList` `list` part is inferred as `View.Part<"scroll", [], any>`, widening `VirtualList` and every enclosing component's `R` to `any` | [Effect-TS/effect#11097](https://github.com/Effect-TS/effect/issues/11097) |
| 12 | [`12-animation-set-overwritten-on-unchanged-render-without-driver`](./12-animation-set-overwritten-on-unchanged-render-without-driver) | `Animation.set` imperative values are overwritten on unchanged re-renders in the no-driver (`plain`) fallback path, diverging from the native-driver contract | [Effect-TS/effect#11098](https://github.com/Effect-TS/effect/issues/11098) |
| 13 | [`13-accessibilityinfo-onchange-leaks-listener-on-sync-read`](./13-accessibilityinfo-onchange-leaks-listener-on-sync-read) | `AccessibilityInfo.onChange` calls `read()` directly inside `Subscription.direct` attach, leaking the native listener when unsubscribed synchronously on the initial value | [Effect-TS/effect#11099](https://github.com/Effect-TS/effect/issues/11099) |
| 14 | [`14-refreshcontrol-android-leaks-absolute-position-default`](./14-refreshcontrol-android-leaks-absolute-position-default) | `RefreshControl` registers `defaults: { position: "absolute" }` unconditionally, leaking `position: "absolute"` onto Android's `AndroidSwipeRefreshLayout` when `scroll`'s `position` prop is cleared | [Effect-TS/effect#11100](https://github.com/Effect-TS/effect/issues/11100) |
| 15 | [`15-animation-interpolate-duplicate-knots-yields-nan`](./15-animation-interpolate-duplicate-knots-yields-nan) | `Animation.interpolate` `evaluate()` divides by `at[k] - at[k - 1]` without guarding duplicate consecutive knots, committing `NaN` to Fabric | [Effect-TS/effect#11101](https://github.com/Effect-TS/effect/issues/11101) |
