# 13 · `AccessibilityInfo.onChange` Leaks Native Event Listener When `read()` Answers Synchronously

**Owner:** `@effect/ui-native` (`packages/ui-native/src/kit/AccessibilityInfo.ts:138-157`)

## Summary

`AccessibilityInfo.onChange` registers its native event listener and invokes `read(d, setting, ...)` directly inside `device.subscription(..., listen)` without using `device.subscription`'s `initial` / `{ close, start }` protocol (`kit/internal/device.ts:140-148`):

```ts
export const onChange = <Msg>(
  setting: Setting,
  handler: View.Handler<Msg, boolean>
): Subscription.Subscription<Msg> =>
  device.subscription(
    `@effect/ui-native/kit/AccessibilityInfo/${setting}`,
    handler,
    (d, listener) => {
      let changed = false
      const off = listen(setting)(d, (enabled) => {
        changed = true
        listener(enabled)
      })
      read(d, setting, (enabled) => {
        if (!changed) listener(enabled)
      })
      return off
    }
  )
```

Whenever `read()` invokes its callback synchronously — which happens for **every** setting in `TestDevice` (`testing/TestDevice.ts:546, 614`) and on real iOS/Android devices for platform-unsupported settings (`"boldText"`, `"reduceTransparency"`, `"darkerSystemColors"` on Android; `"highTextContrast"`, `"accessibilityService"` on iOS via `AccessibilityInfo.ts:98`) — `listener(enabled)` dispatches the message synchronously via `Kernel.send` **before** `Subscription.direct` returns its `close` handle to `@effect/ui`'s `subscriptionRun.ts:236` (`running.attached = attached`).

If the component stops subscribing to `AccessibilityInfo.onChange` (or unmounts) in response to that initial value, `stop(running)` sees `running.attached === undefined` and skips calling `close()`. Both the JS listener on `Native.Device` and the native module's `addListener` count leak permanently.

## Reproduce

```bash
pnpm vitest run 13-accessibilityinfo-onchange-leaks-listener-on-sync-read/repro.test.ts
```

> The baseline `it(...)` verifies that when the native getter answers asynchronously (`queueMicrotask`), unsubscribing on the initial value cleanly removes the JS listener (`0` active) and calls `removeListeners(1)`. The buggy expectation is marked with `it.fails(...)`, so Vitest exits `0` while confirming that a synchronous getter leaks both the JS listener (`1` still active) and the native listener count (`removeCount: 0`).

## Expected vs Actual

- **Expected:** Returning `{ close, start }` (or deferring `read(...)` to `start`) ensures `running.attached` is assigned before `read()` can emit, so unsubscribing on the initial read removes the listener (`activeListenerCount === 0`, `removeCount === 1`).
- **Actual:** `activeListenerCount("reduceMotionChanged")` remains `1` and `removeCount` remains `0` after the subscription stops.

## Environment

- **OS:** macOS (Apple Silicon) · Node `v26.13.1`
- **`@effect/ui` & `@effect/ui-native`:** `Effect-TS/ui` `main` (`77391ee50ae3d3175d670facbf675e9a819ba6a6`)
- **`effect`:** `4.1.7`
- **`react-native`:** `0.88.1`
- **`vitest` / `vite` / `typescript`:** `5.1.2` / `8.4.0` / `5.9.3`
