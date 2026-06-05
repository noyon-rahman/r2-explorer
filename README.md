# R2 Explorer

A fast, private, **client-only** file explorer for [Cloudflare R2](https://developers.cloudflare.com/r2/). Manage your buckets, upload, download, share, and organize files — all from your browser. Credentials never leave your device.

[![CI](https://github.com/noyonrahman-dev/r2-explorer/actions/workflows/ci.yml/badge.svg)](https://github.com/noyonrahman-dev/r2-explorer/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](./CONTRIBUTING.md)

> [!NOTE]
> R2 Explorer is open source under the MIT license. Contributions are very welcome — see [CONTRIBUTING.md](./CONTRIBUTING.md).

## Features

- **Multi-page UI** powered by [TanStack Router](https://tanstack.com/router) with **file-based routing** — every folder, bucket, and the docs have a real, shareable URL, and the router devtools are wired up in development.
- **Light / Dark / System theme** with a segmented control in the sidebar. Your choice is remembered and applied with no flash on reload.
- **List _and_ grid views** with thumbnails for image files. Toggle in the toolbar; your choice is remembered.
- **Multiple buckets** — save, switch, edit, and "Test connection" before saving. **Connection status persists** across navigation and page reloads, with timestamps ("Reachable · 2m ago").
- **Browse & navigate** — prefix-based folder view with breadcrumbs, search, and sort.
- **Upload** — drag-and-drop, multi-file, full-folder uploads (structure preserved), automatic multipart for files ≥ 16 MB.
- **Download** — single file or **bulk-download** as a zip (folder selections are recursively expanded).
- **Delete** — single, bulk, and recursive folder delete.
- **Rename / move** — files and folders alike (copy + delete under the hood).
- **Share** — generate temporary presigned URLs with custom expiry, or use a configured public URL.
- **Preview** — images, video, audio, text, and PDF files.
- **Built-in documentation** at `/docs` covering setup, CORS, every feature, keyboard shortcuts, and FAQ.
- **Privacy first** — credentials live only in the browser's `localStorage`. No server, no telemetry.
- **Responsive** — works on phones, tablets, and desktops.

## Pages

- `/` — Welcome
- `/buckets` — Manage your saved R2 connections
- `/explorer/$bucketId?path=foo/bar/` — File explorer (URL-routed folders, real path, no hash)
- `/docs` — Step-by-step guide

## Quick start

You'll need **Node.js 18+**.

```bash
git clone https://github.com/noyonrahman-dev/r2-explorer.git
cd r2-explorer
npm install
npm run dev
```

Open <http://localhost:5173>. The TanStack Router Vite plugin will generate `src/routeTree.gen.ts` automatically on first run (and on every change to `src/routes/`).

To produce an optimized build:

```bash
npm run build
npm run preview
```

The production output is a fully static SPA in `dist/`. Host it on any static-file CDN (Cloudflare Pages, Netlify, Vercel, GitHub Pages, etc.).

The app uses **HTML5 browser history** for clean URLs (`/buckets`, `/docs/`, etc.). That means the host needs to fall back to `index.html` when a path doesn't match a real file. Config files for the most common hosts ship with the repo:

| Host                                | Config that ships with the repo                            |
| ----------------------------------- | ---------------------------------------------------------- |
| Cloudflare Pages, Netlify           | [`public/_redirects`](./public/_redirects)                 |
| Vercel                              | [`vercel.json`](./vercel.json)                             |
| GitHub Pages                        | [`public/404.html`](./public/404.html) + receiver script in `index.html` |
| Custom (nginx, S3 + CloudFront, …)  | Configure your host to serve `index.html` for any unknown path |

Vite's dev server handles SPA fallback automatically, so `npm run dev` just works.

> If you're deploying to GitHub Pages **under a subpath** (e.g. `https://you.github.io/r2-explorer/`), set Vite's `base` option in `vite.config.ts` to `"/r2-explorer/"` and bump `pathSegmentsToKeep` in `public/404.html` to `1`.

## Configuring an R2 bucket

The full setup walkthrough lives at `/docs` inside the running app. The short version:

1. **Create an R2 API token** with `Object Read & Write` for your bucket. See the [R2 docs](https://developers.cloudflare.com/r2/api/s3/tokens/).
2. **Configure CORS** on the bucket so this app's origin can reach it. Add a rule like:

   ```json
   [
     {
       "AllowedOrigins": [
         "http://localhost:5173",
         "https://your-deployed-app.example.com"
       ],
       "AllowedMethods": ["GET", "PUT", "POST", "DELETE", "HEAD"],
       "AllowedHeaders": ["*"],
       "ExposeHeaders": ["ETag"],
       "MaxAgeSeconds": 3600
     }
   ]
   ```

3. **Add the connection** in R2 Explorer (sidebar → `+`):
   - Connection name: anything you like
   - Account ID: from the R2 dashboard sidebar
   - Bucket name
   - Access Key ID + Secret Access Key
   - (optional) Public URL: your custom domain or `*.r2.dev` URL

   Click **Test connection** to verify before saving.

## Tech stack

- React 18 + TypeScript + Vite
- [TanStack Router](https://tanstack.com/router) **v1.95+** with file-based routing (`@tanstack/router-plugin/vite`) + devtools
- Tailwind CSS (light/dark with class strategy)
- AWS SDK v3 ([`@aws-sdk/client-s3`](https://www.npmjs.com/package/@aws-sdk/client-s3), [`@aws-sdk/s3-request-presigner`](https://www.npmjs.com/package/@aws-sdk/s3-request-presigner))
- [JSZip](https://stuk.github.io/jszip/) for client-side bulk-download archives
- [lucide-react](https://lucide.dev/) for icons

## Project structure

```
src/
├── components/
│   ├── ui/            Buttons, inputs, modal, toast, theme toggle, etc.
│   ├── modals/        Feature-specific dialogs (Upload, Rename, …)
│   ├── pages/         Page components (HomePage, BucketsPage, …)
│   └── layout/        Sidebar
├── context/           AppShell, Theme
├── hooks/             useBuckets, useFiles, useConnectionStatus
├── lib/               Pure modules: r2Client, storage, utils
├── routes/            File-based router definitions
│   ├── __root.tsx
│   ├── index.tsx
│   ├── buckets.tsx
│   ├── docs.tsx
│   └── explorer.$bucketId.tsx
├── types/             Shared TypeScript types
├── routeTree.gen.ts   Auto-generated by the TanStack plugin (gitignored)
├── main.tsx           App entry point
├── index.css          Tailwind config + small @layer components
└── vite-env.d.ts
```

## Privacy & security

- Credentials are kept in `localStorage` under the key `r2-explorer:buckets`. They never leave your browser.
- The app talks **directly** to `https://<account-id>.r2.cloudflarestorage.com` over HTTPS. There is no backend, no analytics, no telemetry.
- Use the **Clear local credentials** button in the sidebar to wipe every saved connection (and connection-status data) from this device.
- Treat R2 access keys like passwords — prefer narrowly scoped tokens (single bucket, minimum permissions).

See [SECURITY.md](./SECURITY.md) for the disclosure policy.

## Contributing

Bug reports, feature requests, and pull requests are very welcome.

- [CONTRIBUTING.md](./CONTRIBUTING.md) — how to set up, code conventions, PR process
- [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md)
- [Open issues](https://github.com/noyonrahman-dev/r2-explorer/issues)

## Limitations

- Bulk-zip downloads build the archive in browser memory — fine for hundreds of MB, may struggle for multi-GB jobs.
- Renames are copy + delete, so very large files / folders take time.
- R2 dashboard-only metadata (lifecycle rules, etc.) is not exposed by the S3 API and is out of scope.

## License

[MIT](./LICENSE) © R2 Explorer contributors
