import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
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
    tailwindcss(),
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
    rolldownOptions: {
      output: {
        // Split heavy vendor code into dedicated chunks so the main app
        // bundle stays small and each vendor chunk can be cached independently.
        codeSplitting: {
          groups: [
            {
              name: "vendor-react",
              test: /node_modules\/(react|react-dom)(\/|$)/,
            },
            {
              name: "vendor-router",
              test: /node_modules\/@tanstack\/react-router/,
            },
            { name: "vendor-aws", test: /node_modules\/@aws-sdk/ },
            { name: "vendor-icons", test: /node_modules\/lucide-react/ },
          ],
        },
      },
    },
  },
});
