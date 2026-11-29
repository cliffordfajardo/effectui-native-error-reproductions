# 12 · `Animation.set` Value Is Overwritten on Unchanged Re-Renders Without Native Driver

**Owner:** `@effect/ui-native` (`packages/ui-native/src/kit/Animation.ts:625-662`, `951-971`)

## Summary

`Animation.set`'s documented contract states:

> *"The element's targets stay as its last render set them. A render that changes a target animates from what `set` shows, and one that doesn't leaves it there. With `transition`, the values animate to `style` and become the targets, and `animationEnd` fires when they arrive."*

With a native animation driver (`NativeAnimatedTurboModule` / `NativeAnimatedModule`), `update()` (`Animation.ts:1411`) honors this via `if (target === undefined || target.to === value) return`, leaving the imperatively set value in place across re-renders whose rendered target did not change.

Without a native driver (the `plain` fallback path used in tests and hosts without `NativeAnimatedModule`), `setSpec()` (`Animation.ts:953-968`) unconditionally calls `host.set(n, key, shown)` on every render even when `shown` matches `last[key]`, wiping out whatever `Animation.set(...)` placed on the node:

```ts
for (const key in spec) {
  const layer = spec[key]!
  const shown = resolve(layer.value, true)
  const was = last?.[key]?.value ?? layer.from ?? layer.value
  if (JSON.stringify(shown) !== JSON.stringify(resolve(was, true))) {
    moved = true
  }
  host.set(n, key, shown) // overwrites Animation.set even when unchanged
}
```

## Reproduce

```bash
pnpm vitest run 12-animation-set-overwritten-on-unchanged-render-without-driver/repro.test.ts
```

> The baseline `it(...)` verifies that with a native driver, calling `Animation.set(name, { opacity: 0.25 })` and re-rendering with the same target (`{ opacity: 1 }`) leaves the node at `0.25`. The buggy expectation is marked with `it.fails(...)`, so Vitest exits `0` while confirming that the no-driver (`plain`) fallback overwrites `box.props.opacity` back to `1`.

## Expected vs Actual

- **Expected:** In the no-driver fallback path, re-rendering with the same target (`{ opacity: 1 }`) after `Animation.set(name, { opacity: 0.25 })` leaves `box.props.opacity` at `0.25`, matching the native-driver behavior and JSDoc contract.
- **Actual:** `setSpec()` unconditionally resets `box.props.opacity` to `1`.

## Environment

- **OS:** macOS (Apple Silicon) · Node `v26.13.1`
- **`@effect/ui` & `@effect/ui-native`:** `Effect-TS/ui` `main` (`77391ee50ae3d3175d670facbf675e9a819ba6a6`)
- **`effect`:** `4.1.7`
- **`react-native`:** `0.88.1`
- **`vitest` / `vite` / `typescript`:** `5.1.2` / `8.4.0` / `5.9.3`
