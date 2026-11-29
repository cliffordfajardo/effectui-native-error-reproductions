import * as Command from "@effect/ui/Command"
import * as Renderer from "@effect/ui/Renderer"
import { Locator, Play, TestHost } from "@effect/ui/testing"
import * as UiSchema from "@effect/ui/UiSchema"
import * as Native from "@effect/ui-native/Native"
import { TestDevice } from "@effect/ui-native/testing"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import * as Option from "effect/Option"
import * as Schema from "effect/Schema"
import { describe, it } from "vitest"

const TargetRef = Native.ref("repro.target")

const MeasureTarget = Command.make("repro.measure", {}, () =>
  Effect.gen(function*() {
    const host = yield* Native.Host
    const node = yield* Renderer.Refs.use((refs) => refs.lookup(TargetRef))
    if (Option.isNone(node)) return 0
    return host.measure(node.value)?.width ?? 0
  })
)

const Msg = UiSchema.TaggedEnum({
  Measure: {},
  Measured: { width: Schema.Number }
})

const MeasurableBox = Native.component({
  name: "MeasurableBox",
  props: Schema.Struct({}),
  model: Schema.Struct({ width: Schema.Number }),
  message: Msg
}).make({
  init: () => ({ width: -1 }),
  update: {
    Measure: ($) =>
      $.run(
        MeasureTarget.make().pipe(
          Command.map((width) => Msg.Measured({ width }))
        )
      ),
    Measured: ($, { width }) => $.evolve({ width })
  },
  view: (h, model) =>
    h.view
      .ref(TargetRef)
      .prop("testID", "box")
      .on("press", Msg.Measure())
      .children(h.text.children(`width:${model.width}`))
})

describe("06: Native.Host is in Command.FrameworkServices but missing from @effect/ui-native/testing", () => {
  it("baseline: succeeds when caller manually provides a mock Native.Host layer", async () => {
    const manualHost = Layer.succeed(Native.Host, {
      command: () => {},
      accessibilityEvent: () => {},
      focus: () => {},
      blur: () => {},
      scrollTo: () => {},
      scrollToEnd: () => {},
      measure: () => ({ x: 0, y: 0, width: 120, height: 40 })
    })
    const env = Layer.mergeAll(
      TestHost.layer(),
      TestDevice.layer("ios"),
      manualHost
    )

    await Effect.gen(function*() {
      const play = yield* Play.make(MeasurableBox, {})
      yield* play.fire(Locator.tag("view"), "press", {})
      yield* play.expect(Locator.text("width:120")).toExist()
    }).pipe(Effect.scoped, Effect.provide(env), Effect.runPromise)
  })

  it.fails("should not crash with 'Service not found: @effect/ui-native/Native/Host' under TestHost + TestDevice", async () => {
    // TypeScript accepts this with `R = never` because `Native.Host` is
    // declared in `Command.FrameworkServices`, yet `@effect/ui-native/testing`
    // does not provide `Native.Host` in its test layer.
    const env = Layer.merge(TestHost.layer(), TestDevice.layer("ios"))

    await Effect.gen(function*() {
      const play = yield* Play.make(MeasurableBox, {})
      yield* play.fire(Locator.tag("view"), "press", {})
      yield* play.expect(Locator.text("width:0")).toExist()
    }).pipe(Effect.scoped, Effect.provide(env), Effect.runPromise)
  })
})
