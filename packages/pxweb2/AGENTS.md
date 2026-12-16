# PXWEB2

## Project summary

The PXWEB2 project is a React and TypeScript frontend, which serves as the main user interface for interacting with the PXWEB2 system.

## Project Stack

React, TypeScript, Vite, Vitest, and i18next.

## Build, run, test and lint commands

Run from the repository root:

```sh
npm run start --workspace=pxweb2
npm run build --workspace=pxweb2
npm run test --workspace=pxweb2
npm run typecheck --workspace=pxweb2
npm run typecheck:tests --workspace=pxweb2
npm run test:html-validate --workspace=pxweb2
```

## Code structure

- `packages/pxweb2/src/app/pages` - Route-level pages.
- `packages/pxweb2/src/app/components` - App-specific components; shared UI belongs in `packages/pxweb2-ui`.
- `packages/pxweb2/public/locales` - Translations for Arabic, English, Norwegian Bokmål, and Swedish.
- `packages/pxweb2/test/setupTests.ts` - Global test setup and mocks.

## Boundaries

- Do not edit `packages/pxweb2/src/@types/resources.d.ts` directly; regenerate it from the repository root with `npm run build-i18n-interface` and then format it with `npm run prettier`.
