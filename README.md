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
| 01 | [`01-locator-testid-misses-native-props-testid`](./01-locator-testid-misses-native-props-testid/repro.test.ts) | `Locator.testId` only checks HTML `attrs["data-testid"]` and cannot locate React Native `.prop("testID", ...)` | [Effect-TS/effect#11079](https://github.com/Effect-TS/effect/issues/11079) |
| 02 | [`02-css-color-returns-undefined-for-unparsed-colors`](./02-css-color-returns-undefined-for-unparsed-colors/repro.test.ts) | `Css.color` silently returns `undefined` at runtime for unparsed CSS colors (e.g. `oklch()` / `color-mix()`), violating its `Native.ProcessedColor` return type | [Effect-TS/effect#11080](https://github.com/Effect-TS/effect/issues/11080) |
| 03 | [`03-nativehost-color-cache-misses-on-undefined`](./03-nativehost-color-cache-misses-on-undefined/repro.test.ts) | `NativeHost` color cache checks `out === undefined` instead of `!colors.has(value)`, missing the cache on every lookup when `device.color` returns `undefined` | [Effect-TS/effect#11081](https://github.com/Effect-TS/effect/issues/11081) |
