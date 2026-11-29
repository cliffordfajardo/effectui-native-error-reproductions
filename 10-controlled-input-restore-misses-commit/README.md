# 10 · Controlled `input` Rejected-Edit Restore Never Calls `host.commit()`

**Owner:** `@effect/ui-native` (`packages/ui-native/src/NativeHost.ts:544-550`, `packages/ui-native/src/internal/kinds.ts:122-129`)

## Summary

When a controlled `input` emits `topChange` and the application rejects the edit (e.g., stripping non-numeric characters in a verification-code or numeric input so the controlled `value` stays unchanged and no re-render occurs), `packages/ui-native/src/NativeHost.ts:545-550` schedules a restore:

```ts
// After the microtask render, restore rejected controlled edits if still mounted.
if (handle.value !== undefined) {
  setTimeout(() => {
    if (mounted(handle)) setProp(handle, "value", handle.value)
  }, 0)
}
```

`setProp(handle, "value", handle.value)` invokes `setText` (`packages/ui-native/src/internal/kinds.ts:122-129`):

```ts
const setText = (n: NativeNode, value: unknown, host: ViewHost) => {
  if (value === undefined || n.props.text === value) return
  host.set(n, "text", value)
  // Native needs the latest event count to accept the update.
  host.set(n, "mostRecentEventCount", n.eventCount)
  // Fabric emits no diff when resetting to the last committed text, so send a command too.
  host.command(n, "setTextAndSelection", [n.eventCount, value, -1, -1])
}
```

`host.set(...)` queues `text` and `mostRecentEventCount` onto `n.props` and marks `n.dirty = true`, **but the `setTimeout` callback never calls `host.commit()`**. As a result, `ui.cloneNodeWithNewProps` and `ui.completeRoot` are never called after the restore, leaving Fabric's shadow tree props (`text` and `mostRecentEventCount`) uncommitted until an unrelated future render happens to flush the tree.

## Reproduce

```bash
pnpm vitest run 10-controlled-input-restore-misses-commit/repro.test.ts
```

> The baseline `it(...)` verifies that the rejected edit triggers the `setTimeout` restore and dispatches `setTextAndSelection`. The buggy expectation is marked with `it.fails(...)`, so Vitest exits `0` while confirming `ui.completeRoot` is called `0` times and the dirty `text` / `mostRecentEventCount` shadow props are never flushed.

## Expected vs Actual

- **Expected:** After restoring a rejected controlled input edit, `NativeHost` flushes the dirty shadow node (`completeRoot > 0`, cloning the input shadow node with `text: "12"` and `mostRecentEventCount: 1`).
- **Actual:** `completeRoot` is `0` and `clonedProps` is empty; only `dispatchCommand("setTextAndSelection", ...)` runs while `n.dirty` remains stranded uncommitted.

## Environment

- **OS:** macOS (Apple Silicon) · Node `v26.13.1`
- **`@effect/ui` & `@effect/ui-native`:** `Effect-TS/ui` `main` (`77391ee50ae3d3175d670facbf675e9a819ba6a6`)
- **`effect`:** `4.1.7`
- **`react-native`:** `0.88.1`
- **`vitest` / `vite` / `typescript`:** `5.1.2` / `8.4.0` / `5.9.3`
