import { Animation } from "@effect/ui-native/kit"
import * as Native from "@effect/ui-native/Native"
import * as NativeHost from "@effect/ui-native/NativeHost"
import { describe, expect, it } from "vitest"

const commitInterpolatedOpacity = (
  inputRange: ReadonlyArray<number>,
  outputRange: ReadonlyArray<number>
) => {
  const shadows = new Map<number, Record<string, unknown>>()

  const ui: NativeHost.UIManager = {
    createNode: (tag, _viewName, _rootTag, props) => {
      const copied = { ...(props as Record<string, unknown>) }
      shadows.set(tag, copied)
      return { tag, props: copied }
    },
    cloneNodeWithNewProps: (node, props) => {
      const prev = node as { tag: number; props: Record<string, unknown> }
      const copied = { ...prev.props, ...(props as Record<string, unknown>) }
      shadows.set(prev.tag, copied)
      return { tag: prev.tag, props: copied }
    },
    cloneNodeWithNewChildren: (node) => ({ ...(node as object) }),
    cloneNodeWithNewChildrenAndProps: (node, props) => {
      const prev = node as { tag: number; props: Record<string, unknown> }
      const copied = { ...prev.props, ...(props as Record<string, unknown>) }
      shadows.set(prev.tag, copied)
      return { tag: prev.tag, props: copied }
    },
    appendChild: () => {},
    createChildSet: () => [],
    appendChildToSet: () => {},
    completeRoot: () => {},
    registerEventHandler: () => {},
    dispatchCommand: () => {},
    getBoundingClientRect: () => undefined,
    sendAccessibilityEvent: () => {},
    setIsJSResponder: () => {},
    configureNextLayoutAnimation: () => {}
  }

  const device: Native.Device = {
    os: "ios",
    on: () => () => {},
    module: () => undefined,
    blur: () => {},
    color: (c) => c
  }

  const { host, root } = NativeHost.make({ ui, rootTag: 1, device })

  const el = Animation.style(
    new Native.ViewElement("view"),
    {
      opacity: Animation.interpolate(
        Animation.scroll("feed", "y"),
        inputRange,
        outputRange,
        "clamp"
      )
    }
  )

  const box = host.createElement("view")
  host.setProp(box, "animation", el.props.animation)
  host.insertBefore(root, box, undefined)
  host.commit?.()

  return shadows.get(box.tag)!.opacity
}

describe("15: Animation.interpolate with duplicate inputRange knots evaluates to NaN", () => {
  it("baseline: strictly increasing inputRange evaluates cleanly at offset 0", () => {
    const opacity = commitInterpolatedOpacity([0, 50, 100], [0, 0.5, 1])
    expect(opacity).toBe(0)
  })

  it.fails("duplicate consecutive inputRange knots (step discontinuity) should not evaluate to NaN", () => {
    // Valid piecewise step curve (supported by React Native's Animated.Interpolation):
    // jump at x = 0, then ramp linearly to 1 at x = 100.
    const opacity = commitInterpolatedOpacity([0, 0, 100], [0, 0.5, 1])

    // Actual: evaluate() computes `(0 - 0) / (0 - 0) = NaN` and commits `opacity: NaN`
    // to Fabric on both the native-driver initial commit and the plain fallback path.
    expect(Number.isNaN(opacity)).toBe(false)
    expect(opacity).toBe(0)
  })
})
