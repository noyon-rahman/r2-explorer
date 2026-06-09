import { createFileRoute } from "@tanstack/react-router";
import { ExplorerPage } from "@/components/pages/ExplorerPage";
import { storage } from "@/lib/storage";

interface ExplorerSearch {
  /** The current prefix inside the bucket. Always ends with "/" or is empty. */
  path?: string;
}

export const Route = createFileRoute("/explorer/$bucketId")({
  loader: ({ params }) => {
    const bucket = storage
      .loadBuckets()
      .find((b) => b.id === params.bucketId);
    return { bucketName: bucket?.name ?? null };
  },
  head: ({ loaderData, match }) => {
    const bucketName = loaderData?.bucketName;
    const path =
      (match.search as ExplorerSearch | undefined)?.path?.replace(/\/$/, "") ||
      null;

    if (!bucketName) {
      return {
        meta: [
          { title: "Connection not found · R2 Explorer" },
          {
            name: "description",
            content:
              "The requested bucket connection was not found in this browser.",
          },
        ],
      };
    }

    const title = path
      ? `${path} · ${bucketName} · R2 Explorer`
      : `${bucketName} · R2 Explorer`;

    return {
      meta: [
        { title },
        {
          name: "description",
          content: path
            ? `Browse and manage files in ${path} inside ${bucketName}.`
            : `Browse and manage files in ${bucketName}.`,
        },
      ],
    };
  },
  component: ExplorerPage,
  validateSearch: (search: Record<string, unknown>): ExplorerSearch => ({
    path: typeof search.path === "string" ? search.path : undefined,
  }),
});
