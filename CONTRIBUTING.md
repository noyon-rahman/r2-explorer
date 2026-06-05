# Contributing to R2 Explorer

Thanks for taking the time to contribute! This document describes how to set up your environment, the project's coding conventions, and how to propose changes.

## Code of conduct

This project and everyone participating in it is governed by the [Code of Conduct](./CODE_OF_CONDUCT.md). By participating, you agree to uphold it.

## Quick links

- **Bug reports** &rarr; [Open a bug issue](https://github.com/noyonrahman-dev/r2-explorer/issues/new?template=bug_report.md)
- **Feature requests** &rarr; [Open a feature issue](https://github.com/noyonrahman-dev/r2-explorer/issues/new?template=feature_request.md)
- **Discussions** &rarr; [GitHub Discussions](https://github.com/noyonrahman-dev/r2-explorer/discussions)

## Development setup

You'll need:

- **Node.js 18+** (we recommend the most recent LTS)
- **npm 9+** (or pnpm / yarn / bun — pick one and stick with it)

Then:

```bash
git clone https://github.com/noyonrahman-dev/r2-explorer.git
cd r2-explorer
npm install
npm run dev
```

The dev server runs at `http://localhost:5173` and uses Vite's hot module reload.

### Useful scripts

| Script              | What it does                                          |
| ------------------- | ----------------------------------------------------- |
| `npm run dev`       | Start the Vite dev server                             |
| `npm run build`     | Type-check and build the production bundle            |
| `npm run preview`   | Serve the production build locally for sanity-testing |
| `npm run typecheck` | Run `tsc --noEmit` on the entire project              |
| `npm run lint`      | Same as `typecheck` (we use TS strictness as our lint) |

## Project structure

```
src/
├── components/        Reusable UI building blocks
│   ├── ui/            Buttons, inputs, modal, toast, etc.
│   ├── modals/        Feature-specific dialogs
│   └── layout/        Sidebar, top bars
├── context/           Cross-page React context (AppShell)
├── hooks/             Custom hooks (useBuckets, useFiles)
├── layouts/           Top-level route layouts
├── lib/               Pure modules: r2Client, storage, utils
├── pages/             Route components (one file per route)
├── types/             Shared TypeScript types
├── router.tsx         TanStack Router configuration
├── main.tsx           App entry point
└── index.css          Tailwind config + custom utilities
```

## Coding conventions

- **TypeScript strict mode** is on. Don't disable strictness; introduce `// eslint-disable-next-line` style escape hatches sparingly and explain why.
- Prefer **named exports** for everything except page components and the default-exported route components.
- Files are **PascalCase for React components** (`FileGrid.tsx`), **camelCase for everything else** (`useFiles.ts`, `r2Client.ts`).
- Keep R2/S3 logic in `src/lib/r2Client.ts`. UI components shouldn't import the AWS SDK directly.
- Tailwind utility classes are fine; for repeated patterns, add a `@layer components` rule in `src/index.css`.
- No new runtime dependencies without discussing them in an issue first — we deliberately keep the dependency tree small.

## Pull request process

1. **Fork and branch.** Create a topic branch from `main` (e.g. `feat/folder-tree`, `fix/upload-race`).
2. **Make focused commits.** One logical change per commit; descriptive messages.
3. **Run the type-check.** `npm run typecheck` must pass.
4. **Run a manual smoke test.** Verify the feature you're touching, plus a quick end-to-end (add a connection, upload a file, delete it).
5. **Open a PR** against `main`. Describe what you changed and why; include screenshots or recordings for UI changes.
6. **Address review feedback.** A maintainer will review and request changes; iterate as needed.

## Reporting security issues

Please do **not** file public GitHub issues for security vulnerabilities. Email the maintainers privately or use [GitHub's private vulnerability reporting](https://docs.github.com/en/code-security/security-advisories/guidance-on-reporting-and-writing/privately-reporting-a-security-vulnerability) for this repository instead.

## License

By contributing, you agree that your contributions will be licensed under the project's [MIT License](./LICENSE).
