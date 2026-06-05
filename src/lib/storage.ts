import type { AppSettings, BucketCredentials, ViewMode } from "@/types";

const BUCKETS_KEY = "r2-explorer:buckets";
const SETTINGS_KEY = "r2-explorer:settings";
const VIEW_MODE_KEY = "r2-explorer:view-mode";

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export const storage = {
  loadBuckets(): BucketCredentials[] {
    return safeParse<BucketCredentials[]>(
      localStorage.getItem(BUCKETS_KEY),
      [],
    );
  },
  saveBuckets(buckets: BucketCredentials[]): void {
    localStorage.setItem(BUCKETS_KEY, JSON.stringify(buckets));
  },
  loadSettings(): AppSettings {
    return safeParse<AppSettings>(localStorage.getItem(SETTINGS_KEY), {
      activeBucketId: null,
    });
  },
  saveSettings(settings: AppSettings): void {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  },
  loadViewMode(): ViewMode {
    const raw = localStorage.getItem(VIEW_MODE_KEY);
    return raw === "grid" ? "grid" : "list";
  },
  saveViewMode(mode: ViewMode): void {
    localStorage.setItem(VIEW_MODE_KEY, mode);
  },
  clearAll(): void {
    localStorage.removeItem(BUCKETS_KEY);
    localStorage.removeItem(SETTINGS_KEY);
    localStorage.removeItem(VIEW_MODE_KEY);
  },
};
