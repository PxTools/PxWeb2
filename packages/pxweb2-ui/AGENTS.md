# PXWEB2 UI

## Project summary

Shared React and TypeScript components and design tokens for PxWeb 2.

## Project stack

React, TypeScript, Storybook, Vitest, SCSS, and Style Dictionary.

## Build, run, test and typecheck

Run from the repository root:

```sh
npm run storybook --workspace=@pxweb2/pxweb2-ui
npm run build --workspace=@pxweb2/pxweb2-ui
npm run test --workspace=@pxweb2/pxweb2-ui
npm run typecheck --workspace=@pxweb2/pxweb2-ui
npm run typecheck:tests --workspace=@pxweb2/pxweb2-ui
npm run build-style-dictionary
```

## Code structure

- `packages/pxweb2-ui/src/lib/components` - Shared components, stories, and tests.
- `packages/pxweb2-ui/style-dictionary/src` - Theme and design-token sources.
- `packages/pxweb2-ui/src/index.ts` - Public package exports.

## Boundaries

- Keep components reusable; app-specific components belong in their respective application packages, such as `packages/pxweb2`.
- Export public components through `packages/pxweb2-ui/src/index.ts`.
- Edit token sources, not generated outputs; run `npm run build-style-dictionary` from the repository root.
- Add or update Storybook stories and tests for component changes.
- Do not use translation files directly; manage translations through the appropriate i18n setup in the application packages.
