# 06 · `Native.Host` Is in `Command.FrameworkServices` but Missing from `@effect/ui-native/testing`

**Owner:** `@effect/ui-native` (`packages/ui-native/src/Native.ts:1152-1177, 1239-1243`, `packages/ui-native/src/testing/index.ts`)

## Summary

`Native.Host` (`Native.ts:1152-1177`) is registered in `Command.FrameworkServices` via module augmentation (`Native.ts:1239-1243`):

```ts
declare module "@effect/ui/Command" {
  interface FrameworkServices {
    readonly NativeHost: Native.Host
  }
}
```

Because `Native.Host` is declared as a framework service, TypeScript allows any `Command.make` handler (including `@effect/ui-native/kit`'s own `VirtualList`, as well as custom components calling `host.measure(node)` or `host.scrollTo(...)`) to `yield* Native.Host` without adding `Native.Host` to the component's `R` type parameter.

However, `@effect/ui-native/testing` only exports `TestDevice` — it provides no `Native.Host` test layer (and `TestHost.layer()` does not provide `Native.Host`). Consequently, running a component with `Play.make` under the documented test environment (`Layer.merge(TestHost.layer(), TestDevice.layer("ios"))`) compiles cleanly with `R = never` and then fails at runtime with `Service not found: @effect/ui-native/Native/Host` as soon as the command runs.

## Reproduce

```bash
pnpm vitest run 06-native-host-missing-in-testing-layer/repro.test.ts
```

> The baseline `it(...)` verifies that supplying a manual `Layer.succeed(Native.Host, ...)` works. The buggy expectation is marked with `it.fails(...)`, so Vitest exits `0` while confirming that the standard `Layer.merge(TestHost.layer(), TestDevice.layer("ios"))` test layer crashes at runtime when a `Command.make` yields `Native.Host`.

## Expected vs Actual

- **Expected:** `TestDevice.layer(...)` (or a dedicated `@effect/ui-native/testing` layer) provides a working test `Native.Host` implementation so components using `Native.Host` commands (`measure`, `scrollTo`, `focus`, `blur`) can be tested with `Play.make` without crashing on a missing service.
- **Actual:** `Play.make` compiles with `R = never` (because `Native.Host` is in `Command.FrameworkServices`), then dies at runtime with `Service not found: @effect/ui-native/Native/Host`.

## Environment

- **OS:** macOS (Apple Silicon) · Node `v26.13.1`
- **`@effect/ui` & `@effect/ui-native`:** `Effect-TS/ui` `main` (`77391ee50ae3d3175d670facbf675e9a819ba6a6`)
- **`effect`:** `4.1.7`
- **`react-native`:** `0.88.1`
- **`vitest` / `vite` / `typescript`:** `5.1.2` / `8.4.0` / `5.9.3`
