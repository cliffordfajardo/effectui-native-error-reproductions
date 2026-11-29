import type * as Native from "@effect/ui-native/Native"
import * as NativeHost from "@effect/ui-native/NativeHost"
import { describe, expect, it } from "vitest"

const makeHarness = () => {
  let dispatchNativeEvent:
    | ((handle: unknown, type: string, payload: unknown) => void)
    | undefined

  const handles = new Map<number, unknown>()
  const commands: Array<{ name: string; args: ReadonlyArray<unknown> }> = []
  const clonedProps: Array<Record<string, unknown>> = []
  let completeRootCalls = 0

  const ui: NativeHost.UIManager = {
    createNode: (tag, viewName, _rootTag, props, handle) => {
      handles.set(tag, handle)
      return { tag, viewName, props, handle }
    },
    cloneNodeWithNewProps: (node, props) => {
      clonedProps.push(props as Record<string, unknown>)
      return { ...(node as object), props }
    },
    cloneNodeWithNewChildren: (node) => ({ ...(node as object) }),
    cloneNodeWithNewChildrenAndProps: (node, props) => {
      clonedProps.push(props as Record<string, unknown>)
      return { ...(node as object), props }
    },
    appendChild: () => {},
    createChildSet: () => [],
    appendChildToSet: () => {},
    completeRoot: () => {
      completeRootCalls++
    },
    registerEventHandler: (cb) => {
      dispatchNativeEvent = cb
    },
    dispatchCommand: (_shadow, name, args) => {
      commands.push({ name, args })
    },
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

  const input = host.createElement("input")
  host.setProp(input, "value", "12")
  host.insertBefore(root, input, undefined)
  host.commit?.()

  // Clear initial mount counters so we observe only what the rejected-edit
  // restore performs.
  commands.length = 0
  clonedProps.length = 0
  completeRootCalls = 0

  const rejectEdit = (text: string, eventCount: number) => {
    dispatchNativeEvent?.(handles.get(input.tag), "topChange", {
      text,
      eventCount
    })
  }

  return {
    rejectEdit,
    commands,
    clonedProps,
    getCompleteRootCalls: () => completeRootCalls
  }
}

const waitTimer = () => new Promise<void>((resolve) => setTimeout(resolve, 20))

describe("10: Controlled input rejected-edit restore never calls host.commit()", () => {
  it("baseline: rejected edit schedules setProp restore and dispatches setTextAndSelection command", async () => {
    const { rejectEdit, commands } = makeHarness()

    // User types an invalid character 'a' into a numeric-only controlled input;
    // model rejects it so no component re-render occurs.
    rejectEdit("12a", 1)
    await waitTimer()

    expect(commands).toContainEqual({
      name: "setTextAndSelection",
      args: [1, "12", -1, -1]
    })
  })

  it.fails("should commit the restored text and mostRecentEventCount props to Fabric", async () => {
    const { rejectEdit, clonedProps, getCompleteRootCalls } = makeHarness()

    rejectEdit("12a", 1)
    await waitTimer()

    // `NativeHost.ts:546-550` runs `setProp(handle, "value", handle.value)`
    // inside `setTimeout(..., 0)`, which calls `host.set(n, "text", "12")`
    // and `host.set(n, "mostRecentEventCount", 1)` (marking `n.dirty = true`),
    // but never calls `host.commit()`. The Fabric shadow tree never receives
    // the updated props until an unrelated future render commits.
    expect(getCompleteRootCalls()).toBeGreaterThan(0)
    expect(
      clonedProps.some(
        (p) => p["text"] === "12" && p["mostRecentEventCount"] === 1
      )
    ).toBe(true)
  })
})
