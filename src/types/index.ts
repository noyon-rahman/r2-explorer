// Core types used across the application.

export interface BucketCredentials {
  /** Stable identifier (uuid). */
  id: string;
  /** A friendly name for the connection, e.g. "Production assets". */
  name: string;
  /** Cloudflare account ID (the subdomain in the R2 endpoint). */
  accountId: string;
  /** R2 access key id. */
  accessKeyId: string;
  /** R2 secret access key. */
  secretAccessKey: string;
  /** Bucket name. */
  bucketName: string;
  /**
   * Optional public base URL (custom domain or r2.dev) used when generating
   * shareable links for public buckets. Optional.
   */
  publicBaseUrl?: string;
  /** ISO timestamp the connection was created. */
  createdAt: string;
}

export interface AppSettings {
  /** ID of the currently active bucket connection. */
  activeBucketId: string | null;
}

/** A logical entry in the explorer - either a folder (prefix) or an object. */
export type ExplorerEntry = FolderEntry | FileEntry;

export interface FolderEntry {
  type: "folder";
  /** Full key prefix ending in "/" (e.g. "images/2024/"). */
  key: string;
  /** Just the folder name without the trailing slash. */
  name: string;
}

export interface FileEntry {
  type: "file";
  /** Full object key. */
  key: string;
  /** File name (last segment of the key). */
  name: string;
  size: number;
  lastModified?: Date;
  etag?: string;
}

export type SortKey = "name" | "size" | "lastModified";
export type SortOrder = "asc" | "desc";

export interface SortConfig {
  key: SortKey;
  order: SortOrder;
}

export type ViewMode = "list" | "grid";

/**
 * Quick-filter chip values shown beneath the search box.
 * "all" = no kind filter; the others narrow to a single FileKind from
 * `lib/utils.ts`. Folders are always shown unless searching recursively.
 */
export type KindFilter = "all" | "image" | "video" | "audio" | "text" | "pdf" | "other";

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant: "default" | "success" | "error" | "warning";
}

export interface UploadTask {
  id: string;
  fileName: string;
  size: number;
  progress: number;
  status: "queued" | "uploading" | "done" | "error";
  error?: string;
}
