import { createFileRoute } from "@tanstack/react-router";
import { ExplorerPage } from "@/components/pages/ExplorerPage";

interface ExplorerSearch {
  /** The current prefix inside the bucket. Always ends with "/" or is empty. */
  path?: string;
}

export const Route = createFileRoute("/explorer/$bucketId")({
  component: ExplorerPage,
  validateSearch: (search: Record<string, unknown>): ExplorerSearch => ({
    path: typeof search.path === "string" ? search.path : undefined,
  }),
});
