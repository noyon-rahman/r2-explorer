import {
  S3Client,
  ListObjectsV2Command,
  HeadObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  DeleteObjectCommand,
  DeleteObjectsCommand,
  CopyObjectCommand,
  CreateMultipartUploadCommand,
  UploadPartCommand,
  CompleteMultipartUploadCommand,
  AbortMultipartUploadCommand,
  ListBucketsCommand,
  GetBucketLocationCommand,
  type _Object,
  type CommonPrefix,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

import type {
  BucketCredentials,
  ExplorerEntry,
  FileEntry,
  FolderEntry,
} from "@/types";

/** A single chunk used in multipart uploads. 5 MB is the S3 minimum. */
const MULTIPART_CHUNK_SIZE = 8 * 1024 * 1024; // 8 MB
const MULTIPART_THRESHOLD = 16 * 1024 * 1024; // 16 MB

/** Build an S3Client configured for Cloudflare R2. */
export function createR2Client(creds: BucketCredentials): S3Client {
  return new S3Client({
    region: "auto",
    endpoint: `https://${creds.accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: creds.accessKeyId,
      secretAccessKey: creds.secretAccessKey,
    },
    // R2 supports the virtual-hosted style; path-style is not strictly
    // required, but it's broadly compatible and simpler with custom endpoints.
    forcePathStyle: true,
  });
}

export interface ListResult {
  entries: ExplorerEntry[];
  /** Total object count under this prefix (page only). */
  fileCount: number;
  /** Continuation token (undefined when no more pages). */
  continuationToken?: string;
}

/** List a single page of entries under a prefix. */
export async function listEntries(
  client: S3Client,
  bucket: string,
  prefix: string,
  continuationToken?: string,
): Promise<ListResult> {
  const res = await client.send(
    new ListObjectsV2Command({
      Bucket: bucket,
      Prefix: prefix,
      Delimiter: "/",
      ContinuationToken: continuationToken,
      MaxKeys: 1000,
    }),
  );

  const folders: FolderEntry[] = (res.CommonPrefixes ?? [])
    .map((p: CommonPrefix) => p.Prefix)
    .filter((p): p is string => Boolean(p))
    .map((key) => {
      const trimmed = key.endsWith("/") ? key.slice(0, -1) : key;
      const idx = trimmed.lastIndexOf("/");
      const name = idx < 0 ? trimmed : trimmed.slice(idx + 1);
      return { type: "folder" as const, key, name };
    });

  const files: FileEntry[] = (res.Contents ?? [])
    .filter((o: _Object) => Boolean(o.Key))
    // Skip the placeholder object that represents the folder itself.
    .filter((o) => o.Key !== prefix)
    .map((o) => {
      const key = o.Key as string;
      const idx = key.lastIndexOf("/");
      const name = idx < 0 ? key : key.slice(idx + 1);
      return {
        type: "file" as const,
        key,
        name,
        size: o.Size ?? 0,
        lastModified: o.LastModified,
        etag: o.ETag,
      };
    })
    // Hide empty folder marker objects (key ends in "/").
    .filter((f) => !f.key.endsWith("/"));

  return {
    entries: [...folders, ...files],
    fileCount: files.length,
    continuationToken: res.IsTruncated ? res.NextContinuationToken : undefined,
  };
}

/** List every entry under a prefix (handles pagination). */
export async function listAllEntries(
  client: S3Client,
  bucket: string,
  prefix: string,
): Promise<ExplorerEntry[]> {
  const out: ExplorerEntry[] = [];
  let token: string | undefined;
  do {
    const page = await listEntries(client, bucket, prefix, token);
    out.push(...page.entries);
    token = page.continuationToken;
  } while (token);
  return out;
}

/** Recursively list every file (no folder entries) under a prefix. */
export async function listAllFilesRecursive(
  client: S3Client,
  bucket: string,
  prefix: string,
): Promise<FileEntry[]> {
  const files: FileEntry[] = [];
  let token: string | undefined;
  do {
    const res = await client.send(
      new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: prefix,
        ContinuationToken: token,
        MaxKeys: 1000,
      }),
    );
    for (const o of res.Contents ?? []) {
      if (!o.Key || o.Key.endsWith("/")) continue;
      const idx = o.Key.lastIndexOf("/");
      files.push({
        type: "file",
        key: o.Key,
        name: idx < 0 ? o.Key : o.Key.slice(idx + 1),
        size: o.Size ?? 0,
        lastModified: o.LastModified,
        etag: o.ETag,
      });
    }
    token = res.IsTruncated ? res.NextContinuationToken : undefined;
  } while (token);
  return files;
}

/** Create an empty folder (a 0-byte object whose key ends in "/"). */
export async function createFolder(
  client: S3Client,
  bucket: string,
  key: string,
): Promise<void> {
  const folderKey = key.endsWith("/") ? key : key + "/";
  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: folderKey,
      Body: new Uint8Array(0),
    }),
  );
}

/** Delete a single object. */
export async function deleteObject(
  client: S3Client,
  bucket: string,
  key: string,
): Promise<void> {
  await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
}

/** Bulk delete: chunked into batches of 1000. */
export async function deleteObjects(
  client: S3Client,
  bucket: string,
  keys: string[],
): Promise<void> {
  for (let i = 0; i < keys.length; i += 1000) {
    const batch = keys.slice(i, i + 1000);
    await client.send(
      new DeleteObjectsCommand({
        Bucket: bucket,
        Delete: { Objects: batch.map((Key) => ({ Key })), Quiet: true },
      }),
    );
  }
}

/** Recursively delete a "folder" (every object sharing the prefix). */
export async function deleteFolderRecursive(
  client: S3Client,
  bucket: string,
  prefix: string,
): Promise<number> {
  let token: string | undefined;
  let total = 0;
  do {
    const res = await client.send(
      new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: prefix,
        ContinuationToken: token,
        MaxKeys: 1000,
      }),
    );
    const keys = (res.Contents ?? [])
      .map((o) => o.Key)
      .filter((k): k is string => Boolean(k));
    if (keys.length > 0) {
      await client.send(
        new DeleteObjectsCommand({
          Bucket: bucket,
          Delete: { Objects: keys.map((Key) => ({ Key })), Quiet: true },
        }),
      );
      total += keys.length;
    }
    token = res.IsTruncated ? res.NextContinuationToken : undefined;
  } while (token);

  // Clean up the placeholder object too if it survived (it should be in the
  // list above, but just in case).
  try {
    await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: prefix }));
  } catch {
    // ignore
  }
  return total;
}

/** Copy an object to a new key. Used as the building block for renames. */
export async function copyObject(
  client: S3Client,
  bucket: string,
  fromKey: string,
  toKey: string,
): Promise<void> {
  await client.send(
    new CopyObjectCommand({
      Bucket: bucket,
      Key: toKey,
      CopySource: encodeURI(`${bucket}/${fromKey}`),
    }),
  );
}

/** Rename / move a single object via copy + delete. */
export async function renameObject(
  client: S3Client,
  bucket: string,
  fromKey: string,
  toKey: string,
): Promise<void> {
  if (fromKey === toKey) return;
  await copyObject(client, bucket, fromKey, toKey);
  await deleteObject(client, bucket, fromKey);
}

/** Rename / move a "folder" by copying every object under the prefix. */
export async function renameFolder(
  client: S3Client,
  bucket: string,
  fromPrefix: string,
  toPrefix: string,
): Promise<void> {
  const from = fromPrefix.endsWith("/") ? fromPrefix : fromPrefix + "/";
  const to = toPrefix.endsWith("/") ? toPrefix : toPrefix + "/";
  if (from === to) return;
  let token: string | undefined;
  const allKeys: string[] = [];
  do {
    const res = await client.send(
      new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: from,
        ContinuationToken: token,
        MaxKeys: 1000,
      }),
    );
    for (const o of res.Contents ?? []) {
      if (!o.Key) continue;
      const target = to + o.Key.slice(from.length);
      await copyObject(client, bucket, o.Key, target);
      allKeys.push(o.Key);
    }
    token = res.IsTruncated ? res.NextContinuationToken : undefined;
  } while (token);
  if (allKeys.length > 0) {
    await deleteObjects(client, bucket, allKeys);
  }
}

/** Get a presigned GET URL for downloads / sharing. */
export async function getPresignedDownloadUrl(
  client: S3Client,
  bucket: string,
  key: string,
  expiresIn = 3600,
): Promise<string> {
  return getSignedUrl(
    client,
    new GetObjectCommand({ Bucket: bucket, Key: key }),
    { expiresIn },
  );
}

/** HEAD an object for metadata (size, content-type, etc.). */
export async function headObject(
  client: S3Client,
  bucket: string,
  key: string,
) {
  return client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
}

/** Download an object's body as a Blob (for previews / bulk-download). */
export async function getObjectBlob(
  client: S3Client,
  bucket: string,
  key: string,
): Promise<Blob> {
  const res = await client.send(
    new GetObjectCommand({ Bucket: bucket, Key: key }),
  );
  if (!res.Body) return new Blob();
  // Body is a ReadableStream<Uint8Array> in browsers.
  const stream = res.Body as ReadableStream<Uint8Array>;
  const response = new Response(stream);
  return await response.blob();
}

export interface UploadOptions {
  /** Called with progress in the [0, 1] range. */
  onProgress?: (fraction: number) => void;
  /** Optional content-type override. */
  contentType?: string;
  /** Optional abort signal to cancel multipart uploads. */
  signal?: AbortSignal;
}

/** Upload a single file. Switches to multipart for files >= 16 MB. */
export async function uploadFile(
  client: S3Client,
  bucket: string,
  key: string,
  file: File,
  options: UploadOptions = {},
): Promise<void> {
  const contentType = options.contentType ?? file.type ?? "application/octet-stream";

  if (file.size < MULTIPART_THRESHOLD) {
    // Single PUT - browser will read the whole file into memory.
    const buf = await file.arrayBuffer();
    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: new Uint8Array(buf),
        ContentType: contentType,
      }),
    );
    options.onProgress?.(1);
    return;
  }

  // Multipart upload for larger files.
  const create = await client.send(
    new CreateMultipartUploadCommand({
      Bucket: bucket,
      Key: key,
      ContentType: contentType,
    }),
  );
  const uploadId = create.UploadId;
  if (!uploadId) throw new Error("Failed to start multipart upload");

  const totalParts = Math.ceil(file.size / MULTIPART_CHUNK_SIZE);
  const parts: { ETag: string; PartNumber: number }[] = [];

  try {
    for (let i = 0; i < totalParts; i++) {
      if (options.signal?.aborted) {
        throw new DOMException("Upload aborted", "AbortError");
      }
      const start = i * MULTIPART_CHUNK_SIZE;
      const end = Math.min(start + MULTIPART_CHUNK_SIZE, file.size);
      const chunk = file.slice(start, end);
      const buf = await chunk.arrayBuffer();
      const partNumber = i + 1;
      const res = await client.send(
        new UploadPartCommand({
          Bucket: bucket,
          Key: key,
          UploadId: uploadId,
          PartNumber: partNumber,
          Body: new Uint8Array(buf),
        }),
      );
      if (!res.ETag) throw new Error(`Missing ETag for part ${partNumber}`);
      parts.push({ ETag: res.ETag, PartNumber: partNumber });
      options.onProgress?.((i + 1) / totalParts);
    }

    await client.send(
      new CompleteMultipartUploadCommand({
        Bucket: bucket,
        Key: key,
        UploadId: uploadId,
        MultipartUpload: { Parts: parts },
      }),
    );
  } catch (err) {
    try {
      await client.send(
        new AbortMultipartUploadCommand({
          Bucket: bucket,
          Key: key,
          UploadId: uploadId,
        }),
      );
    } catch {
      // ignore abort errors
    }
    throw err;
  }
}

/** Try to list buckets the credentials have access to (best-effort). */
export async function listAccessibleBuckets(
  client: S3Client,
): Promise<string[]> {
  const res = await client.send(new ListBucketsCommand({}));
  return (res.Buckets ?? [])
    .map((b) => b.Name)
    .filter((n): n is string => Boolean(n));
}

/** Quick connectivity probe used by the connection form. */
export async function testConnection(
  creds: BucketCredentials,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const client = createR2Client(creds);
  try {
    // Try a small listing first - works even on buckets without
    // ListBuckets permission.
    await client.send(
      new ListObjectsV2Command({
        Bucket: creds.bucketName,
        MaxKeys: 1,
      }),
    );
    return { ok: true };
  } catch (e) {
    // Fall back to GetBucketLocation in case the issue is empty bucket
    // permissions; if that also fails, surface the original error.
    try {
      await client.send(new GetBucketLocationCommand({ Bucket: creds.bucketName }));
      return { ok: true };
    } catch {
      return { ok: false, error: errorMessage(e) };
    }
  } finally {
    client.destroy();
  }
}

export function errorMessage(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (typeof e === "string") return e;
  return "Unknown error";
}


// ─── Move helpers ───────────────────────────────────────────────────────

/**
 * Bulk-move a set of explorer entries (files and/or folders) into a
 * destination prefix. Files are copied to `${destPrefix}/${name}` and the
 * originals deleted; folders are moved recursively the same way.
 *
 * Returns the number of underlying objects moved (folders count every
 * descendant). Reports incremental progress so the UI can show a counter.
 */
export interface MoveOptions {
  /** Called as each individual object completes; total is best-effort. */
  onProgress?: (done: number, total: number) => void;
  /** If true, fail on the first conflicting destination key. */
  failOnConflict?: boolean;
}

/** Internal: list every file under a folder (one entry per object). */
async function listFolderFiles(
  client: S3Client,
  bucket: string,
  prefix: string,
): Promise<{ key: string; relative: string }[]> {
  const from = prefix.endsWith("/") ? prefix : prefix + "/";
  const out: { key: string; relative: string }[] = [];
  let token: string | undefined;
  do {
    const res = await client.send(
      new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: from,
        ContinuationToken: token,
        MaxKeys: 1000,
      }),
    );
    for (const o of res.Contents ?? []) {
      if (!o.Key) continue;
      out.push({ key: o.Key, relative: o.Key.slice(from.length) });
    }
    token = res.IsTruncated ? res.NextContinuationToken : undefined;
  } while (token);
  return out;
}

/** Move a list of entries (files or folders) to a destination prefix. */
export async function moveEntries(
  client: S3Client,
  bucket: string,
  entries: ExplorerEntry[],
  destPrefix: string,
  options: MoveOptions = {},
): Promise<number> {
  const dest = destPrefix
    ? destPrefix.endsWith("/")
      ? destPrefix
      : destPrefix + "/"
    : "";

  // Plan: build a list of {fromKey, toKey} pairs for every concrete object.
  type Pair = { fromKey: string; toKey: string };
  const pairs: Pair[] = [];

  for (const entry of entries) {
    if (entry.type === "file") {
      pairs.push({ fromKey: entry.key, toKey: dest + entry.name });
    } else {
      // Folder: list every file under it and rewrite the prefix.
      const inner = await listFolderFiles(client, bucket, entry.key);
      const folderName = entry.name + "/";
      for (const f of inner) {
        pairs.push({ fromKey: f.key, toKey: dest + folderName + f.relative });
      }
    }
  }

  // Refuse no-op moves (every pair is identical).
  const hasRealMove = pairs.some((p) => p.fromKey !== p.toKey);
  if (!hasRealMove) return 0;

  const total = pairs.length;
  let done = 0;
  options.onProgress?.(done, total);

  // Copy all, then delete originals. Doing it this way means a partial
  // failure leaves both copies; the user can rerun or clean up manually.
  const movedFromKeys: string[] = [];
  for (const { fromKey, toKey } of pairs) {
    if (fromKey === toKey) {
      done++;
      options.onProgress?.(done, total);
      continue;
    }
    if (options.failOnConflict) {
      try {
        await client.send(
          new HeadObjectCommand({ Bucket: bucket, Key: toKey }),
        );
        throw new Error(`Destination already exists: ${toKey}`);
      } catch (e) {
        // 404 is expected (no conflict). Anything else (including the
        // explicit Error above) re-throws.
        const status =
          (e as { $metadata?: { httpStatusCode?: number } })?.$metadata
            ?.httpStatusCode;
        if (status !== 404 && status !== 403) {
          throw e;
        }
      }
    }
    await copyObject(client, bucket, fromKey, toKey);
    movedFromKeys.push(fromKey);
    done++;
    options.onProgress?.(done, total);
  }

  if (movedFromKeys.length > 0) {
    await deleteObjects(client, bucket, movedFromKeys);
  }
  return movedFromKeys.length;
}

// ─── Stats helpers ──────────────────────────────────────────────────────

export interface BucketStats {
  /** Total non-folder objects under the prefix. */
  objectCount: number;
  /** Total bytes summed from `Size` of every listed object. */
  totalBytes: number;
  /** Distinct top-level folders (immediate children of the prefix). */
  folderCount: number;
  /** Sum of bytes per file extension (lower-cased, no dot, "" for none). */
  byExtension: Record<string, { count: number; bytes: number }>;
  /** ISO timestamp of the most recent `LastModified` seen. */
  lastModified: string | null;
  /** True if the scan was aborted before completion. */
  aborted: boolean;
}

interface ComputeStatsOptions {
  /** Stream incremental progress (current count + bytes scanned so far). */
  onProgress?: (snapshot: BucketStats) => void;
  /** Optional cancellation. */
  signal?: AbortSignal;
}

/** Walk the entire bucket prefix (default: bucket root) and aggregate stats. */
export async function computeBucketStats(
  client: S3Client,
  bucket: string,
  prefix: string = "",
  options: ComputeStatsOptions = {},
): Promise<BucketStats> {
  const stats: BucketStats = {
    objectCount: 0,
    totalBytes: 0,
    folderCount: 0,
    byExtension: {},
    lastModified: null,
    aborted: false,
  };

  // Distinct top-level folders: derived from CommonPrefixes on a single
  // delimited list at the start. (For deeper folder counts we'd recurse,
  // but the immediate children are the most useful at-a-glance signal.)
  try {
    const top = await client.send(
      new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: prefix,
        Delimiter: "/",
        MaxKeys: 1000,
      }),
    );
    stats.folderCount = (top.CommonPrefixes ?? []).length;
  } catch {
    // Non-fatal: stats stay 0 for folderCount.
  }

  let token: string | undefined;
  do {
    if (options.signal?.aborted) {
      stats.aborted = true;
      break;
    }
    const res = await client.send(
      new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: prefix,
        ContinuationToken: token,
        MaxKeys: 1000,
      }),
    );
    for (const o of res.Contents ?? []) {
      if (!o.Key || o.Key.endsWith("/")) continue;
      const size = o.Size ?? 0;
      stats.objectCount += 1;
      stats.totalBytes += size;

      const idx = o.Key.lastIndexOf(".");
      const slashIdx = o.Key.lastIndexOf("/");
      const ext =
        idx > slashIdx && idx < o.Key.length - 1
          ? o.Key.slice(idx + 1).toLowerCase()
          : "";
      const bucketEntry = stats.byExtension[ext] ?? { count: 0, bytes: 0 };
      bucketEntry.count += 1;
      bucketEntry.bytes += size;
      stats.byExtension[ext] = bucketEntry;

      if (o.LastModified) {
        const iso = o.LastModified.toISOString();
        if (!stats.lastModified || iso > stats.lastModified) {
          stats.lastModified = iso;
        }
      }
    }
    token = res.IsTruncated ? res.NextContinuationToken : undefined;
    options.onProgress?.({ ...stats, byExtension: { ...stats.byExtension } });
  } while (token);

  return stats;
}



// ─── Copy helpers (move without the delete) ────────────────────────────

/** Copy a list of entries (files or folders) to a destination prefix. */
export async function copyEntries(
  client: S3Client,
  bucket: string,
  entries: ExplorerEntry[],
  destPrefix: string,
  options: MoveOptions = {},
): Promise<number> {
  const dest = destPrefix
    ? destPrefix.endsWith("/")
      ? destPrefix
      : destPrefix + "/"
    : "";

  type Pair = { fromKey: string; toKey: string };
  const pairs: Pair[] = [];

  for (const entry of entries) {
    if (entry.type === "file") {
      pairs.push({ fromKey: entry.key, toKey: dest + entry.name });
    } else {
      const inner = await listFolderFiles(client, bucket, entry.key);
      const folderName = entry.name + "/";
      for (const f of inner) {
        pairs.push({ fromKey: f.key, toKey: dest + folderName + f.relative });
      }
    }
  }

  // Refuse no-op copies (every pair is identical).
  const hasRealCopy = pairs.some((p) => p.fromKey !== p.toKey);
  if (!hasRealCopy) return 0;

  const total = pairs.length;
  let done = 0;
  options.onProgress?.(done, total);
  for (const { fromKey, toKey } of pairs) {
    if (fromKey === toKey) {
      done++;
      options.onProgress?.(done, total);
      continue;
    }
    await copyObject(client, bucket, fromKey, toKey);
    done++;
    options.onProgress?.(done, total);
  }
  return done;
}

// ─── Metadata helpers ──────────────────────────────────────────────────

/** Subset of S3 system headers the UI is happy to round-trip. */
export interface ObjectSystemMetadata {
  contentType?: string;
  cacheControl?: string;
  contentDisposition?: string;
  contentEncoding?: string;
  contentLanguage?: string;
}

export interface ObjectMetadata extends ObjectSystemMetadata {
  /** Custom user metadata (`x-amz-meta-*` headers). */
  custom: Record<string, string>;
  /** Size in bytes (read-only). */
  size: number;
  /** ETag, with the surrounding quotes stripped. */
  etag: string;
  /** Last-modified date (read-only). */
  lastModified?: Date;
}

/** Fetch a parsed metadata record for one object. */
export async function getObjectMetadata(
  client: S3Client,
  bucket: string,
  key: string,
): Promise<ObjectMetadata> {
  const head = await headObject(client, bucket, key);
  return {
    contentType: head.ContentType,
    cacheControl: head.CacheControl,
    contentDisposition: head.ContentDisposition,
    contentEncoding: head.ContentEncoding,
    contentLanguage: head.ContentLanguage,
    custom: { ...(head.Metadata ?? {}) },
    size: head.ContentLength ?? 0,
    etag: (head.ETag ?? "").replace(/^"|"$/g, ""),
    lastModified: head.LastModified,
  };
}

/**
 * Replace an object's metadata in-place.
 *
 * S3/R2 doesn't have a direct edit-metadata API; the canonical workaround is
 * to copy the object on top of itself with `MetadataDirective: "REPLACE"`,
 * which atomically swaps the metadata while preserving the body. We pass all
 * the system headers explicitly because once you set REPLACE, every system
 * header that isn't on the request reverts to defaults.
 */
export async function updateObjectMetadata(
  client: S3Client,
  bucket: string,
  key: string,
  patch: ObjectSystemMetadata & { custom: Record<string, string> },
): Promise<void> {
  await client.send(
    new CopyObjectCommand({
      Bucket: bucket,
      Key: key,
      CopySource: encodeURI(`${bucket}/${key}`),
      MetadataDirective: "REPLACE",
      ContentType: patch.contentType || "application/octet-stream",
      CacheControl: patch.cacheControl || undefined,
      ContentDisposition: patch.contentDisposition || undefined,
      ContentEncoding: patch.contentEncoding || undefined,
      ContentLanguage: patch.contentLanguage || undefined,
      // S3 lower-cases all metadata keys on the wire, so do it client-side
      // too to give the user a stable view on round-trip.
      Metadata: Object.fromEntries(
        Object.entries(patch.custom)
          .filter(([k, v]) => k.trim() && v != null)
          .map(([k, v]) => [k.toLowerCase().trim(), String(v)]),
      ),
    }),
  );
}

// ─── Recursive search ──────────────────────────────────────────────────

export interface RecursiveSearchOptions {
  /** Stream incremental matches as they're found. */
  onMatches?: (matches: FileEntry[]) => void;
  /** Stream the raw "objects scanned so far" counter for progress UI. */
  onProgress?: (scanned: number) => void;
  /** Optional cancellation. */
  signal?: AbortSignal;
  /** Hard cap on results - safety net for "match everything" queries. */
  limit?: number;
}

export interface RecursiveSearchResult {
  matches: FileEntry[];
  scanned: number;
  aborted: boolean;
  truncated: boolean;
}

/**
 * Walk the entire bucket prefix, returning every file whose name (last path
 * segment) contains `query` (case-insensitive). Streams matches as it goes.
 *
 * The search is name-only - matching against object keys would surface every
 * file under a parent folder when the user types the folder's name, which is
 * almost never what they want.
 */
export async function searchObjectsRecursive(
  client: S3Client,
  bucket: string,
  prefix: string,
  query: string,
  options: RecursiveSearchOptions = {},
): Promise<RecursiveSearchResult> {
  const q = query.trim().toLowerCase();
  const matches: FileEntry[] = [];
  let scanned = 0;
  let token: string | undefined;
  let truncated = false;
  const limit = options.limit ?? 5000;

  do {
    if (options.signal?.aborted) {
      return { matches, scanned, aborted: true, truncated };
    }
    const res = await client.send(
      new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: prefix,
        ContinuationToken: token,
        MaxKeys: 1000,
      }),
    );

    const newMatches: FileEntry[] = [];
    for (const o of res.Contents ?? []) {
      if (!o.Key || o.Key.endsWith("/")) continue;
      scanned++;
      const idx = o.Key.lastIndexOf("/");
      const name = idx < 0 ? o.Key : o.Key.slice(idx + 1);
      if (q === "" || name.toLowerCase().includes(q)) {
        const entry: FileEntry = {
          type: "file",
          key: o.Key,
          name,
          size: o.Size ?? 0,
          lastModified: o.LastModified,
          etag: o.ETag,
        };
        matches.push(entry);
        newMatches.push(entry);
        if (matches.length >= limit) {
          truncated = true;
          break;
        }
      }
    }

    if (newMatches.length > 0) options.onMatches?.(newMatches);
    options.onProgress?.(scanned);
    if (truncated) break;

    token = res.IsTruncated ? res.NextContinuationToken : undefined;
  } while (token);

  return { matches, scanned, aborted: false, truncated };
}
