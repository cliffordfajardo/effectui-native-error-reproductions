import * as path from "node:path"
import ts from "typescript"
import { describe, expect, it } from "vitest"

const repoRoot = path.resolve(import.meta.dirname, "..")

const typecheckSnippet = (sourceText: string): ReadonlyArray<string> => {
  const virtualFile = path.join(repoRoot, "__virtual_repro_11__.ts")
  const options: ts.CompilerOptions = {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.NodeNext,
    moduleResolution: ts.ModuleResolutionKind.NodeNext,
    strict: true,
    exactOptionalPropertyTypes: true,
    skipLibCheck: true,
    noEmit: true
  }

  const baseHost = ts.createCompilerHost(options)
  const host: ts.CompilerHost = {
    ...baseHost,
    fileExists: (fileName) =>
      path.resolve(fileName) === virtualFile || baseHost.fileExists(fileName),
    readFile: (fileName) =>
      path.resolve(fileName) === virtualFile
        ? sourceText
        : baseHost.readFile(fileName),
    getSourceFile: (fileName, languageVersion, onError, shouldCreate) => {
      if (path.resolve(fileName) === virtualFile) {
        return ts.createSourceFile(fileName, sourceText, languageVersion, true)
      }
      return baseHost.getSourceFile(
        fileName,
        languageVersion,
        onError,
        shouldCreate
      )
    }
  }

  const program = ts.createProgram([virtualFile], options, host)
  const diagnostics = ts.getPreEmitDiagnostics(
    program,
    program.getSourceFile(virtualFile)
  )
  return diagnostics.map((d) =>
    ts.flattenDiagnosticMessageText(d.messageText, "\n")
  )
}

describe("11: VirtualList's list part widens R to any, poisoning enclosing components", () => {
  it("baseline: a plain Native.component without VirtualList preserves R = never (IsAny is false)", () => {
    const errors = typecheckSnippet(`
      import type * as Component from "@effect/ui/Component"
      import * as UiSchema from "@effect/ui/UiSchema"
      import * as Native from "@effect/ui-native/Native"
      import * as Schema from "effect/Schema"

      type IsAny<T> = 0 extends (1 & T) ? true : false
      type AssertFalse<T extends false> = T

      const Msg = UiSchema.TaggedEnum({ Noop: {} })

      const Plain = Native.component({
        name: "Plain",
        props: Schema.Struct({}),
        model: Schema.Struct({ count: Schema.Number }),
        message: Msg
      }).make({
        init: () => ({ count: 0 }),
        update: { Noop: ($) => $.model },
        view: (h) => h.view.children(h.text.children("ok"))
      })

      type PlainR = Component.Requirements<typeof Plain>
      export const check: AssertFalse<IsAny<PlainR>> = false
    `)

    expect(errors).toEqual([])
  })

  it.fails("should preserve R = never (not any) on VirtualList and components rendering VirtualList", () => {
    const errors = typecheckSnippet(`
      import type * as Component from "@effect/ui/Component"
      import * as UiSchema from "@effect/ui/UiSchema"
      import { VirtualList } from "@effect/ui-native/kit"
      import * as Native from "@effect/ui-native/Native"
      import * as Schema from "effect/Schema"

      type IsAny<T> = 0 extends (1 & T) ? true : false
      type AssertFalse<T extends false> = T

      const Msg = UiSchema.TaggedEnum({ Noop: {} })

      const WithVirtualList = Native.component({
        name: "WithVirtualList",
        props: Schema.Struct({}),
        model: Schema.Struct({ count: Schema.Number }),
        message: Msg
      }).make({
        init: () => ({ count: 10 }),
        update: { Noop: ($) => $.model },
        view: (h, model) =>
          h.view.children(
            VirtualList(h, {
              props: { count: model.count, estimate: 40 },
              slots: {
                default: (slot) =>
                  slot.list(
                    h.scroll.children(
                      ...slot.items.map((index) =>
                        slot.item({
                          element: h.view.children(h.text.children(String(index))).key(String(index)),
                          index
                        })
                      )
                    )
                  )
              }
            })
          )
      })

      type VirtualListR = Component.Requirements<typeof VirtualList>
      type ListCompR = Component.Requirements<typeof WithVirtualList>

      // In \`dist/kit/VirtualList.d.ts:153,158\`, \`list\` is inferred as
      // \`View.Part<"scroll", [], any>\` and \`VirtualList\` has \`R = any\`.
      // Because \`WithVirtualList\` renders \`VirtualList\`, both \`VirtualListR\`
      // and \`ListCompR\` widen to \`any\`, so \`IsAny<...>\` is \`true\` and both
      // assertions fail.
      export const checkVirtualList: AssertFalse<IsAny<VirtualListR>> = false
      export const checkEnclosing: AssertFalse<IsAny<ListCompR>> = false
    `)

    // Sanity check: the snippet itself is valid TypeScript — the ONLY errors
    // are the two \`AssertFalse<IsAny<...>>\` assertions catching \`R = any\`.
    expect(errors.length).toBe(2)
    expect(
      errors.every((e) =>
        e.includes("Type 'true' does not satisfy the constraint 'false'")
      )
    ).toBe(true)
    expect(errors).toEqual([])
  })
})
