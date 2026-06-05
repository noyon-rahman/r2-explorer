import { createFileRoute } from "@tanstack/react-router";
import { BucketsPage } from "@/components/pages/BucketsPage";

export const Route = createFileRoute("/buckets")({
  component: BucketsPage,
});
