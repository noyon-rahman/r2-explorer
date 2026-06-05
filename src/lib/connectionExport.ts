/**
 * Helpers for moving bucket connections between devices.
 *
 * Exports a JSON file containing every saved connection (including its
 * access keys, since the whole point is portability) and parses uploaded
 * files back into a typed array. The export format is versioned so we can
 * evolve it without breaking older files.
 */

import type { BucketCredentials } from "@/types";

export const CONNECTION_EXPORT_FORMAT = "r2-explorer-connections";
export const CONNECTION_EXPORT_VERSION = 1;

export interface ConnectionExportFile {
  format: typeof CONNECTION_EXPORT_FORMAT;
  version: number;
  exportedAt: string;
  connections: BucketCredentials[];
}

/** Serialize buckets to a pretty-printed JSON string for download. */
export function serializeConnections(
  connections: BucketCredentials[],
): string {
  const payload: ConnectionExportFile = {
    format: CONNECTION_EXPORT_FORMAT,
    version: CONNECTION_EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    connections,
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Parse + validate an uploaded JSON file. Throws a useful Error if the
 * payload is malformed; otherwise returns the (sanitized) connection list.
 *
 * Sanitization: every imported connection is given a fresh `createdAt` if
 * the field is missing/invalid, and string fields are trimmed.
 */
export function parseConnectionsFile(text: string): BucketCredentials[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("File is not valid JSON.");
  }

  if (typeof parsed !== "object" || parsed === null) {
    throw new Error("Expected a JSON object at the top level.");
  }

  const file = parsed as Partial<ConnectionExportFile>;

  if (file.format !== CONNECTION_EXPORT_FORMAT) {
    throw new Error(
      `Unrecognized export format. Expected "${CONNECTION_EXPORT_FORMAT}".`,
    );
  }
  if (typeof file.version !== "number" || file.version < 1) {
    throw new Error("Missing or invalid version in export file.");
  }
  if (file.version > CONNECTION_EXPORT_VERSION) {
    throw new Error(
      `Export was made with a newer version (${file.version}) than this app supports (${CONNECTION_EXPORT_VERSION}).`,
    );
  }
  if (!Array.isArray(file.connections)) {
    throw new Error("`connections` must be an array.");
  }

  const out: BucketCredentials[] = [];
  for (const [i, raw] of file.connections.entries()) {
    if (typeof raw !== "object" || raw === null) {
      throw new Error(`connections[${i}] is not an object.`);
    }
    const c = raw as Partial<BucketCredentials>;
    const required = ["id", "name", "accountId", "accessKeyId", "secretAccessKey", "bucketName"] as const;
    for (const field of required) {
      if (typeof c[field] !== "string" || !c[field]) {
        throw new Error(`connections[${i}].${field} is missing or empty.`);
      }
    }
    out.push({
      id: c.id as string,
      name: (c.name as string).trim(),
      accountId: (c.accountId as string).trim(),
      accessKeyId: (c.accessKeyId as string).trim(),
      secretAccessKey: (c.secretAccessKey as string).trim(),
      bucketName: (c.bucketName as string).trim(),
      publicBaseUrl:
        typeof c.publicBaseUrl === "string" && c.publicBaseUrl.trim()
          ? c.publicBaseUrl.trim()
          : undefined,
      createdAt:
        typeof c.createdAt === "string" && !Number.isNaN(Date.parse(c.createdAt))
          ? c.createdAt
          : new Date().toISOString(),
    });
  }
  return out;
}

/**
 * Diff incoming connections against existing ones and split into:
 *   - `add`     - genuinely new (no id collision and no equivalent)
 *   - `update`  - same id (or equivalent endpoint+bucket) - target for replace
 *   - `skip`    - already present and unchanged
 *
 * Two connections are considered "equivalent" when they share the same
 * accountId + bucketName + accessKeyId, even if their ids differ. This is
 * common when re-importing on a device that has already imported once.
 */
export interface ImportPlan {
  add: BucketCredentials[];
  update: { existing: BucketCredentials; incoming: BucketCredentials }[];
  skip: BucketCredentials[];
}

function sameEndpoint(a: BucketCredentials, b: BucketCredentials): boolean {
  return (
    a.accountId === b.accountId &&
    a.bucketName === b.bucketName &&
    a.accessKeyId === b.accessKeyId
  );
}

function effectivelyEqual(a: BucketCredentials, b: BucketCredentials): boolean {
  return (
    a.name === b.name &&
    a.accountId === b.accountId &&
    a.accessKeyId === b.accessKeyId &&
    a.secretAccessKey === b.secretAccessKey &&
    a.bucketName === b.bucketName &&
    (a.publicBaseUrl ?? "") === (b.publicBaseUrl ?? "")
  );
}

export function planImport(
  existing: BucketCredentials[],
  incoming: BucketCredentials[],
): ImportPlan {
  const plan: ImportPlan = { add: [], update: [], skip: [] };
  for (const c of incoming) {
    // Match by id first, then by equivalent endpoint.
    const match =
      existing.find((e) => e.id === c.id) ??
      existing.find((e) => sameEndpoint(e, c));
    if (!match) {
      plan.add.push(c);
    } else if (effectivelyEqual(match, c)) {
      plan.skip.push(c);
    } else {
      plan.update.push({ existing: match, incoming: c });
    }
  }
  return plan;
}
