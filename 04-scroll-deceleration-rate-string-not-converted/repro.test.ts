import type * as Native from "@effect/ui-native/Native"
import * as NativeHost from "@effect/ui-native/NativeHost"
import { describe, expect, it } from "vitest"

const makeHarness = (os: "ios" | "android" = "ios") => {
  const created: Array<{ viewName: string; props: Record<string, unknown> }> =
    []

  const ui: NativeHost.UIManager = {
    createNode: (_tag, viewName, _rootTag, props) => {
      const snapshot = { ...(props as Record<string, unknown>) }
      created.push({ viewName, props: snapshot })
      return { viewName, props: snapshot }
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
    registerEventHandler: () => {},
    dispatchCommand: () => {},
    getBoundingClientRect: () => undefined,
    sendAccessibilityEvent: () => {},
    setIsJSResponder: () => {},
    configureNextLayoutAnimation: () => {}
  }

  const device: Native.Device = {
    os,
    on: () => () => {},
    module: () => undefined,
    blur: () => {},
    color: () => 0xff000000
  }

  const { host, root } = NativeHost.make({ ui, rootTag: 1, device })
  return { host, root, created }
}

describe("04: scroll ViewKind forwards string decelerationRate unconverted to Fabric", () => {
  it("baseline: forwards numeric decelerationRate (0.99) to RCTScrollView", () => {
    const { host, root, created } = makeHarness("ios")
    const scroll = host.createElement("scroll")
    host.setProp(scroll, "decelerationRate", 0.99)
    host.insertBefore(root, scroll, undefined)
    host.commit?.()

    const scrollNode = created.find((n) => n.viewName === "RCTScrollView")
    expect(scrollNode?.props.decelerationRate).toBe(0.99)
  })

  it.fails("should convert string decelerationRate ('fast') to a platform float for Fabric RCTScrollView", () => {
    const { host, root, created } = makeHarness("ios")
    const scroll = host.createElement("scroll")
    host.setProp(scroll, "decelerationRate", "fast")
    host.insertBefore(root, scroll, undefined)
    host.commit?.()

    const scrollNode = created.find((n) => n.viewName === "RCTScrollView")
    // Currently `kinds.ts` has no setter for `decelerationRate`, so `"fast"` is
    // forwarded as a raw string instead of iOS's `0.99` (or Android's `0.9`).
    expect(typeof scrollNode?.props.decelerationRate).toBe("number")
    expect(scrollNode?.props.decelerationRate).toBeCloseTo(0.99, 2)
  })
})
