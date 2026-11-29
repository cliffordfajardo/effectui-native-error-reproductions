import type * as Native from "@effect/ui-native/Native"
import * as NativeHost from "@effect/ui-native/NativeHost"
import { describe, expect, it } from "vitest"

const makeHarness = () => {
  const measureCalls: Array<{ node: unknown; includeTransform: boolean }> = []

  const ui: NativeHost.UIManager = {
    createNode: (_tag, viewName, _rootTag, props) => ({ viewName, props }),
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
    registerEventHandler: () => {},
    dispatchCommand: () => {},
    // Mirror Fabric C++ `LayoutableShadowNode::getLayoutMetricsFromRoot`:
    // when a node is inside a ScrollView scrolled down 220pt, `includeTransform = true`
    // includes `ScrollViewShadowNode::getContentOriginOffset(true)` (y = 640), whereas
    // `includeTransform = false` returns the un-scrolled layout y (y = 860).
    getBoundingClientRect: (node, includeTransform) => {
      measureCalls.push({ node, includeTransform })
      return includeTransform ? [24, 640, 120, 44] : [24, 860, 120, 44]
    },
    sendAccessibilityEvent: () => {},
    setIsJSResponder: () => {},
    configureNextLayoutAnimation: () => {}
  }

  const device: Native.Device = {
    os: "ios",
    on: () => () => {},
    module: () => undefined,
    blur: () => {},
    color: () => 0xff000000
  }

  const { host, root, operations } = NativeHost.make({ ui, rootTag: 1, device })
  return { host, root, operations, measureCalls }
}

describe("07: Native.Host.measure hardcodes includeTransform = false", () => {
  it("baseline: returns undefined before commit and a Rect after commit", () => {
    const { host, root, operations } = makeHarness()
    const trigger = host.createElement("view")

    expect(operations.measure(trigger)).toBeUndefined()

    host.insertBefore(root, trigger, undefined)
    host.commit?.()

    const rect = operations.measure(trigger)
    expect(rect).toBeDefined()
    expect(rect?.width).toBe(120)
    expect(rect?.height).toBe(44)
  })

  it.fails("should pass includeTransform = true so scrolled/transformed nodes return on-screen coordinates", () => {
    const { host, root, operations, measureCalls } = makeHarness()
    const trigger = host.createElement("view")
    host.insertBefore(root, trigger, undefined)
    host.commit?.()

    const rect = operations.measure(trigger)

    // Currently `NativeHost.ts:484` calls `rectOf(n, false)`, which omits
    // ancestor transforms and Fabric ScrollView scroll offsets.
    expect(measureCalls[0]?.includeTransform).toBe(true)
    expect(rect).toEqual({ x: 24, y: 640, width: 120, height: 44 })
  })
})
