# 11 · `VirtualList` `list` Part Leaks `R = any`, Poisoning Enclosing Components

**Owner:** `@effect/ui-native` (`packages/ui-native/src/kit/VirtualList.ts:678-744`, `dist/kit/VirtualList.d.ts:153-158`)

## Summary

In `packages/ui-native/src/kit/VirtualList.ts:678-744`, `withSpacers` is typed to return `ReadonlyArray<View.Node<any, any>>`:

```ts
const withSpacers = (
  children: ReadonlyArray<View.Node<any, any>>,
  owner: View.Owner | undefined
): ReadonlyArray<View.Node<any, any>> => { ... }
```

And `list` uses `.forward(...)` returning `{ ...built, children: withSpacers(built.children, owner) }` (`VirtualList.ts:732-744`). Because `withSpacers` introduces `any` into the forwarded `children` type, TypeScript emits `dist/kit/VirtualList.d.ts:153,158` as:

```ts
list: View.Part<"scroll", [], any>;
...
}, any, never, never, never, never, never>;
```

Any component that renders `VirtualList` in its `view` has its own requirement type `R` widened from `never` (or its real service union) to `any`:

1. Missing Effect services required inside the component silently pass typechecking because `MyService | any` collapses to `any`.
2. Passing the component into `Effect.runPromise` or `NativeApp.mount` under strict TypeScript (`exactOptionalPropertyTypes: true`) triggers requirement assignability errors unless callers explicitly cast the `VirtualList(...)` node to `R = never`.

## Reproduce

```bash
pnpm vitest run 11-virtuallist-part-leaks-any-requirements/repro.test.ts
```

> The baseline `it(...)` runs TypeScript (`5.9.3`) on a plain component without `VirtualList` and verifies `IsAny<PlainR>` is `false`. The buggy expectation is marked with `it.fails(...)`, so Vitest exits `0` while confirming `IsAny<ListCompR>` becomes `true` as soon as `VirtualList` is rendered.

## Expected vs Actual

- **Expected:** `VirtualList`'s `list` part has `R = never` (`View.Part<"scroll", [], never>`), so enclosing components preserve their exact `R` (`IsAny<ListCompR>` is `false`).
- **Actual:** `list` is `View.Part<"scroll", [], any>`, widening `VirtualList` and every parent component that renders it to `R = any`.

## Environment

- **OS:** macOS (Apple Silicon) · Node `v26.13.1`
- **`@effect/ui` & `@effect/ui-native`:** `Effect-TS/ui` `main` (`77391ee50ae3d3175d670facbf675e9a819ba6a6`)
- **`effect`:** `4.1.7`
- **`react-native`:** `0.88.1`
- **`vitest` / `vite` / `typescript`:** `5.1.2` / `8.4.0` / `5.9.3`
