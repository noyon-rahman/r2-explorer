import { createFileRoute } from "@tanstack/react-router";
import { DocsPage } from "@/components/pages/DocsPage";

export const Route = createFileRoute("/docs")({
  head: () => ({
    meta: [
      { title: "Documentation · R2 Explorer" },
      {
        name: "description",
        content:
          "Everything you need to set up R2 Explorer, connect your buckets, and use every feature with confidence.",
      },
    ],
  }),
  component: DocsPage,
});
