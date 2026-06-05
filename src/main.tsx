import React from "react";
import ReactDOM from "react-dom/client";
import {
  createBrowserHistory,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";

import { ToastProvider } from "@/components/ui/Toast";
import { ThemeProvider } from "@/context/ThemeContext";
import { routeTree } from "@/routeTree.gen";

import "@/index.css";

// HTML5 History API for clean, modern URLs (e.g. `/buckets`, not `/#/buckets`).
//
// IMPORTANT: this requires the static host to fall back to `index.html` for
// any unknown path. We ship config for the common hosts:
//   - Cloudflare Pages / Netlify: `public/_redirects`
//   - Vercel:                     `vercel.json`
//   - GitHub Pages:               `public/404.html` (spa-redirect trick)
// Vite's dev server handles this automatically.
const router = createRouter({
  routeTree,
  history: createBrowserHistory(),
  defaultPreload: "intent",
  // Scroll to the top of the page on navigation (avoids carrying scroll
  // position from a long page like /docs into a short page like /buckets).
  scrollRestoration: true,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ThemeProvider>
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>
    </ThemeProvider>
  </React.StrictMode>,
);
