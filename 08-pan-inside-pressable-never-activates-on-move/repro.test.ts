import { Pan } from "@effect/ui-native/kit"
import * as Native from "@effect/ui-native/Native"
import * as NativeHost from "@effect/ui-native/NativeHost"
import { describe, expect, it } from "vitest"

const makeHarness = (withPressableAncestor: boolean) => {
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

  // Register Pan's touch recognizer on NativeHost's touch dispatcher.
  void Pan({ view: { forward: () => ({}) } } as unknown as Native.H<never>, {
    props: { axis: "x" }
  })

  const track = host.createElement("view")
  const presses: Array<unknown> = []
  if (withPressableAncestor) {
    host.setEvents(
      track,
      { press: () => undefined },
      (event, _handler, payload) => {
        if (event === "press") presses.push(payload)
        return true
      },
      {}
    )
  }

  const thumb = host.createElement("view")
  host.setProp(thumb, "pan", { axis: "x", threshold: 6 })
  const panMoves: Array<{ readonly dx: number; readonly vx: number }> = []
  const panEnds: Array<{ readonly dx: number; readonly vx: number }> = []
  host.setEvents(
    thumb,
    {
      pan: () => undefined,
      panEnd: () => undefined
    },
    (event, _handler, payload) => {
      const g = payload as { readonly dx: number; readonly vx: number }
      if (event === "pan") panMoves.push(g)
      if (event === "panEnd") panEnds.push(g)
      return true
    },
    {}
  )

  host.insertBefore(track, thumb, undefined)
  host.insertBefore(root, track, undefined)
  host.commit?.()

  const thumbHandle = handles.get(thumb.tag)
  const touch = (
    type: "topTouchStart" | "topTouchMove" | "topTouchEnd",
    pageX: number,
    pageY: number,
    timestamp: number
  ) => {
    const point = { pageX, pageY, timestamp }
    dispatchNativeEvent?.(thumbHandle, type, {
      touches: type === "topTouchEnd" ? [] : [point],
      changedTouches: [point]
    })
  }

  return { touch, panMoves, panEnds, presses }
}

describe("08: Pan nested inside a pressable ancestor never activates on move", () => {
  it("baseline: Pan with axis + threshold activates when ancestor is NOT pressable", () => {
    const { touch, panMoves, panEnds } = makeHarness(false)

    touch("topTouchStart", 100, 50, 1000)
    touch("topTouchMove", 124, 50, 1016)
    touch("topTouchEnd", 124, 50, 1032)

    expect(panMoves.length).toBeGreaterThan(0)
    expect(panEnds).toHaveLength(1)
    expect(panEnds[0]!.dx).toBe(24)
  })

  it.fails("should also activate Pan on horizontal move when nested inside a pressable ancestor", () => {
    const { touch, panMoves, panEnds } = makeHarness(true)

    touch("topTouchStart", 100, 50, 1000)
    touch("topTouchMove", 124, 50, 1016)
    touch("topTouchEnd", 124, 50, 1032)

    // In `Pan.ts:296-300`, `phase === 0` sets `from = press ?? n`. Because
    // `Pan` has `threshold: 6` (not ready at dx=0), `phase === 1` calls
    // `ask(from, undefined, payload)` walking UP from the pressable parent,
    // permanently skipping the child `thumb` node.
    expect(panMoves.length).toBeGreaterThan(0)
    expect(panEnds).toHaveLength(1)
    expect(panEnds[0]!.dx).toBe(24)
  })
})
