import { RefreshControl } from "@effect/ui-native/kit"
import * as Native from "@effect/ui-native/Native"
import * as NativeHost from "@effect/ui-native/NativeHost"
import { describe, expect, it } from "vitest"

const makeAndroidScrollWithRefresh = () => {
  const shadows = new Map<number, {
    readonly tag: number
    readonly viewName: string
    readonly props: Record<string, unknown>
  }>()

  const ui: NativeHost.UIManager = {
    createNode: (tag, viewName, _rootTag, props) => {
      const node = { tag, viewName, props: { ...(props as Record<string, unknown>) } }
      shadows.set(tag, node)
      return node
    },
    cloneNodeWithNewProps: (node, props) => {
      const prev = node as { tag: number; viewName: string; props: Record<string, unknown> }
      const next = { ...prev, props: { ...prev.props, ...(props as Record<string, unknown>) } }
      shadows.set(next.tag, next)
      return next
    },
    cloneNodeWithNewChildren: (node) => ({ ...(node as object) }),
    cloneNodeWithNewChildrenAndProps: (node, props) => {
      const prev = node as { tag: number; viewName: string; props: Record<string, unknown> }
      const next = { ...prev, props: { ...prev.props, ...(props as Record<string, unknown>) } }
      shadows.set(next.tag, next)
      return next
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
    os: "android",
    on: () => () => {},
    module: () => undefined,
    blur: () => {},
    color: (c) => c
  }

  // Register RefreshControl's ViewKind on NativeHost.
  void RefreshControl({} as Native.H<never>)

  const { host, root } = NativeHost.make({ ui, rootTag: 1, device })

  const scroll = host.createElement("scroll")
  const refresh = host.createElement("refreshControl")
  host.setProp(scroll, "flex", 1)
  host.setProp(refresh, "value", false)
  host.insertBefore(scroll, refresh, undefined)
  host.insertBefore(root, scroll, undefined)
  host.commit?.()

  return { host, scroll, refresh, shadows }
}

describe("14: RefreshControl on Android leaks iOS position: 'absolute' default onto AndroidSwipeRefreshLayout", () => {
  it("baseline: on initial mount, AndroidSwipeRefreshLayout does not have position: 'absolute'", () => {
    const { refresh, shadows } = makeAndroidScrollWithRefresh()
    const wrapperShadow = shadows.get(refresh.tag)!

    expect(wrapperShadow.viewName).toBe("AndroidSwipeRefreshLayout")
    expect(wrapperShadow.props.position).toBeUndefined()
  })

  it.fails("clearing scroll's position prop should leave AndroidSwipeRefreshLayout with no position, not position: 'absolute'", () => {
    const { host, refresh, scroll, shadows } = makeAndroidScrollWithRefresh()

    // Scroll temporarily sets position: "relative" (redirected to the Android wrapper).
    host.setProp(scroll, "position", "relative")
    host.commit?.()
    expect(shadows.get(refresh.tag)!.props.position).toBe("relative")

    // Scroll removes position (renderer sets it to undefined).
    host.setProp(scroll, "position", undefined)
    host.commit?.()

    // Actual: NativeHost.setNative redirects to `scroll.outer` (RefreshControl) and
    // falls back to `defaultsOf(refreshControl).position`, which is unconditionally
    // `"absolute"` (intended only for iOS's hidden sibling PullToRefreshView).
    expect(shadows.get(refresh.tag)!.props.position).not.toBe("absolute")
  })
})
