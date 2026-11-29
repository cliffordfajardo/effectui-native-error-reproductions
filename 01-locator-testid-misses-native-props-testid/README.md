# 01 · `Locator.testId` Misses React Native `.prop("testID", ...)`

**Owner:** `@effect/ui` (`packages/ui/src/testing/Locator.ts:188`)  
**Issue:** [Effect-TS/effect#11079](https://github.com/Effect-TS/effect/issues/11079)

## Summary

`Locator.testId` is implemented as `attr("data-testid", id)` (`Locator.ts:188`), so it only inspects HTML attributes (`node.attrs["data-testid"]`):

1. In `@effect/ui-native`, React Native elements set test identifiers via `.prop("testID", ...)` (stored on `node.props.testID`), not HTML `data-testid` attributes.
2. Calling `play.expect(Locator.testId("save-button")).toExist()` or `play.fire(Locator.testId("save-button"), "press")` fails to match any native node rendered with `.prop("testID", "save-button")`.

## Reproduce

```bash
pnpm vitest run 01-locator-testid-misses-native-props-testid/repro.test.ts
```

> The baseline `it(...)` verifies `node.props.testID === "save-button"` (and `attrs["data-testid"] === undefined`). The failing expectation is marked with `it.fails(...)`, so Vitest exits `0` while confirming the bug reproduces.

## Expected vs Actual

- **Expected:** `Locator.testId("save-button")` locates a native element rendered with `.prop("testID", "save-button")`, allowing `play.expect(...).toExist()` and `play.fire(..., "press")` to succeed.
- **Actual:** `Locator.testId("save-button")` matches zero nodes because `node.attrs["data-testid"]` is `undefined`, even though `node.props.testID` is `"save-button"`.

## Environment

- **OS:** macOS (Apple Silicon) · Node `v26.13.1`
- **`@effect/ui` & `@effect/ui-native`:** `Effect-TS/ui` `main` (`77391ee50ae3d3175d670facbf675e9a819ba6a6`)
- **`effect`:** `4.1.7`
- **`react-native`:** `0.88.1`
- **`vitest` / `vite` / `typescript`:** `5.1.2` / `8.4.0` / `5.9.3`
