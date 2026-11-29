# 07 — `Native.Host.measure(node)` hardcodes `includeTransform = false`, ignoring scroll offsets and transforms

## Summary

`NativeHost.make` implements `operations.measure(n)` (`packages/ui-native/src/NativeHost.ts:483-488`) by calling `rectOf(n, false)`, which calls Fabric's `ui.getBoundingClientRect(n.shadow, false)` with `includeTransform = false`.

In React Native Fabric's C++ implementation (`ReactCommon/react/renderer/core/LayoutableShadowNode.cpp:176-182`), `policy.includeTransform` gates **both** CSS transforms **and** `ScrollViewShadowNode::getContentOriginOffset(true)` (the ancestor scroll offset):

```cpp
if (i != 0 && policy.includeTransform) {
  resultFrame.origin += currentShadowNode->getContentOriginOffset(true);
}
```

As a result, `host.measure(node)` returns stale **un-scrolled** and **un-transformed** layout coordinates whenever the measured node is inside a scrolled `ScrollView` or has a `transform` on itself or an ancestor — contradicting `Native.Rect`'s JSDoc (`"A host node's position and size on screen, in points"`) and breaking anchored overlays (popovers, tooltips, dropdown menus) measured inside scrollable screens.

Notice that `internal/touch.ts:124-130` already defaults `rectOf(n, transform = true)` to `true` and uses `rectOf(target)` (`true`) for press hit-testing, while `NativeHost.ts:484` explicitly overrides it to `false`.

## Expected Behavior

`operations.measure(node)` should call `rectOf(n)` (`ui.getBoundingClientRect(n.shadow, true)`) by default — or accept an optional `{ includeTransform?: boolean }` option defaulting to `true` — so `measure(node)` returns the node's actual on-screen coordinates accounting for scroll offsets and transforms.

## Actual Behavior

`NativeHost.ts:484` hardcodes `rectOf(n, false)`, so `ui.getBoundingClientRect` is always invoked with `includeTransform = false`. Anchoring a popover to a trigger inside a scrolled container positions the overlay at the trigger's pre-scroll `y` coordinate instead of its visible on-screen `y`.

## Run

```bash
pnpm vitest run 07-native-host-measure-excludes-transforms
```
