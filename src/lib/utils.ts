import clsx, { type ClassValue } from "clsx";

/** Tiny class-name combiner. */
export function cn(...args: ClassValue[]): string {
  return clsx(...args);
}

/** Generate a non-cryptographic id good enough for UI keys. */
export function uid(prefix = ""): string {
  // crypto.randomUUID is available in all modern browsers.
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return prefix + crypto.randomUUID();
  }
  return prefix + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

/** Format a byte count into a human-friendly string. */
export function formatBytes(bytes: number, decimals = 1): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB", "PB"];
  const i = Math.min(
    units.length - 1,
    Math.floor(Math.log(bytes) / Math.log(1024)),
  );
  return `${(bytes / Math.pow(1024, i)).toFixed(decimals)} ${units[i]}`;
}

/** Format an ISO/Date into a short locale string. */
export function formatDate(value?: Date | string | null): string {
  if (!value) return "—";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Returns the parent prefix of a given prefix or key. */
export function parentPrefix(prefix: string): string {
  if (!prefix) return "";
  const trimmed = prefix.endsWith("/") ? prefix.slice(0, -1) : prefix;
  const idx = trimmed.lastIndexOf("/");
  if (idx < 0) return "";
  return trimmed.slice(0, idx + 1);
}

/** Safely join a prefix and a name. */
export function joinKey(prefix: string, name: string): string {
  if (!prefix) return name;
  return prefix.endsWith("/") ? prefix + name : prefix + "/" + name;
}

/** Returns the last segment (file name) of a key. */
export function basename(key: string): string {
  const trimmed = key.endsWith("/") ? key.slice(0, -1) : key;
  const idx = trimmed.lastIndexOf("/");
  return idx < 0 ? trimmed : trimmed.slice(idx + 1);
}

/** Extension of a file name (lower-cased, no dot). */
export function extension(name: string): string {
  const idx = name.lastIndexOf(".");
  if (idx < 0 || idx === name.length - 1) return "";
  return name.slice(idx + 1).toLowerCase();
}

const IMAGE_EXT = ["png", "jpg", "jpeg", "gif", "webp", "svg", "avif", "bmp", "ico"];
const VIDEO_EXT = ["mp4", "webm", "ogg", "mov", "m4v"];
const AUDIO_EXT = ["mp3", "wav", "ogg", "flac", "aac", "m4a"];
const TEXT_EXT = [
  "txt", "md", "json", "yml", "yaml", "xml", "csv", "log",
  "html", "css", "scss", "js", "jsx", "ts", "tsx", "py", "rb",
  "go", "rs", "java", "kt", "c", "cpp", "h", "hpp", "sh", "toml", "ini", "env",
];
const PDF_EXT = ["pdf"];

export type FileKind = "image" | "video" | "audio" | "text" | "pdf" | "other";

export function fileKind(name: string): FileKind {
  const ext = extension(name);
  if (IMAGE_EXT.includes(ext)) return "image";
  if (VIDEO_EXT.includes(ext)) return "video";
  if (AUDIO_EXT.includes(ext)) return "audio";
  if (TEXT_EXT.includes(ext)) return "text";
  if (PDF_EXT.includes(ext)) return "pdf";
  return "other";
}

/** Returns true if the path segment is safe (no slashes, not empty). */
export function isValidName(name: string): boolean {
  if (!name) return false;
  if (name.includes("/")) return false;
  if (name === "." || name === "..") return false;
  return true;
}

/** Copy text to the clipboard, returning true on success. */
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "absolute";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

/** Trigger a browser download for an in-memory Blob. */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Revoke after a short delay so the download can start.
  setTimeout(() => URL.revokeObjectURL(url), 5_000);
}
