import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "@/components/pages/HomePage";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "R2 Explorer" },
      {
        name: "description",
        content:
          "A fast, private, client-only file manager for Cloudflare R2.",
      },
    ],
  }),
  component: HomePage,
});
