# 09 · `internal/focus.ts` `trackKeyboard` Ignores `keyboardWillChangeFrame` / `keyboardDidChangeFrame`

**Owner:** `@effect/ui-native` (`packages/ui-native/src/internal/focus.ts:36-48`)

## Summary

`packages/ui-native/src/kit/Keyboard.ts:88-116` explicitly handles iOS interactive keyboard dismissal and off-screen keyboard moves by subscribing to `keyboardWillChangeFrame` and `keyboardDidChangeFrame` and checking `offScreen(d, frame)`:

```ts
// iOS reports a keyboard dismissed interactively, or moved off the screen,
// as a frame change rather than a hide.
const offScreen = (d: Native.Device, frame: any) => {
  const screen = dimensions(d).get().screen.height
  return frame == null || frame.height <= 0 ||
    (screen > 0 && frame.screenY >= screen)
}
```

However, `packages/ui-native/src/internal/focus.ts:36-48` (`trackKeyboard`) only subscribes to `["keyboardWillShow", "keyboardDidShow", "keyboardWillHide", "keyboardDidHide"]`.

When iOS dismisses or moves the keyboard off-screen via `keyboardWillChangeFrame` / `keyboardDidChangeFrame` without firing `keyboardDidHide` (e.g., interactive drag-to-dismiss in a `ScrollView`), `focus.keyboard` stays stuck at the last non-zero keyboard height. Because `packages/ui-native/src/internal/touch.ts:223-244` (`persist()`) checks `keyboardUp()` (`focus.keyboard !== undefined`), subsequent taps on buttons inside a `ScrollView` with default `keyboardShouldPersistTaps: "never"` continue to be swallowed even though the keyboard is already gone.

## Reproduce

```bash
pnpm vitest run 09-focus-keyboard-misses-frame-change-dismiss/repro.test.ts
```

> The baseline `it(...)` verifies that `keyboardDidHide` clears `focus.keyboard` and allows tapping a button inside a `ScrollView`. The buggy expectation is marked with `it.fails(...)`, so Vitest exits `0` while confirming that dismissing the keyboard off-screen via `keyboardDidChangeFrame` leaves `focus.keyboard` stuck and swallows the button press (`0` presses).

## Expected vs Actual

- **Expected:** When `keyboardDidChangeFrame` reports an off-screen/zero-height keyboard frame (`screenY >= screenHeight` or `height <= 0`), `focus.keyboard` is cleared to `undefined`, and tapping a button inside the `ScrollView` fires `press` (`1` press).
- **Actual:** `focus.keyboard` remains `336`, and `internal/touch.ts` swallows the tap (`0` presses).

## Environment

- **OS:** macOS (Apple Silicon) · Node `v26.13.1`
- **`@effect/ui` & `@effect/ui-native`:** `Effect-TS/ui` `main` (`77391ee50ae3d3175d670facbf675e9a819ba6a6`)
- **`effect`:** `4.1.7`
- **`react-native`:** `0.88.1`
- **`vitest` / `vite` / `typescript`:** `5.1.2` / `8.4.0` / `5.9.3`
