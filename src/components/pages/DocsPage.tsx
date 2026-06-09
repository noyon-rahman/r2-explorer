/**
 * Documentation page. Renders a long-form guide split into sections, with
 * a sticky in-page table of contents that highlights the current section
 * via IntersectionObserver.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  Book,
  CheckCircle2,
  ChevronRight,
  Database,
  DownloadCloud,
  ExternalLink,
  Filter,
  Globe,
  HelpCircle,
  Image as ImageIcon,
  Info,
  Keyboard,
  Lock,
  Plus,
  Rocket,
  Settings,
  Share2,
  Shield,
  Upload,
} from "lucide-react";
import { Link } from "@tanstack/react-router";

import { useAppShell } from "@/context/AppShellContext";
import { Button } from "@/components/ui/Button";
import { GithubIcon } from "@/components/ui/GithubIcon";

interface Section {
  id: string;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
}

const SECTIONS: Section[] = [
  { id: "overview", title: "What is R2 Explorer?", icon: Book },
  { id: "quickstart", title: "Quickstart", icon: Rocket },
  { id: "create-token", title: "1. Create an R2 API token", icon: Shield },
  { id: "configure-cors", title: "2. Configure bucket CORS", icon: Settings },
  { id: "add-connection", title: "3. Add the connection", icon: Plus },
  { id: "feature-browse", title: "Browsing & navigation", icon: Database },
  { id: "feature-search", title: "Search & filtering", icon: Filter },
  { id: "feature-upload", title: "Uploading files & folders", icon: Upload },
  { id: "feature-preview", title: "Previewing files", icon: ImageIcon },
  { id: "feature-share", title: "Sharing files", icon: Share2 },
  { id: "feature-bulk", title: "Bulk operations", icon: CheckCircle2 },
  { id: "feature-metadata", title: "Editing object metadata", icon: Info },
  { id: "feature-stats", title: "Storage usage stats", icon: Activity },
  { id: "feature-backup", title: "Backing up connections", icon: DownloadCloud },
  { id: "shortcuts", title: "Keyboard shortcuts", icon: Keyboard },
  { id: "security", title: "Privacy & security", icon: Lock },
  { id: "faq", title: "FAQ & troubleshooting", icon: HelpCircle },
  { id: "contributing", title: "Contributing", icon: GithubIcon },
];

export function DocsPage() {
  const { openAddBucket } = useAppShell();
  const [active, setActive] = useState<string>(SECTIONS[0].id);

  // Highlight the section closest to the top of the viewport.
  useEffect(() => {
    const observers: IntersectionObserver[] = [];
    const visible = new Map<string, number>();

    const obs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            visible.set(e.target.id, e.intersectionRatio);
          } else {
            visible.delete(e.target.id);
          }
        }
        // Pick the section with the highest visible ratio; fallback to the
        // top-most one currently in the viewport.
        if (visible.size > 0) {
          let bestId = "";
          let bestRatio = -1;
          for (const [id, ratio] of visible) {
            if (ratio > bestRatio) {
              bestRatio = ratio;
              bestId = id;
            }
          }
          if (bestId) setActive(bestId);
        }
      },
      { rootMargin: "-20% 0px -60% 0px", threshold: [0, 0.25, 0.5, 1] },
    );

    for (const s of SECTIONS) {
      const node = document.getElementById(s.id);
      if (node) obs.observe(node);
    }
    observers.push(obs);
    return () => observers.forEach((o) => o.disconnect());
  }, []);

  // Programmatic scroll keeps the URL stable. Using `<a href="#id">` would
  // mutate the URL on every TOC click, polluting browser history and (under
  // hash routing) collide with the router's own hash usage. We render real
  // <button> elements so a11y and keyboard navigation still work cleanly.
  const scrollToSection = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "start" });
    // Move focus into the section for screen-reader users without inserting
    // a tab stop or changing the URL hash.
    const prevTabIndex = el.getAttribute("tabindex");
    el.setAttribute("tabindex", "-1");
    el.focus({ preventScroll: true });
    if (prevTabIndex === null) {
      // Restore after focus to keep the DOM clean.
      window.setTimeout(() => el.removeAttribute("tabindex"), 0);
    }
    setActive(id);
  }, []);

  const tocItems = useMemo(
    () =>
      SECTIONS.map((s) => (
        <button
          key={s.id}
          type="button"
          onClick={() => scrollToSection(s.id)}
          aria-current={active === s.id ? "true" : undefined}
          className={
            "flex w-full items-center gap-2 rounded px-2 py-1 text-left text-xs transition " +
            (active === s.id
              ? "bg-brand-50 font-medium text-brand-700 dark:bg-slate-800 dark:text-brand-300"
              : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100")
          }
        >
          <s.icon className="h-3.5 w-3.5 flex-shrink-0" />
          <span className="truncate">{s.title}</span>
        </button>
      )),
    [active, scrollToSection],
  );

  return (
    <div className="flex-1 overflow-auto">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 lg:grid-cols-[1fr_220px] lg:py-12">
        <article className="prose-slate min-w-0 space-y-10">
          <header>
            <p className="text-xs font-semibold uppercase tracking-wider text-brand-600 dark:text-brand-400">
              Documentation
            </p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 sm:text-4xl">
              R2 Explorer guide
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
              Everything you need to set up R2 Explorer, connect your buckets,
              and use every feature with confidence.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button onClick={openAddBucket}>
                <Plus className="h-4 w-4" />
                Add a connection
              </Button>
              <Link to="/" className="btn-secondary text-sm">
                Back to home
              </Link>
            </div>
          </header>

          <Section id="overview" icon={Book} title="What is R2 Explorer?">
            <p>
              <strong>R2 Explorer</strong> is a single-page web app that lets
              you browse, upload, download, share, and organize files in a{" "}
              <a
                href="https://developers.cloudflare.com/r2/"
                target="_blank"
                rel="noopener noreferrer"
                className="link-inline"
              >
                Cloudflare R2 bucket
              </a>{" "}
              — entirely from your browser. There is no server involved: the app
              talks directly to R2 over the S3-compatible API using credentials
              you store locally.
            </p>
            <Callout variant="info" title="Why client-only?">
              <ul className="list-disc space-y-1 pl-5 text-xs">
                <li>
                  <strong>Privacy.</strong> Your access keys never leave the
                  browser; we don&apos;t even have a server to forward them
                  through.
                </li>
                <li>
                  <strong>Performance.</strong> Uploads and downloads stream
                  straight between your browser and R2, with no middlebox in
                  between.
                </li>
                <li>
                  <strong>Portability.</strong> Host the static build on any
                  CDN, run it locally, or fork it. There&apos;s nothing to
                  deploy beyond a folder of static files.
                </li>
              </ul>
            </Callout>
          </Section>

          <Section id="quickstart" icon={Rocket} title="Quickstart">
            <ol className="list-decimal space-y-2 pl-5 text-sm">
              <li>
                Create an R2 API token with object read &amp; write access.
              </li>
              <li>Configure CORS on the bucket so this app can reach it.</li>
              <li>
                Click <em>Add connection</em>, paste your credentials, and start
                browsing.
              </li>
            </ol>
            <p className="mt-3 text-sm text-slate-500">
              Detailed steps for each are below.
            </p>
          </Section>

          <Section
            id="create-token"
            icon={Shield}
            title="1. Create an R2 API token"
          >
            <ol className="list-decimal space-y-2 pl-5 text-sm">
              <li>
                Go to the{" "}
                <a
                  className="link-inline"
                  href="https://dash.cloudflare.com/?to=/:account/r2/api-tokens"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  R2 API tokens page
                </a>{" "}
                in the Cloudflare dashboard.
              </li>
              <li>
                Click <em>Create API token</em>.
              </li>
              <li>
                Give the token a memorable name (e.g.{" "}
                <code>r2-explorer-readwrite</code>).
              </li>
              <li>
                For permissions, choose <strong>Object Read &amp; Write</strong>
                . Scope it to a single bucket whenever possible.
              </li>
              <li>
                Save the token. You&apos;ll see an{" "}
                <strong>Access Key ID</strong> and{" "}
                <strong>Secret Access Key</strong>. Copy both somewhere safe
                (the secret is shown only once).
              </li>
              <li>
                Note your <strong>Account ID</strong> — it&apos;s shown in the
                R2 dashboard sidebar.
              </li>
            </ol>
            <Callout variant="warn" title="Treat keys like passwords">
              R2 access keys can read and modify your bucket. Never paste them
              into chat, screenshots, or public configuration files.
            </Callout>
          </Section>

          <Section
            id="configure-cors"
            icon={Settings}
            title="2. Configure bucket CORS"
          >
            <p>
              Because the browser is calling R2 directly, the bucket must accept
              cross-origin requests from this app&apos;s URL. In the Cloudflare
              dashboard:
            </p>
            <ol className="list-decimal space-y-2 pl-5 text-sm">
              <li>
                Open <strong>R2</strong> → your bucket →{" "}
                <strong>Settings</strong>.
              </li>
              <li>
                Scroll to <strong>CORS Policy</strong> and edit the JSON. Use:
              </li>
            </ol>
            <CodeBlock
              code={`[
  {
    "AllowedOrigins": [
      "${
        typeof location !== "undefined"
          ? location.origin
          : "https://your-deployed-app.example.com"
      }"
    ],
    "AllowedMethods": ["GET", "PUT", "POST", "DELETE", "HEAD"],
    "AllowedHeaders": ["*"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3600
  }
]`}
            />
            <p className="text-sm">
              Add every origin you plan to use the app from (local dev,
              production deploy, etc.) — or use{" "}
              <code className="rounded bg-slate-100 px-1">"*"</code> if you
              don&apos;t care about origin restrictions (the credentials still
              control who can act).
            </p>
          </Section>

          <Section
            id="add-connection"
            icon={Plus}
            title="3. Add the connection"
          >
            <ol className="list-decimal space-y-2 pl-5 text-sm">
              <li>
                Click <em>Add connection</em> in the sidebar (or{" "}
                <Link to="/buckets" className="link-inline">
                  go to Connections
                </Link>
                ).
              </li>
              <li>
                Fill in:
                <ul className="ml-4 mt-1 list-disc space-y-0.5 text-xs">
                  <li>
                    <strong>Connection name</strong> — anything you&apos;ll
                    recognize.
                  </li>
                  <li>
                    <strong>Account ID</strong> — from the R2 dashboard.
                  </li>
                  <li>
                    <strong>Bucket name</strong>.
                  </li>
                  <li>
                    <strong>Access Key ID</strong> &amp;{" "}
                    <strong>Secret Access Key</strong>.
                  </li>
                  <li>
                    <strong>Public URL</strong> (optional) — your custom domain
                    or <code>r2.dev</code> URL, used to generate one-click
                    public links when sharing files.
                  </li>
                </ul>
              </li>
              <li>
                Click <em>Test connection</em>. You should see a green{" "}
                <em>Connection successful</em> toast.
              </li>
              <li>
                Save. The connection is now stored in <code>localStorage</code>{" "}
                — only on this device, only in this browser.
              </li>
            </ol>
          </Section>

          <Section
            id="feature-browse"
            icon={Database}
            title="Browsing & navigation"
          >
            <p>
              The explorer treats forward slashes in object keys as folders,
              just like the Cloudflare dashboard. Use the breadcrumb to jump up,
              the sidebar to switch between buckets, and the search bar to
              filter the current folder.
            </p>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
              <li>
                URLs are real: every folder has its own URL like{" "}
                <code>/explorer/&lt;id&gt;?path=images/2024/</code>. Bookmark or
                share folders directly.
              </li>
              <li>
                Use the <strong>list/grid</strong> toggle in the toolbar to
                switch view modes. Your choice is remembered between sessions.
              </li>
              <li>
                Click any column header to sort by name, size, or modified date.
              </li>
              <li>
                Use the bucket switcher next to the breadcrumb (or the sidebar)
                to jump between connections instantly.
              </li>
              <li>
                Press <kbd>/</kbd> anywhere to focus the search box.
              </li>
            </ul>
          </Section>

          <Section id="feature-search" icon={Filter} title="Search & filtering">
            <p>
              The search input filters the names of items in the current folder
              by default. Two extras turn it into a power tool:
            </p>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
              <li>
                <strong>File-type chips</strong> below the search box let you
                narrow the listing to just images, videos, audio, text/code,
                PDFs, or "other". Click <em>All</em> to clear the filter.
              </li>
              <li>
                <strong>Search everywhere</strong> (
                <Globe className="inline-block h-3 w-3 align-text-bottom" />)
                walks the entire bucket prefix and streams matches as they're
                found. Useful for "I know I have a PDF named contract
                somewhere&mdash;where is it?" workflows. The scan can be
                cancelled mid-flight, debounces while you type, and is capped at
                5,000 matches as a safety net.
              </li>
            </ul>
          </Section>

          <Section
            id="feature-upload"
            icon={Upload}
            title="Uploading files & folders"
          >
            <ul className="list-disc space-y-1 pl-5 text-sm">
              <li>
                <strong>Drag-and-drop</strong> files from your desktop onto the
                file list area to start an upload.
              </li>
              <li>
                Click <em>Upload</em> to pick multiple files, or{" "}
                <em>Upload folder</em> to pick a directory — its full structure
                will be preserved.
              </li>
              <li>
                Files of <strong>16 MB or larger</strong> are automatically
                uploaded with multipart upload (8 MB chunks) for resilience and
                speed.
              </li>
              <li>
                Up to three files transfer concurrently. Each row shows per-file
                progress; the bar at the top tracks total bytes completed.
              </li>
              <li>
                Failed files show their error inline so you can retry just the
                offending uploads.
              </li>
            </ul>
          </Section>

          <Section
            id="feature-preview"
            icon={ImageIcon}
            title="Previewing files"
          >
            <p>
              Click a file (or use the <em>Preview</em> menu action) to open the
              preview panel. Supported formats include:
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
              <li>
                <strong>Images</strong> — png, jpg, jpeg, gif, webp, svg, avif,
                bmp, ico
              </li>
              <li>
                <strong>Video</strong> — mp4, webm, ogg, mov, m4v
              </li>
              <li>
                <strong>Audio</strong> — mp3, wav, flac, aac, m4a
              </li>
              <li>
                <strong>Text/code</strong> — anything textual, up to 256 KB
              </li>
              <li>
                <strong>PDF</strong> — embedded via a presigned URL
              </li>
            </ul>
            <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
              Larger text files and unknown types fall back to a download
              prompt.
            </p>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
              <li>
                Every preview type renders inside the same fixed-size stage, so
                a small icon-sized PNG and a 4K JPG look the same shape.
              </li>
              <li>
                For images, the metadata grid shows{" "}
                <strong>natural width × height</strong> alongside Size and Type.
              </li>
              <li>
                Use <kbd>←</kbd> and <kbd>→</kbd> (or the floating chevron
                buttons) to flip through the other files in the current view
                without closing the preview.
              </li>
            </ul>
          </Section>

          <Section id="feature-share" icon={Share2} title="Sharing files">
            <p>R2 Explorer can generate two kinds of shareable links:</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
              <li>
                <strong>Presigned URLs</strong> — temporary, signed download
                links you can send to anyone. Pick an expiry (15 min, 1 hour, 1
                day, 7 days) and copy the link with one click.
              </li>
              <li>
                <strong>Public URLs</strong> — if you connected the bucket to a
                custom domain or <code>r2.dev</code> URL, paste it as the{" "}
                <em>Public URL</em> when adding the connection. The Share dialog
                will then offer a permanent public link too.
              </li>
            </ul>
          </Section>

          <Section
            id="feature-bulk"
            icon={CheckCircle2}
            title="Bulk operations"
          >
            <ul className="list-disc space-y-1 pl-5 text-sm">
              <li>
                Click the checkbox in the top-left of the list (or in the
                top-left of any grid card) to select an item.{" "}
                <strong>Shift+click</strong> a checkbox to select every item
                between it and the previous click - the standard finder / gmail
                "range select" pattern.
              </li>
              <li>
                Press <kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>A</kbd> to select all
                visible items, <kbd>Esc</kbd> to clear the selection, and{" "}
                <kbd>Delete</kbd> to delete the current selection.
              </li>
              <li>
                The bulk action bar shows{" "}
                <strong>how many items and their total size</strong> are
                selected. From there you can:
                <ul className="ml-4 mt-1 list-disc text-xs">
                  <li>
                    <strong>Download</strong> &mdash; multiple files are zipped
                    client-side; folders are expanded recursively.
                  </li>
                  <li>
                    <strong>Copy</strong> &mdash; duplicate the selection into a
                    destination folder. Originals stay put.
                  </li>
                  <li>
                    <strong>Move</strong> &mdash; pick a destination folder and
                    the selected files (and folders, recursively) are relocated.
                  </li>
                  <li>
                    <strong>Delete</strong> &mdash; destructive, with a
                    confirmation dialog. Folders are deleted recursively.
                  </li>
                </ul>
              </li>
            </ul>
          </Section>

          <Section
            id="feature-metadata"
            icon={Info}
            title="Editing object metadata"
          >
            <p>
              Use the <em>Edit metadata</em> action in any file&apos;s context
              menu to view and change the HTTP response headers R2 will return
              when the object is fetched.
            </p>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
              <li>
                <strong>Content-Type</strong> &mdash; useful when an upload got
                the wrong MIME type.
              </li>
              <li>
                <strong>Cache-Control</strong> &mdash; tune how long browsers
                and CDNs cache the file (e.g.{" "}
                <code>public, max-age=31536000, immutable</code>).
              </li>
              <li>
                <strong>Content-Disposition</strong> &mdash; force download vs.
                inline display, override filename.
              </li>
              <li>
                <strong>Content-Encoding</strong>,{" "}
                <strong>Content-Language</strong> &mdash; for pre-compressed
                assets and i18n.
              </li>
              <li>
                <strong>
                  Custom <code>x-amz-meta-*</code> headers
                </strong>{" "}
                &mdash; key/value pairs you control.
              </li>
            </ul>
            <Callout variant="info" title="How it actually saves">
              S3 / R2 don&apos;t expose a direct edit-metadata API. Saving
              issues a <code>CopyObject</code> over the same key with{" "}
              <code>MetadataDirective: REPLACE</code>, which atomically replaces
              every header while preserving the body. The ETag will change after
              saving.
            </Callout>
          </Section>

          <Section
            id="feature-stats"
            icon={Activity}
            title="Storage usage stats"
          >
            <p>
              Each connection card on the{" "}
              <Link to="/buckets" className="link-inline">
                Connections page
              </Link>{" "}
              has a <em>Compute</em> button that recursively scans the bucket
              and shows total objects, total size, the count of immediate
              top-level folders, and a stacked breakdown of the top 5 file types
              by bytes.
            </p>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
              <li>
                Scans stream progress while running. Click <kbd>×</kbd> to
                cancel; partial results are kept and can be refreshed later.
              </li>
              <li>
                Results are cached in memory for the rest of the session, so
                navigating away and back doesn&apos;t kick off a fresh scan.
              </li>
              <li>
                For very large buckets the scan can take a while (R2 lists 1000
                objects per request). Stats are intentionally opt-in.
              </li>
            </ul>
          </Section>

          <Section
            id="feature-backup"
            icon={DownloadCloud}
            title="Backing up connections"
          >
            <p>
              Use the <em>Export</em> and <em>Import</em> buttons at the top of
              the Connections page to move every saved connection between
              browsers or devices.
            </p>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
              <li>
                <strong>Export</strong> downloads a versioned JSON file
                containing every connection, including its access keys. R2
                Explorer asks for confirmation first since the file is
                sensitive.
              </li>
              <li>
                <strong>Import</strong> reads a previously-exported file, shows
                a coloured diff (add / replace / skip), and only commits the
                merge after you confirm.
              </li>
              <li>
                Connections are matched by id first, then by the same account-id
                + bucket-name + access-key pair, so re-importing on a device
                that already has a connection won&apos;t create duplicates.
              </li>
            </ul>
            <Callout
              variant="warn"
              title="Treat the export file like a password"
            >
              The JSON contains your R2 access keys in plain text. Store it in a
              password manager or encrypted vault, and delete the download once
              it&apos;s served its purpose.
            </Callout>
          </Section>

          <Section id="shortcuts" icon={Keyboard} title="Keyboard shortcuts">
            <table className="mt-2 w-full text-sm">
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                <Shortcut keyLabel="/" description="Focus search" />
                <Shortcut
                  keyLabel="Ctrl / ⌘ + A"
                  description="Select every visible item in the explorer"
                />
                <Shortcut
                  keyLabel="Shift + click"
                  description="Range-select - extend selection from the previous click"
                />
                <Shortcut
                  keyLabel="Esc"
                  description="Clear the selection - or close the open dialog"
                />
                <Shortcut
                  keyLabel="Delete / Backspace"
                  description="Delete the current selection (with confirmation)"
                />
                <Shortcut
                  keyLabel="← / →"
                  description="In the preview, jump to the previous / next file"
                />
                <Shortcut
                  keyLabel="Enter"
                  description="Confirm in dialogs (upload, rename, create folder, move, copy)"
                />
              </tbody>
            </table>
          </Section>

          <Section id="security" icon={Lock} title="Privacy & security">
            <ul className="list-disc space-y-1 pl-5 text-sm">
              <li>
                Credentials are written to <code>localStorage</code> under the{" "}
                <code>r2-explorer:buckets</code> key. They are never sent to
                anyone except R2 itself.
              </li>
              <li>
                The app uses path-style addressing (
                <code>
                  https://&lt;account&gt;.r2.cloudflarestorage.com/&lt;bucket&gt;/&lt;key&gt;
                </code>
                ) for maximum CORS reliability.
              </li>
              <li>
                Use the <strong>Clear local credentials</strong> button at the
                bottom of the sidebar to wipe every saved connection from this
                browser.
              </li>
              <li>
                Prefer narrow tokens — one bucket, the minimum permissions you
                need. Rotate keys regularly.
              </li>
            </ul>
          </Section>

          <Section id="faq" icon={HelpCircle} title="FAQ & troubleshooting">
            <Faq question="I get a CORS error in the console.">
              The bucket&apos;s CORS policy doesn&apos;t include this app&apos;s
              origin. Re-check{" "}
              <button
                type="button"
                className="link-inline cursor-pointer bg-transparent p-0"
                onClick={() => scrollToSection("configure-cors")}
              >
                Configure bucket CORS
              </button>
              . Cloudflare CORS changes can take a moment to propagate.
            </Faq>
            <Faq question='Test connection says "SignatureDoesNotMatch".'>
              The Access Key ID or Secret Access Key was copied incorrectly.
              Re-copy both from the Cloudflare token detail page (the secret is
              only shown once — generate a new one if needed).
            </Faq>
            <Faq question="Bulk download stops responding for huge folders.">
              Bulk download builds the zip in browser memory, so very large
              archives can run out of RAM on low-memory devices. Download files
              individually, or limit the selection.
            </Faq>
            <Faq question="Renaming a folder takes a long time.">
              R2/S3 has no native rename — every object under the prefix is
              copied to the new prefix and then deleted. The duration scales
              with the number of objects and total bytes.
            </Faq>
            <Faq question="Where does my data go after I clear local credentials?">
              Only the credentials stored in your browser are cleared. The
              objects in R2 are untouched.
            </Faq>
          </Section>

          <Section id="contributing" icon={GithubIcon} title="Contributing">
            <p>
              R2 Explorer is open source under the MIT license. Bug reports,
              feature requests, and pull requests are very welcome.
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
              <li>
                <a
                  className="link-inline"
                  href="https://github.com/noyonalways/r2-explorer"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Source on GitHub
                </a>
              </li>
              <li>
                <a
                  className="link-inline"
                  href="https://github.com/noyonalways/r2-explorer/issues/new/choose"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  File an issue
                </a>
              </li>
              <li>
                <a
                  className="link-inline"
                  href="https://github.com/noyonalways/r2-explorer/blob/main/CONTRIBUTING.md"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Contributing guide
                </a>
              </li>
            </ul>
          </Section>
        </article>

        <aside className="hidden lg:block">
          <nav className="sticky top-4" aria-label="Table of contents">
            <p className="mb-2 px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              On this page
            </p>
            <div className="space-y-0.5">{tocItems}</div>
            <a
              className="mt-4 flex items-center gap-1.5 px-2 text-[11px] text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
              href="https://github.com/noyonalways/r2-explorer"
              target="_blank"
              rel="noopener noreferrer"
            >
              <ExternalLink className="h-3 w-3" />
              View on GitHub
            </a>
          </nav>
        </aside>
      </div>
    </div>
  );
}

function Section({
  id,
  title,
  icon: Icon,
  children,
}: {
  id: string;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-6">
      <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
        <Icon className="h-5 w-5 text-brand-600 dark:text-brand-400" />
        {title}
      </h2>
      <div className="mt-3 space-y-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
        {children}
      </div>
    </section>
  );
}

function CodeBlock({ code }: { code: string }) {
  return (
    <pre className="scrollbar-thin overflow-x-auto rounded-lg bg-slate-900 p-3 text-[12px] leading-relaxed text-slate-100 dark:bg-slate-950 dark:ring-1 dark:ring-slate-800">
      <code>{code}</code>
    </pre>
  );
}

function Callout({
  title,
  variant,
  children,
}: {
  title: string;
  variant: "info" | "warn";
  children: React.ReactNode;
}) {
  const styles =
    variant === "warn"
      ? "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
        : "border-brand-200 bg-brand-50 text-brand-900 dark:border-brand-900/60 dark:bg-brand-900/40 dark:text-brand-100";
    return (
    <div className={"rounded-lg border p-3 text-sm " + styles}>
      <p className="text-xs font-semibold uppercase tracking-wider">{title}</p>
      <div className="mt-1">{children}</div>
    </div>
  );
}

function Shortcut({
  keyLabel,
  description,
}: {
  keyLabel: string;
  description: string;
}) {
  return (
    <tr>
      <td className="py-2 pr-4 align-top">
        <kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] text-slate-700 shadow-[inset_0_-1px_0_rgba(0,0,0,0.05)] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:shadow-[inset_0_-1px_0_rgba(0,0,0,0.5)]">
          {keyLabel}
        </kbd>
      </td>
      <td className="py-2 align-top text-slate-700 dark:text-slate-300">
        {description}
      </td>
    </tr>
  );
}

function Faq({
  question,
  children,
}: {
  question: string;
  children: React.ReactNode;
}) {
  return (
    <details className="group rounded-md border border-slate-200 bg-white p-3 [&[open]]:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:[&[open]]:bg-slate-800/40">
      <summary className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-800 [&::-webkit-details-marker]:hidden dark:text-slate-100">
        <ChevronRight className="h-3.5 w-3.5 text-slate-400 transition-transform group-open:rotate-90 dark:text-slate-500" />
        {question}
      </summary>
      <div className="mt-2 pl-5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
        {children}
      </div>
    </details>
  );
}
