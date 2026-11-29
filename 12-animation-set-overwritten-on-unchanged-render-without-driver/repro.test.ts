import { Animation } from "@effect/ui-native/kit"
import * as Native from "@effect/ui-native/Native"
import * as NativeHost from "@effect/ui-native/NativeHost"
import { describe, expect, it } from "vitest"

const makeHarness = (withNativeDriver: boolean) => {
  const animatedValues = new Map<number, number>()
  const createdNodes: Array<{
    readonly tag: number
    readonly viewName: string
    readonly props: Record<string, unknown>
  }> = []

  const ui: NativeHost.UIManager = {
    createNode: (tag, viewName, _rootTag, props) => {
      const node = { tag, viewName, props: { ...(props as Record<string, unknown>) } }
      createdNodes.push(node)
      return node
    },
    cloneNodeWithNewProps: (node, props) => {
      const prev = node as { tag: number; viewName: string; props: Record<string, unknown> }
      return { ...prev, props: { ...prev.props, ...(props as Record<string, unknown>) } }
    },
    cloneNodeWithNewChildren: (node) => ({ ...(node as object) }),
    cloneNodeWithNewChildrenAndProps: (node, props) => {
      const prev = node as { tag: number; viewName: string; props: Record<string, unknown> }
      return { ...prev, props: { ...prev.props, ...(props as Record<string, unknown>) } }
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

  const animatedModule = {
    startOperationBatch: () => {},
    finishOperationBatch: () => {},
    createAnimatedNode: (tag: number, config: { readonly type: string; readonly value?: number }) => {
      if (config.type === "value") animatedValues.set(tag, config.value ?? 0)
    },
    dropAnimatedNode: (tag: number) => {
      animatedValues.delete(tag)
    },
    connectAnimatedNodes: () => {},
    disconnectAnimatedNodes: () => {},
    connectAnimatedNodeToView: () => {},
    disconnectAnimatedNodeFromView: () => {},
    setAnimatedNodeValue: (tag: number, value: number) => {
      animatedValues.set(tag, value)
    },
    setAnimatedNodeOffset: () => {},
    startAnimatingNode: (
      _id: number,
      tag: number,
      config: { readonly toValue: number },
      cb: (result: { readonly finished: boolean }) => void
    ) => {
      animatedValues.set(tag, config.toValue)
      cb({ finished: true })
    },
    stopAnimation: () => {},
    addAnimatedEventToView: () => {},
    removeAnimatedEventFromView: () => {},
    startListeningToAnimatedNodeValue: () => {},
    stopListeningToAnimatedNodeValue: () => {}
  }

  const device: Native.Device = {
    os: "ios",
    on: () => () => {},
    module: (name) =>
      withNativeDriver &&
        (name === "NativeAnimatedTurboModule" || name === "NativeAnimatedModule")
        ? animatedModule
        : undefined,
    blur: () => {},
    color: (c) => c
  }

  const { host, root } = NativeHost.make({ ui, rootTag: 1, device })

  // Register Animation's custom props and commit hooks via its public combinator.
  const spec = (opacity: number) => {
    const el = Animation.style(
      new Native.ViewElement("view"),
      { opacity }
    )
    return el.props.animation
  }

  const initialSpec = spec(1)
  const box = host.createElement("view")
  const name = withNativeDriver ? "box-driver" : "box-plain"
  host.setProp(box, "animationName", name)
  host.setProp(box, "animation", initialSpec)
  host.insertBefore(root, box, undefined)
  host.commit?.()

  return { host, box, name, spec, animatedValues }
}

describe("12: Animation.set is overwritten by unchanged re-renders without native driver", () => {
  it("baseline: with a native driver, an unchanged re-render leaves Animation.set's value in place", () => {
    const { animatedValues, box, host, name, spec } = makeHarness(true)

    // Move opacity imperatively without changing the render target (still 1).
    Animation.set(name, { opacity: 0.25 })
    const valueTag = [...animatedValues.keys()][0]!
    expect(animatedValues.get(valueTag)).toBe(0.25)

    // Unrelated re-render with the exact same target ({ opacity: 1 }).
    host.setProp(box, "animation", spec(1))
    host.commit?.()

    // Driver leaves the imperative value untouched because target.to === 1.
    expect(animatedValues.get(valueTag)).toBe(0.25)
  })

  it.fails("without a native driver (plain fallback), an unchanged re-render should also leave Animation.set's value in place", () => {
    const { box, host, name, spec } = makeHarness(false)

    // Move opacity imperatively without changing the render target (still 1).
    Animation.set(name, { opacity: 0.25 })
    expect(box.props.opacity).toBe(0.25)

    // Unrelated re-render with the exact same target ({ opacity: 1 }).
    // Per Animation.set docs: "A render that changes a target animates from what
    // `set` shows, and one that doesn't leaves it there."
    host.setProp(box, "animation", spec(1))
    host.commit?.()

    // Actual: setSpec unconditionally calls host.set(n, "opacity", 1), wiping out 0.25.
    expect(box.props.opacity).toBe(0.25)
  })
})
