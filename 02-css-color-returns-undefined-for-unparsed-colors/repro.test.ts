import type * as Native from "@effect/ui-native/Native"
import * as Css from "@effect/ui-native/kit/Css"
import { describe, expect, it } from "vitest"

describe("02: Css.color silently returns undefined for unparsed CSS colors", () => {
  it("baseline: Css.color returns a processed numeric color for sRGB hex/rgba strings", () => {
    const hex: Native.ProcessedColor = Css.color("#3b82f6")
    const rgba: Native.ProcessedColor = Css.color("rgba(59, 130, 246, 0.5)")
    expect(typeof hex).toBe("number")
    expect(typeof rgba).toBe("number")
  })

  it.fails("Css.color should not silently return undefined while typed as Native.ProcessedColor", () => {
    const oklch: Native.ProcessedColor = Css.color("oklch(0.6204 0.195 253.83)")
    const colorMix: Native.ProcessedColor = Css.color(
      "color-mix(in oklab, #000 50%, #fff)"
    )

    // Both values are statically typed as `Native.ProcessedColor` (non-undefined),
    // yet both evaluate to `undefined` at runtime without throwing.
    expect(oklch).toBeDefined()
    expect(colorMix).toBeDefined()
  })

  it.fails("Css.boxShadow with a CSS Color Level 4 string should preserve the shadow instead of silently dropping it", () => {
    const shadows = Css.boxShadow("0 2px 8px oklch(0.6204 0.195 253.83)")
    expect(shadows.length).toBeGreaterThan(0)
    expect(shadows[0]?.color).toBeDefined()
  })
})
