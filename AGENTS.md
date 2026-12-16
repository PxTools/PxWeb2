# PXWEB2

## Project summary

PxWeb 2 is a React and TypeScript frontend in an npm-workspaces monorepo. Package-specific instructions are in each package's `AGENTS.md`.

## Setup

Requires Node.js 26+ and npm 11.20+.

```sh
npm ci
```

## Build, test, and lint

Run these commands from the repository root:

```sh
npm run build
npm test
npm run typecheck
npm run lint
```

`npm run lint` applies ESLint fixes.

## Code structure

The project is a monorepo containing multiple projects in the `packages` directory.

- `packages/pxweb2` - Contains the main PXWEB2 frontend project within the monorepo. Uses components from the shared UI package.
- `packages/pxweb2-ui` - Contains the shared UI components for the PXWEB2 project within the monorepo.
- `packages/pxweb2-api-client` - Contains the generated API client for the PXWEB2 project within the monorepo.

## Conventions

- Write code in English and use translation keys for all languages.
- Use imperative, concise Conventional Commit messages.
- PR titles must use Conventional Commit prefixes, such as `feat:`, `fix:`, or `chore:`.
- All PRs must be merged with squash-and-merge.
- Keep changes focused and include relevant tests and documentation.
- Avoid unnecessary dependencies; justify and get approval for additions.

See [CONTRIBUTING.md](CONTRIBUTING.md) for contributor guidance and [MAINTAINERS.md](MAINTAINERS.md) for maintainer processes.

## Pointers

- [README.md](README.md) — project overview and main branch preview.
- [CONTRIBUTING.md](CONTRIBUTING.md) — contribution process and dependency guidance.
- [MAINTAINERS.md](MAINTAINERS.md) — maintainer processes and release guidance.
