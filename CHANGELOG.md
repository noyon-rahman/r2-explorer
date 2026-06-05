# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- **Recursive "Search everywhere" mode.** A new toggle in the toolbar walks the entire bucket prefix and streams matches as they're found instead of being limited to the current folder. Debounces while you type, can be cancelled mid-flight, and is capped at 5,000 matches as a safety net. The toolbar shows a live "Scanning bucket... 4,231 objects scanned · 12 matches" banner during the scan.
- **Quick filter chips** below the search box let you narrow the listing to images, video, audio, text/code, PDFs, or "other" with a single click. "All" clears the filter. Combines naturally with the search input and recursive mode.
- **Bulk copy / duplicate.** A new `Copy` action joins `Move` in the bulk action bar, plus a `Copy to...` item in every row's context menu. Same destination-picker UX as Move (input + quick-pick chips + preview list), but the originals stay where they are. Useful for "duplicate this folder before I refactor it" or cross-prefix backups.
- **Edit object metadata.** A new `Edit metadata` action in any file's context menu opens a modal with editable `Content-Type`, `Cache-Control`, `Content-Disposition`, `Content-Encoding`, and `Content-Language` fields, plus a key/value table for arbitrary `x-amz-meta-*` custom headers. Implemented via `CopyObject` with `MetadataDirective: REPLACE`, the canonical S3 way to mutate metadata in place.
- **Open in new tab.** A new context-menu and preview-modal action that generates a short-lived presigned URL and opens the file directly in a new browser tab.
- **Shift+click range select.** Click a checkbox, then Shift+click another - everything between gets selected. Standard Finder/Gmail pattern. Works in both list and grid views, respecting the current filter and sort.
- **Bucket switcher in the explorer header.** A compact dropdown next to the breadcrumb (and on mobile) lets you jump between connections without opening the sidebar.

### Changed

- The `useFiles` hook now exposes `kindFilter`, `recursive`, `recursiveProgress`, `selectionAnchor`, and `selectRange` to support the new features. Internal state for stale fetches and abortable scans was reorganized accordingly.
- The `Toolbar` API gained a fresh batch of props for filter chips, recursive search, and the new bulk Copy button.
- The DocsPage table of contents grew two new sections (`Search & filtering`, `Editing object metadata`); the Bulk operations and Browsing & navigation sections describe the new actions.

## [0.4.0] - 2026-05-30

### Added

- **Bulk move.** A new "Move" action joins Download / Delete in the bulk-action bar. Pick a destination prefix (text input + quick-pick chips for the bucket root and existing top-level folders), preview the first few items being moved, and watch a live progress bar as `moveEntries` copies + deletes each underlying object. Folders are moved recursively. Validation prevents moving a folder into itself or a descendant.
- **Storage usage stats per bucket.** Each connection card on the Connections page now has a "Compute" button that recursively scans the bucket and reports total objects, total bytes, top-level folder count, and a stacked breakdown of the top 5 file types by bytes. Scans stream progress, can be cancelled mid-flight, are cached in memory for the session, and are cleared when a connection is deleted or when "Clear local credentials" is used.
- **Keyboard shortcuts in the explorer.** `Ctrl`/`⌘`+`A` selects every visible item, `Esc` clears the selection, and `Delete`/`Backspace` opens the bulk-delete confirmation. The handler is no-op while any modal is open or while an editable element has focus.
- **Preview navigation.** The preview modal now flips between adjacent files in the current view: `←` / `→` arrow keys and floating chevron buttons over the preview stage. Buttons fade out at list ends; arrow keys are ignored while inputs/textareas are focused.
- **Image dimensions in preview metadata.** When previewing an image, the metadata grid gains a "Dimensions" cell showing the natural `width × height` once the image has loaded.
- **Selection size readout.** The bulk-action bar now reads "5 selected · 12.4 MB" instead of just "5 selected" — a quick at-a-glance total. Folders contribute a trailing "+" since their bytes need a recursive scan to know.
- **Export / import bucket connections.** New buttons at the top of the Connections page download a versioned JSON file containing every saved connection (including secrets — the file is meant for portability, with a "treat like a password" confirmation up front), and import that file later, with a coloured add / replace / skip diff preview before committing. Connections are matched by id first, then by `accountId + bucketName + accessKeyId`, so re-importing on a device that already has the same connection won't create duplicates.

### Changed

- The `useBuckets` hook gains an `importBuckets` action that merges incoming connections while preserving existing ids (so cached storage stats and connection-test status keep working).
- The DocsPage TOC has new entries for Storage usage stats and Backing up connections; the Bulk operations and Previewing files sections describe the new actions; the Keyboard shortcuts table grew to six rows.

## [0.3.2] - 2026-05-30

### Fixed

- **File previews now have a uniform size.** The preview modal used to size itself based on each image's natural dimensions (`max-h-[60vh] max-w-full object-contain`), so a small icon-sized PNG looked dramatically smaller than a 4K JPG. Every preview type — image, video, audio, text, PDF, and the no-preview fallback — now renders inside the same fixed-size "stage" (`h-[60vh]`, clamped to `min-h-[320px]` / `max-h-[640px]`). Images use `object-contain` so they scale down to fit without distortion; the box height stays constant.
- **Grid thumbnails are bulletproof.** Switched the thumbnail container to `relative + aspect-square + w-full` with absolutely-positioned children, fixing edge cases where Safari could fail to resolve `height: 100%` for flex items inside an `aspect-ratio` parent. Folder icons, file icons, image thumbnails, spinners, and error states all share the exact same square box now.

## [0.3.1] - 2026-05-30

### Changed

- **Switched to HTML5 browser history** (clean URLs like `/buckets` and `/docs/`) instead of hash routing (`/#/buckets`). Hash routing collided with in-page anchors on the docs page and caused malformed URLs (e.g. `/#/docs#overview`) plus stale state when navigating away.
- The DocsPage table of contents and the inline cross-reference now use a click handler with `scrollIntoView` instead of `<a href="#section-id">`. The URL stays stable while you read the docs, and the page works the same regardless of the routing strategy.
- Bucket links in the sidebar, home page, and connections page now pass `search={{ path: undefined }}` so switching between buckets always lands at the bucket root, never carries over the previous bucket's `?path=`.
- `setPrefix` in the Explorer page no longer spreads previous search params; it sets the `path` field directly, which keeps the URL clean and matches the route's typed search shape.
- Router config now has `scrollRestoration: true` so navigating between pages always lands at the top.

### Added

- **SPA fallback configs** for common static hosts so refreshing on a deep link works:
  - `public/_redirects` (Cloudflare Pages, Netlify)
  - `vercel.json` (Vercel)
  - `public/404.html` + receiver script in `index.html` (GitHub Pages, [spa-github-pages trick](https://github.com/rafgraph/spa-github-pages) by Rafael Pedicini, MIT)
- README section explaining each fallback option.

### Fixed

- **Route changes no longer leak previous URL fragments.** Visiting `/docs`, scrolling through the TOC, and then navigating to `/buckets` now lands at exactly `/buckets` with no leftover `#section-id` or other artifacts.

## [0.3.0] - 2026-05-30

### Added

- Multi-page navigation with TanStack Router (hash history, code-based routing).
- Grid view with lazy-loaded image thumbnails and list/grid toggle.
- Documentation page at `/docs`.
- Open-source repo files: LICENSE, CONTRIBUTING, CODE_OF_CONDUCT, SECURITY, GitHub templates, Dependabot, CI workflow.

## [0.1.0] - 2026-05-30

### Added

- Initial release. Multi-bucket support, list view, upload (drag-and-drop, multi-file, multipart), download (single + bulk zip), delete (single, bulk, recursive), rename, share via presigned URL, file preview (image / video / audio / text / PDF), folder creation, and toast notifications.
