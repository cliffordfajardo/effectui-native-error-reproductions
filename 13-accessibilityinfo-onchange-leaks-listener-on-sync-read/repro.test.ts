import { Locator, Play, TestHost } from "@effect/ui/testing"
import * as UiSchema from "@effect/ui/UiSchema"
import { AccessibilityInfo } from "@effect/ui-native/kit"
import * as Native from "@effect/ui-native/Native"
import { Effect, Layer, Schema } from "effect"
import { describe, expect, it } from "vitest"

const Message = UiSchema.TaggedEnum({
  ReadSetting: { enabled: Schema.Boolean }
})

/**
 * Component that reads `reduceMotion` once via `AccessibilityInfo.onChange`
 * and stops subscribing as soon as the initial value arrives.
 */
const OneShotA11yProbe = Native.component({
  name: "OneShotA11yProbe",
  props: Schema.Struct({}),
  model: Schema.Struct({
    watching: Schema.Boolean,
    values: Schema.Array(Schema.Boolean)
  }),
  message: Message
}).make({
  init: () => ({ watching: true, values: [] }),
  update: {
    ReadSetting: ($, { enabled }) =>
      $.set({
        watching: false,
        values: [...$.model.values, enabled]
      })
  },
  subscriptions: ({ model }) => [
    model.watching &&
    AccessibilityInfo.onChange("reduceMotion", (enabled) =>
      Message.ReadSetting({ enabled }))
  ],
  view: (h, model) =>
    h.text.children(`watching:${model.watching};count:${model.values.length}`)
})

const makeMockDevice = (syncRead: boolean) => {
  const listeners = new Map<string, Set<(payload: unknown) => void>>()
  let addCount = 0
  let removeCount = 0

  const device: Native.Device = {
    os: "ios",
    on: (event, listener) => {
      let set = listeners.get(event)
      if (set === undefined) listeners.set(event, set = new Set())
      set.add(listener)
      return () => {
        set.delete(listener)
      }
    },
    module: (name) =>
      name === "AccessibilityManager"
        ? {
          addListener: () => {
            addCount++
          },
          removeListeners: (n: number) => {
            removeCount += n
          },
          getCurrentReduceMotionState: (
            success: (enabled: boolean) => void
          ) => {
            if (syncRead) success(false)
            else queueMicrotask(() => success(false))
          }
        }
        : undefined,
    blur: () => {},
    color: (c) => c
  }

  const activeListenerCount = (event: string) => listeners.get(event)?.size ?? 0

  return {
    device,
    activeListenerCount,
    counts: () => ({ addCount, removeCount })
  }
}

describe("13: AccessibilityInfo.onChange leaks native listener when read() responds synchronously", () => {
  it("baseline: when native getter answers asynchronously, unsubscribing on initial read cleans up the listener", async () => {
    const mock = makeMockDevice(false)
    const env = Layer.mergeAll(
      TestHost.layer(),
      Layer.succeed(Native.Device, mock.device)
    )

    await Effect.gen(function*() {
      const play = yield* Play.make(OneShotA11yProbe, {})
      yield* play.expect(Locator.text("watching:false;count:1")).toExist()

      expect(mock.activeListenerCount("reduceMotionChanged")).toBe(0)
      expect(mock.counts()).toEqual({ addCount: 1, removeCount: 1 })
    }).pipe(Effect.scoped, Effect.provide(env), Effect.runPromise)
  })

  it.fails("when native getter answers synchronously (as in TestDevice), unsubscribing on initial read should still clean up the listener", async () => {
    const mock = makeMockDevice(true)
    const env = Layer.mergeAll(
      TestHost.layer(),
      Layer.succeed(Native.Device, mock.device)
    )

    await Effect.gen(function*() {
      const play = yield* Play.make(OneShotA11yProbe, {})
      yield* play.expect(Locator.text("watching:false;count:1")).toExist()

      // Actual: read() invokes listener() synchronously inside Subscription.direct
      // BEFORE subscriptionRun assigns `running.attached = attached`, so stop()
      // sees `running.attached === undefined` and never calls `close()`.
      // Both the JS listener and native addListener count leak permanently.
      expect(mock.activeListenerCount("reduceMotionChanged")).toBe(0)
      expect(mock.counts()).toEqual({ addCount: 1, removeCount: 1 })
    }).pipe(Effect.scoped, Effect.provide(env), Effect.runPromise)
  })
})
