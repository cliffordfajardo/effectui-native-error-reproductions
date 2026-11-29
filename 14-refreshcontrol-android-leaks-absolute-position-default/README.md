# 14 · `RefreshControl` on Android Leaks iOS `position: "absolute"` Default onto `AndroidSwipeRefreshLayout`

**Owner:** `@effect/ui-native` (`packages/ui-native/src/kit/RefreshControl.ts:120-123`, `packages/ui-native/src/NativeHost.ts:221-229`)

## Summary

`kit/RefreshControl.ts:120-123` registers `defaults: { position: "absolute" }` unconditionally, even though the comment notes this default is for iOS's hidden sibling `PullToRefreshView`:

```ts
// On iOS the hidden view sits before the content view, out of its layout,
// so native finds the scroll view when it's mounted.
defaults: { position: "absolute" },
attach: (host) => host.os === "android" ? wrap : undefined,
```

On Android, `RefreshControl` renders as `AndroidSwipeRefreshLayout` **wrapping** the `scroll` view (`attach` returns `wrap`), and `NativeHost.setNative` redirects any `scroll` prop matching `wrap.outer` (which includes `position`) onto the `RefreshControl` wrapper (`NativeHost.ts:224-227`):

```ts
const outer = n.outer
if (outer !== undefined && wrapOf(outer).outer.test(name)) n = outer
if (value === undefined) value = defaultsOf(n)?.[name]
```

When a `scroll` with `RefreshControl` on Android sets `position` (e.g. `"relative"`) and later clears it (`undefined`), `setNative` redirects to `scroll.outer` (`RefreshControl`) and falls back to `defaultsOf(refreshControl).position` — unexpectedly setting **`position: "absolute"`** on `AndroidSwipeRefreshLayout` and pulling the entire scroll container out of normal flex layout.

## Reproduce

```bash
pnpm vitest run 14-refreshcontrol-android-leaks-absolute-position-default/repro.test.ts
```

> The baseline `it(...)` verifies that on initial mount, `AndroidSwipeRefreshLayout` has `position: undefined`. The buggy expectation is marked with `it.fails(...)`, so Vitest exits `0` while confirming that setting `position: "relative"` on the `scroll` and then clearing it (`undefined`) assigns `position: "absolute"` to `AndroidSwipeRefreshLayout`.

## Expected vs Actual

- **Expected:** `defaults` is scoped to iOS (`defaults: (host) => host.os === "ios" ? { position: "absolute" } : undefined`), so clearing `position` on the wrapped `scroll` leaves `AndroidSwipeRefreshLayout` without `position: "absolute"`.
- **Actual:** `AndroidSwipeRefreshLayout` receives `position: "absolute"` when `scroll`'s `position` prop is cleared.

## Environment

- **OS:** macOS (Apple Silicon) · Node `v26.13.1`
- **`@effect/ui` & `@effect/ui-native`:** `Effect-TS/ui` `main` (`77391ee50ae3d3175d670facbf675e9a819ba6a6`)
- **`effect`:** `4.1.7`
- **`react-native`:** `0.88.1`
- **`vitest` / `vite` / `typescript`:** `5.1.2` / `8.4.0` / `5.9.3`
