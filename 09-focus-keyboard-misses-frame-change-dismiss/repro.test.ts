import type * as Native from "@effect/ui-native/Native"
import * as NativeHost from "@effect/ui-native/NativeHost"
import { describe, expect, it } from "vitest"

const makeHarness = () => {
  let dispatchNativeEvent:
    | ((handle: unknown, type: string, payload: unknown) => void)
    | undefined

  const handles = new Map<number, unknown>()
  const listeners = new Map<string, Set<(payload: unknown) => void>>()

  const ui: NativeHost.UIManager = {
    createNode: (tag, viewName, _rootTag, props, handle) => {
      handles.set(tag, handle)
      return { tag, viewName, props, handle }
    },
    cloneNodeWithNewProps: (node, props) => ({ ...(node as object), props }),
    cloneNodeWithNewChildren: (node) => ({ ...(node as object) }),
    cloneNodeWithNewChildrenAndProps: (node, props) => ({
      ...(node as object),
      props
    }),
    appendChild: () => {},
    createChildSet: () => [],
    appendChildToSet: () => {},
    completeRoot: () => {},
    registerEventHandler: (cb) => {
      dispatchNativeEvent = cb
    },
    dispatchCommand: () => {},
    // Return a rect covering the tap point (50, 50) so press hit-testing succeeds.
    getBoundingClientRect: () => [0, 0, 200, 100],
    sendAccessibilityEvent: () => {},
    setIsJSResponder: () => {},
    configureNextLayoutAnimation: () => {}
  }

  const device: Native.Device = {
    os: "ios",
    on: (name, callback) => {
      let set = listeners.get(name)
      if (set === undefined) listeners.set(name, (set = new Set()))
      set.add(callback)
      return () => {
        set.delete(callback)
      }
    },
    module: (name) => {
      if (name === "DeviceInfo") {
        return {
          getConstants: () => ({
            Dimensions: {
              window: { width: 393, height: 852, scale: 3, fontScale: 1 },
              screen: { width: 393, height: 852, scale: 3, fontScale: 1 }
            }
          })
        }
      }
      return undefined
    },
    blur: () => {},
    color: () => 0xff000000
  }

  const { host, root } = NativeHost.make({ ui, rootTag: 1, device })

  const scroll = host.createElement("scroll")
  const input = host.createElement("input")
  const button = host.createElement("view")

  const presses: Array<unknown> = []
  host.setEvents(
    button,
    { press: () => undefined },
    (event, _handler, payload) => {
      if (event === "press") presses.push(payload)
      return true
    },
    {}
  )

  host.insertBefore(scroll, input, undefined)
  host.insertBefore(scroll, button, undefined)
  host.insertBefore(root, scroll, undefined)
  host.commit?.()

  const emitKeyboard = (event: string, payload: unknown) => {
    for (const cb of listeners.get(event) ?? []) cb(payload)
  }

  const focusInput = () => {
    dispatchNativeEvent?.(handles.get(input.tag), "topFocus", {})
  }

  const tapButton = () => {
    const handle = handles.get(button.tag)
    const point = { pageX: 50, pageY: 50, timestamp: 1000 }
    dispatchNativeEvent?.(handle, "topTouchStart", {
      touches: [point],
      changedTouches: [point]
    })
    dispatchNativeEvent?.(handle, "topTouchEnd", {
      touches: [],
      changedTouches: [{ ...point, timestamp: 1030 }]
    })
  }

  return { emitKeyboard, focusInput, tapButton, presses }
}

describe("09: internal/focus trackKeyboard misses keyboardWillChangeFrame / keyboardDidChangeFrame dismissal", () => {
  it("baseline: tapping a button inside ScrollView succeeds after keyboardDidHide clears focus.keyboard", () => {
    const { emitKeyboard, focusInput, tapButton, presses } = makeHarness()

    focusInput()
    emitKeyboard("keyboardDidShow", {
      endCoordinates: { screenX: 0, screenY: 516, width: 393, height: 336 }
    })
    emitKeyboard("keyboardDidHide", {
      endCoordinates: { screenX: 0, screenY: 852, width: 393, height: 0 }
    })

    tapButton()
    expect(presses).toHaveLength(1)
  })

  it.fails("should also clear focus.keyboard when iOS dismisses the keyboard via keyboardDidChangeFrame off-screen", () => {
    const { emitKeyboard, focusInput, tapButton, presses } = makeHarness()

    focusInput()
    emitKeyboard("keyboardDidShow", {
      endCoordinates: { screenX: 0, screenY: 516, width: 393, height: 336 }
    })
    // Mirrors iOS interactive dismissal / off-screen frame move that
    // `kit/Keyboard.ts:88-115` explicitly handles via `offScreen(d, frame)`.
    emitKeyboard("keyboardDidChangeFrame", {
      endCoordinates: { screenX: 0, screenY: 852, width: 393, height: 0 }
    })

    // `internal/focus.ts:36-48` never subscribes to `keyboardWillChangeFrame`
    // or `keyboardDidChangeFrame`, so `focus.keyboard` stays stuck at `336`
    // and `internal/touch.ts:223-244` swallows the tap on `button` inside the
    // ScrollView.
    tapButton()
    expect(presses).toHaveLength(1)
  })
})
