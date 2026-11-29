import { Pan } from "@effect/ui-native/kit"
import * as Native from "@effect/ui-native/Native"
import * as NativeHost from "@effect/ui-native/NativeHost"
import { describe, expect, it } from "vitest"

const makePanHarness = () => {
  let dispatchNativeEvent:
    | ((handle: unknown, type: string, payload: unknown) => void)
    | undefined

  const handles = new Map<number, unknown>()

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
    color: () => 0xff000000
  }

  const { host, root } = NativeHost.make({ ui, rootTag: 1, device })

  // Calling Pan(...) registers Pan's touch recognizer on NativeHost's touch dispatcher.
  void Pan({ view: { forward: () => ({}) } } as unknown as Native.H<never>, {
    props: { axis: "x" }
  })

  const node = host.createElement("view")
  host.setProp(node, "pan", { axis: "x", threshold: 6 })
  const endGestures: Array<{ readonly dx: number; readonly vx: number }> = []
  host.setEvents(
    node,
    {
      pan: () => undefined,
      panEnd: () => undefined
    },
    (event, _handler, payload) => {
      if (event === "panEnd") {
        endGestures.push(payload as { readonly dx: number; readonly vx: number })
      }
      return true
    },
    {}
  )
  host.insertBefore(root, node, undefined)
  host.commit?.()

  const handle = handles.get(node.tag)
  const touch = (
    type: "topTouchStart" | "topTouchMove" | "topTouchEnd",
    pageX: number,
    pageY: number,
    timestamp: number
  ) => {
    const point = { pageX, pageY, timestamp }
    dispatchNativeEvent?.(handle, type, {
      touches: type === "topTouchEnd" ? [] : [point],
      changedTouches: [point]
    })
  }

  return { touch, endGestures }
}

describe("05: Pan fires stale velocity on panEnd after user pauses still before lifting", () => {
  it("baseline: fast drag with immediate release reports positive flick velocity", () => {
    const { touch, endGestures } = makePanHarness()

    touch("topTouchStart", 100, 50, 1000)
    touch("topTouchMove", 120, 50, 1016) // +20px in 16ms -> vx = 1.25 px/ms
    touch("topTouchEnd", 120, 50, 1016)

    expect(endGestures).toHaveLength(1)
    expect(endGestures[0]!.dx).toBe(20)
    expect(endGestures[0]!.vx).toBeGreaterThan(0.5)
  })

  it.fails("should decay/reset velocity to ~0 when user holds still for 500ms before releasing", () => {
    const { touch, endGestures } = makePanHarness()

    touch("topTouchStart", 100, 50, 1000)
    touch("topTouchMove", 120, 50, 1016) // +20px in 16ms -> vx = 1.25 px/ms
    // User stops moving and holds finger stationary for 500ms before lifting
    touch("topTouchEnd", 120, 50, 1516)

    expect(endGestures).toHaveLength(1)
    // Pan.ts never checks the elapsed time between the last move (`t`) and
    // `topTouchEnd`, so `vx` is still 1.25 instead of ~0.
    expect(Math.abs(endGestures[0]!.vx)).toBeLessThan(0.05)
  })
})
