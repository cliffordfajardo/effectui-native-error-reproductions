import type * as Native from "@effect/ui-native/Native"
import * as NativeHost from "@effect/ui-native/NativeHost"
import { describe, expect, it, vi } from "vitest"

const makeFakeUI = (): NativeHost.UIManager => ({
  createNode: (tag, viewName, _rootTag, props) => ({ tag, viewName, props }),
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
})

const makeHarness = () => {
  const colorSpy = vi.fn((value: Native.Color): unknown =>
    value === "#3b82f6" ? 0xff3b82f6 : undefined
  )
  const device: Native.Device = {
    os: "ios",
    on: () => () => {},
    module: () => undefined,
    blur: () => {},
    color: colorSpy
  }
  const { host, root } = NativeHost.make({
    ui: makeFakeUI(),
    rootTag: 1,
    device
  })
  return { host, root, colorSpy }
}

describe("03: NativeHost color cache misses on every lookup when device.color returns undefined", () => {
  it("baseline: caches resolved string colors across multiple nodes", () => {
    const { host, root, colorSpy } = makeHarness()

    for (let i = 0; i < 3; i++) {
      const node = host.createElement("view")
      host.setProp(node, "backgroundColor", "#3b82f6")
      host.insertBefore(root, node, undefined)
    }
    host.commit?.()

    expect(colorSpy).toHaveBeenCalledTimes(1)
  })

  it.fails("should also cache string colors whose device.color result is undefined", () => {
    const { host, root, colorSpy } = makeHarness()
    const unparsed = "oklch(0.6204 0.195 253.83)"

    for (let i = 0; i < 3; i++) {
      const node = host.createElement("view")
      host.setProp(node, "backgroundColor", unparsed)
      host.insertBefore(root, node, undefined)
    }
    host.commit?.()

    // NativeHost.ts stores `colors.set(value, undefined)` but checks
    // `if (out === undefined)` instead of `!colors.has(value)`, so every
    // node triggers another `device.color(unparsed)` call (3 instead of 1).
    expect(colorSpy).toHaveBeenCalledTimes(1)
  })
})
