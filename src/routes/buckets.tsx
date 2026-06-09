import { createFileRoute } from "@tanstack/react-router";
import { BucketsPage } from "@/components/pages/BucketsPage";

export const Route = createFileRoute("/buckets")({
  head: () => ({
    meta: [
      { title: "Connections · R2 Explorer" },
      {
        name: "description",
        content:
          "Manage your R2 bucket connections. All credentials are kept in your browser's local storage.",
      },
    ],
  }),
  component: BucketsPage,
});
