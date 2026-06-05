import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { TanStackRouterVite } from "@tanstack/router-plugin/vite";
import path from "node:path";

// https://vitejs.dev/config/
export default defineConfig({
  // The TanStack Router plugin watches `src/routes/` and regenerates the
  // typed route tree (`src/routeTree.gen.ts`). It MUST come before the React
  // plugin so the generated file is available when React tooling runs.
  plugins: [
    TanStackRouterVite({
      routesDirectory: "./src/routes",
      generatedRouteTree: "./src/routeTree.gen.ts",
      autoCodeSplitting: true,
    }),
    react(),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    port: 5173,
  },
  build: {
    rollupOptions: {
      output: {
        // Split heavy vendor code into dedicated chunks so the main app
        // bundle stays small and each vendor chunk can be cached independently.
        manualChunks: {
          "vendor-react": ["react", "react-dom"],
          "vendor-router": ["@tanstack/react-router"],
          "vendor-aws": [
            "@aws-sdk/client-s3",
            "@aws-sdk/s3-request-presigner",
          ],
          "vendor-icons": ["lucide-react"],
        },
      },
    },
  },
});
