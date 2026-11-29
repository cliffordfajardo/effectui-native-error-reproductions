import { UiSchema } from "@effect/ui"
import { Locator, Play, TestHost } from "@effect/ui/testing"
import * as Native from "@effect/ui-native/Native"
import { Effect, Schema } from "effect"
import { describe, expect, it } from "vitest"

const Message = UiSchema.TaggedEnum({
  Pressed: {}
})

const ActionButton = Native.component({
  name: "ActionButton",
  model: Schema.Number,
  message: Message
}).make({
  init: () => 0,
  update: {
    Pressed: ($) => $.model + 1
  },
  view: (h, count) =>
    h.view
      .prop("testID", "save-button")
      .on("press", () => Message.Pressed())
      .children(h.text.children(`Saved ${count}`))
})

describe("01: Locator.testId misses React Native .prop('testID', ...)", () => {
  it("renders the native node with props.testID set (and no HTML data-testid attr)", async () => {
    await Effect.gen(function*() {
      const play = yield* Play.make(ActionButton, {})
      const views = play.root.all(Locator.tag("view"))
      expect(views).toHaveLength(1)
      expect(views[0]!.props?.testID).toBe("save-button")
      expect(views[0]!.attrs?.["data-testid"]).toBeUndefined()
    }).pipe(Effect.scoped, Effect.provide(TestHost.layer()), Effect.runPromise)
  })

  it.fails("Locator.testId should locate a native element with .prop('testID', ...)", async () => {
    await Effect.gen(function*() {
      const play = yield* Play.make(ActionButton, {})
      yield* play.expect(Locator.testId("save-button")).toExist()
      yield* play.fire(Locator.testId("save-button"), "press")
      yield* play.expect(Locator.text("Saved 1")).toExist()
    }).pipe(Effect.scoped, Effect.provide(TestHost.layer()), Effect.runPromise)
  })
})
